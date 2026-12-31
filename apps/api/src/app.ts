import fs from 'node:fs';
import path from 'node:path';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { loadConfig, type AppConfig } from './config.js';
import { openDatabase, type DatabaseHandle } from './db/index.js';
import { ensureSeedData } from './db/seed.js';
import { registerSecurityPlugins } from './plugins/security.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerBootstrapRoutes } from './routes/bootstrap.js';
import { registerExerciseRoutes } from './routes/exercises.js';
import { registerLogRoutes } from './routes/logs.js';
import { registerWorkoutRoutes } from './routes/workouts.js';

export interface BuiltApp {
  app: FastifyInstance;
  dbHandle: DatabaseHandle;
  config: AppConfig;
}

export async function buildApp(configOverrides: Partial<AppConfig> = {}): Promise<BuiltApp> {
  const config = loadConfig(configOverrides);
  const dbHandle = openDatabase(config.dbPath);
  const seedResult = await ensureSeedData(dbHandle.db, config);

  const app = Fastify({
    logger:
      config.nodeEnv === 'test'
        ? false
        : {
            level: config.isProduction ? 'info' : 'debug',
            redact: ['req.headers.cookie', 'req.headers.authorization'],
          },
    trustProxy: (_address: string, hop: number) => hop <= config.trustProxyHops,
    bodyLimit: 64 * 1024, // 64 KB max JSON payload
  });

  if (seedResult.createdAccount) {
    app.log.info(
      { username: config.householdUser },
      'Initialized household account on fresh SQLite database',
    );
  }
  if (seedResult.addedExercises > 0 || seedResult.addedWorkouts > 0) {
    app.log.info(
      {
        addedExercises: seedResult.addedExercises,
        addedWorkouts: seedResult.addedWorkouts,
      },
      'Synchronized curated starter catalog and preset workouts',
    );
  }

  await registerSecurityPlugins(app, dbHandle.db, config);
  await registerAuthRoutes(app, dbHandle.db, config);
  await registerBootstrapRoutes(app, dbHandle.db);
  await registerExerciseRoutes(app, dbHandle.db);
  await registerWorkoutRoutes(app, dbHandle.db);
  await registerLogRoutes(app, dbHandle.db);

  // Serve built SPA static assets when available
  if (config.staticDir && fs.existsSync(config.staticDir)) {
    await app.register(fastifyStatic, {
      root: config.staticDir,
      prefix: '/',
      index: ['index.html'],
      cacheControl: false,
      setHeaders: (res, filePath) => {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (
          filePath.includes(`${path.sep}exercises${path.sep}`) &&
          filePath.endsWith('.webp')
        ) {
          res.setHeader('Cache-Control', 'public, max-age=604800');
        } else if (
          filePath.endsWith('index.html') ||
          filePath.endsWith('sw.js') ||
          filePath.endsWith('manifest.webmanifest')
        ) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    });

    app.setNotFoundHandler(async (req, reply) => {
      if (req.url.startsWith('/api/')) {
        return reply.code(404).send({ error: 'Nicht gefunden.' });
      }
      return reply.sendFile('index.html');
    });
  } else {
    app.setNotFoundHandler(async (_req, reply) => {
      return reply.code(404).send({ error: 'Nicht gefunden.' });
    });
  }

  // Never leak stack traces or internal SQL details in responses
  app.setErrorHandler((err: Error & { statusCode?: number }, req, reply) => {
    const statusCode =
      typeof err.statusCode === 'number' && err.statusCode >= 400 && err.statusCode < 600
        ? err.statusCode
        : 500;

    if (statusCode >= 500) {
      req.log.error({ err, requestId: req.id }, 'Unhandled server error');
      return reply.code(500).send({
        error: 'Interner Serverfehler.',
        requestId: req.id,
      });
    }

    return reply.code(statusCode).send({
      error: err.message || 'Ungültige Anfrage.',
    });
  });

  app.addHook('onClose', async () => {
    dbHandle.close();
  });

  return { app, dbHandle, config };
}
