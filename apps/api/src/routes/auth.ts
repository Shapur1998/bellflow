import crypto from 'node:crypto';
import argon2 from 'argon2';
import {
  changePasswordInputSchema,
  loginInputSchema,
  logoutInputSchema,
} from '@bellflow/core';
import { and, eq, ne } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { AppConfig } from '../config.js';
import type { BellFlowDb } from '../db/index.js';
import { authAccounts, sessions } from '../db/schema.js';
import { ARGON2_OPTIONS } from '../db/seed.js';
import {
  SESSION_TTL_MS,
  cleanupExpiredSessions,
  clearSessionCookie,
  generateSessionToken,
  hashSessionToken,
  setSessionCookie,
} from '../plugins/security.js';

export async function registerAuthRoutes(
  app: FastifyInstance,
  db: BellFlowDb,
  config: AppConfig,
): Promise<void> {
  app.get('/api/health', async () => ({ status: 'ok' }));

  app.get('/api/auth/status', async (req) => ({
    authenticated: req.authSession !== null,
  }));

  app.post(
    '/api/auth/login',
    {
      config: {
        rateLimit: {
          max: 5,
          timeWindow: '15 minutes',
          keyGenerator: (req) => {
            const body = req.body as Record<string, unknown> | undefined;
            const userKey =
              typeof body?.username === 'string'
                ? body.username.trim().toLowerCase().slice(0, 64)
                : 'unknown';
            return `${req.ip}:${userKey}`;
          },
        },
      },
    },
    async (req, reply) => {
      const parsed = loginInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Ungültige Anmeldedaten.' });
      }

      const username = parsed.data.username.toLowerCase();
      const [account] = await db
        .select()
        .from(authAccounts)
        .where(eq(authAccounts.username, username))
        .limit(1);

      if (!account) {
        // Constant-time mitigation: still run a dummy hash check to avoid user enumeration timing
        await argon2.hash('dummy-timing-guard', ARGON2_OPTIONS).catch(() => {});
        return reply.code(401).send({ error: 'Benutzername oder Passwort falsch.' });
      }

      const isValid = await argon2.verify(account.passwordHash, parsed.data.password);
      if (!isValid) {
        return reply.code(401).send({ error: 'Benutzername oder Passwort falsch.' });
      }

      await cleanupExpiredSessions(db);

      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      const now = Date.now();
      const sessionId = crypto.randomUUID();
      const userAgent = String(req.headers['user-agent'] ?? '').slice(0, 240);

      await db.insert(sessions).values({
        id: sessionId,
        accountId: account.id,
        tokenHash,
        expiresAt: now + SESSION_TTL_MS,
        lastTouchedAt: now,
        userAgent,
        createdAt: now,
      });

      setSessionCookie(reply, rawToken, config);
      return reply.code(200).send({ authenticated: true });
    },
  );

  app.post('/api/auth/logout', async (req, reply) => {
    const parsed = logoutInputSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Ungültige Anfrage.' });
    }

    if (req.authSession) {
      if (parsed.data.allDevices) {
        await db.delete(sessions).where(eq(sessions.accountId, req.authSession.accountId));
      } else {
        await db.delete(sessions).where(eq(sessions.id, req.authSession.sessionId));
      }
    }

    clearSessionCookie(reply, config);
    return reply.code(200).send({ authenticated: false });
  });

  app.post('/api/auth/password', async (req, reply) => {
    if (!req.authSession) {
      return reply.code(401).send({ error: 'Nicht angemeldet.' });
    }

    const parsed = changePasswordInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Ungültige Passwort-Eingabe.',
      });
    }

    const [account] = await db
      .select()
      .from(authAccounts)
      .where(eq(authAccounts.id, req.authSession.accountId))
      .limit(1);

    if (!account) {
      return reply.code(401).send({ error: 'Konto nicht gefunden.' });
    }

    const matches = await argon2.verify(account.passwordHash, parsed.data.currentPassword);
    if (!matches) {
      return reply.code(400).send({ error: 'Aktuelles Passwort stimmt nicht.' });
    }

    const newHash = await argon2.hash(parsed.data.newPassword, ARGON2_OPTIONS);
    await db
      .update(authAccounts)
      .set({ passwordHash: newHash, updatedAt: Date.now() })
      .where(eq(authAccounts.id, account.id));

    // Revoke all other device sessions for security
    await db
      .delete(sessions)
      .where(
        and(
          eq(sessions.accountId, account.id),
          ne(sessions.id, req.authSession.sessionId),
        ),
      );

    return reply.code(200).send({ ok: true });
  });
}
