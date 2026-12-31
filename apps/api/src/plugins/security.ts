import crypto from 'node:crypto';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { eq, lt } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { AppConfig } from '../config.js';
import type { BellFlowDb } from '../db/index.js';
import { sessions } from '../db/schema.js';

export const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
const SLIDING_REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000; // refresh max once per 24h

export interface AuthSessionContext {
  sessionId: string;
  accountId: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    authSession: AuthSessionContext | null;
  }
}

export function getSessionCookieName(config: AppConfig): string {
  return config.isProduction ? '__Host-bellflow_session' : 'bellflow_session';
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function setSessionCookie(
  reply: FastifyReply,
  token: string,
  config: AppConfig,
): void {
  reply.setCookie(getSessionCookieName(config), token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'strict',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearSessionCookie(reply: FastifyReply, config: AppConfig): void {
  reply.clearCookie(getSessionCookieName(config), {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'strict',
    path: '/',
  });
}

export async function cleanupExpiredSessions(db: BellFlowDb): Promise<void> {
  await db.delete(sessions).where(lt(sessions.expiresAt, Date.now()));
}

const PUBLIC_API_ROUTES = new Set([
  'GET /api/health',
  'GET /api/auth/status',
  'POST /api/auth/login',
]);

function normalizePathname(url: string): string {
  const qIndex = url.indexOf('?');
  return qIndex === -1 ? url : url.slice(0, qIndex);
}

function isAllowedOrigin(origin: string, config: AppConfig): boolean {
  if (origin === config.appOrigin) return true;
  if (!config.isProduction) {
    try {
      const parsed = new URL(origin);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

export async function registerSecurityPlugins(
  app: FastifyInstance,
  db: BellFlowDb,
  config: AppConfig,
): Promise<void> {
  app.decorateRequest('authSession', null);

  await app.register(cookie);

  await app.register(helmet, {
    global: true,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        workerSrc: ["'self'"],
        manifestSrc: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
      },
    },
    referrerPolicy: { policy: 'no-referrer' },
    crossOriginEmbedderPolicy: false,
    hsts: config.isProduction
      ? { maxAge: 31536000, includeSubDomains: true }
      : false,
  });

  await app.register(rateLimit, {
    global: true,
    max: 180,
    timeWindow: '1 minute',
    allowList: (req) => {
      const method = req.method.toUpperCase();
      return (
        (method === 'GET' || method === 'HEAD') &&
        !normalizePathname(req.url).startsWith('/api/')
      );
    },
    errorResponseBuilder: () => ({
      statusCode: 429,
      error: 'Zu viele Anfragen. Bitte kurz warten.',
    }),
  });

  // Security headers + crawler block on all responses
  app.addHook('onSend', async (_req, reply, payload) => {
    reply.header('X-Robots-Tag', 'noindex, nofollow');
    reply.header(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    );
    return payload;
  });

  // robots.txt to keep crawlers out
  app.get('/robots.txt', async (_req, reply) => {
    reply.type('text/plain; charset=utf-8');
    return 'User-agent: *\nDisallow: /\n';
  });

  // CSRF defense-in-depth + Default-Deny Auth Guard for all /api/* routes
  app.addHook('onRequest', async (req: FastifyRequest, reply: FastifyReply) => {
    const pathname = normalizePathname(req.url);
    if (!pathname.startsWith('/api/')) {
      return;
    }

    const method = req.method.toUpperCase();

    // CSRF checks on mutating API calls
    if (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') {
      const originHeader = req.headers.origin;
      if (originHeader && !isAllowedOrigin(originHeader, config)) {
        return reply.code(403).send({ error: 'Ungültige Herkunft (Origin).' });
      }

      const contentType = req.headers['content-type'] ?? '';
      if (!contentType.toLowerCase().startsWith('application/json')) {
        return reply.code(415).send({ error: 'Content-Type muss application/json sein.' });
      }
    }

    // Resolve session cookie if present
    const cookieName = getSessionCookieName(config);
    const rawToken = req.cookies[cookieName];

    if (rawToken && typeof rawToken === 'string' && rawToken.length >= 20) {
      const tokenHash = hashSessionToken(rawToken);
      const [sessionRow] = await db
        .select()
        .from(sessions)
        .where(eq(sessions.tokenHash, tokenHash))
        .limit(1);

      const now = Date.now();
      if (sessionRow && sessionRow.expiresAt > now) {
        req.authSession = {
          sessionId: sessionRow.id,
          accountId: sessionRow.accountId,
        };

        // Sliding window refresh at most once per 24h
        if (now - sessionRow.lastTouchedAt > SLIDING_REFRESH_INTERVAL_MS) {
          await db
            .update(sessions)
            .set({
              expiresAt: now + SESSION_TTL_MS,
              lastTouchedAt: now,
            })
            .where(eq(sessions.id, sessionRow.id));
          setSessionCookie(reply, rawToken, config);
        }
      } else if (sessionRow) {
        await db.delete(sessions).where(eq(sessions.id, sessionRow.id));
        clearSessionCookie(reply, config);
      }
    }

    const routeKey = `${method} ${pathname}`;
    if (PUBLIC_API_ROUTES.has(routeKey)) {
      return;
    }

    if (!req.authSession) {
      return reply.code(401).send({ error: 'Nicht angemeldet.' });
    }
  });
}
