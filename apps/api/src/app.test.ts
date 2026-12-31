import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MUSCLE_IDS } from '@bellflow/core';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp, type BuiltApp } from './app.js';
import { loadConfig } from './config.js';
import { openDatabase } from './db/index.js';
import {
  authAccounts,
  exercises,
  profileExerciseWeights,
  profiles,
  workouts,
} from './db/schema.js';
import { ensureSeedData, STARTER_EXERCISES } from './db/seed.js';

let current: BuiltApp | null = null;

afterEach(async () => {
  if (current) {
    await current.app.close();
    current = null;
  }
});

async function createTestApp() {
  current = await buildApp({
    nodeEnv: 'test',
    isProduction: false,
    dbPath: ':memory:',
    staticDir: null,
    appOrigin: 'https://bellflow.example.com',
    householdUser: 'haushalt',
    initialPassword: 'SuperSecure-TestPassword-2026!',
  });
  return current.app;
}

async function loginAndGetCookie(app: BuiltApp['app']): Promise<string> {
  const loginRes = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    headers: {
      origin: 'https://bellflow.example.com',
      'content-type': 'application/json',
    },
    payload: {
      username: 'haushalt',
      password: 'SuperSecure-TestPassword-2026!',
    },
  });
  expect(loginRes.statusCode).toBe(200);
  return String(loginRes.headers['set-cookie']).split(';')[0]!;
}

describe('BellFlow API Security & Auth', () => {
  it('exposes minimal /api/health and /robots.txt without auth', async () => {
    const app = await createTestApp();

    const health = await app.inject({ method: 'GET', url: '/api/health' });
    expect(health.statusCode).toBe(200);
    expect(health.json()).toEqual({ status: 'ok' });
    expect(health.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(health.headers['x-content-type-options']).toBe('nosniff');

    const robots = await app.inject({ method: 'GET', url: '/robots.txt' });
    expect(robots.statusCode).toBe(200);
    expect(robots.body).toContain('Disallow: /');
  });

  it('enforces default-deny on /api/bootstrap and /api/exercises before login', async () => {
    const app = await createTestApp();

    const res = await app.inject({ method: 'GET', url: '/api/bootstrap' });
    expect(res.statusCode).toBe(401);

    const exRes = await app.inject({ method: 'GET', url: '/api/exercises' });
    expect(exRes.statusCode).toBe(401);

    const status = await app.inject({ method: 'GET', url: '/api/auth/status' });
    expect(status.statusCode).toBe(200);
    expect(status.json()).toEqual({ authenticated: false });
  });

  it('rejects foreign Origin header (CSRF guard) and non-JSON content type', async () => {
    const app = await createTestApp();

    const badOrigin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: {
        origin: 'https://evil.example.com',
        'content-type': 'application/json',
      },
      payload: { username: 'haushalt', password: 'x' },
    });
    expect(badOrigin.statusCode).toBe(403);

    const badContentType = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: {
        origin: 'https://bellflow.example.com',
        'content-type': 'text/plain',
      },
      payload: 'username=haushalt',
    });
    expect(badContentType.statusCode).toBe(415);
  });

  it('logs in with Argon2id, sets HttpOnly SameSite=Strict cookie, loads full Etappe 3 bootstrap, updates profile, and revokes on logout', async () => {
    const app = await createTestApp();

    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: {
        origin: 'https://bellflow.example.com',
        'content-type': 'application/json',
      },
      payload: {
        username: 'haushalt',
        password: 'SuperSecure-TestPassword-2026!',
      },
    });
    expect(loginRes.statusCode).toBe(200);
    const setCookie = loginRes.headers['set-cookie'];
    expect(typeof setCookie).toBe('string');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Strict');

    const cookieHeader = String(setCookie).split(';')[0]!;

    const boot = await app.inject({
      method: 'GET',
      url: '/api/bootstrap',
      headers: { cookie: cookieHeader },
    });
    expect(boot.statusCode).toBe(200);
    const data = boot.json();
    expect(data.profiles).toHaveLength(2);
    expect(data.workouts).toHaveLength(6);
    expect(data.exercises).toHaveLength(28);

    // Every canonical muscle group must be represented in the starter catalog
    const coveredMuscles = new Set<string>();
    for (const ex of data.exercises) {
      for (const m of [...ex.primaryMuscles, ...ex.secondaryMuscles]) {
        coveredMuscles.add(m);
      }
    }
    for (const m of MUSCLE_IDS) {
      expect(coveredMuscles.has(m), `Missing muscle group in catalog: ${m}`).toBe(true);
    }

    // Reject unknown fields (Zod strict)
    const badPatch = await app.inject({
      method: 'PATCH',
      url: '/api/profiles/profile-a',
      headers: {
        cookie: cookieHeader,
        origin: 'https://bellflow.example.com',
        'content-type': 'application/json',
      },
      payload: { displayName: 'Marcus', hacked: true },
    });
    expect(badPatch.statusCode).toBe(400);

    // Valid profile update
    const okPatch = await app.inject({
      method: 'PATCH',
      url: '/api/profiles/profile-a',
      headers: {
        cookie: cookieHeader,
        origin: 'https://bellflow.example.com',
        'content-type': 'application/json',
      },
      payload: { displayName: 'Marcus', themePreference: 'dark' },
    });
    expect(okPatch.statusCode).toBe(200);
    expect(okPatch.json().displayName).toBe('Marcus');

    // Logout revokes session server-side
    const logoutRes = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: {
        cookie: cookieHeader,
        origin: 'https://bellflow.example.com',
        'content-type': 'application/json',
      },
      payload: {},
    });
    expect(logoutRes.statusCode).toBe(200);

    const afterLogout = await app.inject({
      method: 'GET',
      url: '/api/bootstrap',
      headers: { cookie: cookieHeader },
    });
    expect(afterLogout.statusCode).toBe(401);
  });

  it('rate-limits brute-force login attempts after 5 tries', async () => {
    const app = await createTestApp();

    for (let i = 0; i < 5; i++) {
      const attempt = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: {
          origin: 'https://bellflow.example.com',
          'content-type': 'application/json',
        },
        payload: { username: 'haushalt', password: 'wrong-password' },
      });
      expect(attempt.statusCode).toBe(401);
    }

    const blocked = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: {
        origin: 'https://bellflow.example.com',
        'content-type': 'application/json',
      },
      payload: { username: 'haushalt', password: 'wrong-password' },
    });
    expect(blocked.statusCode).toBe(429);
  });

  it('exempts static exercise WebP GETs from rate-limiting and sets 7-day Cache-Control while keeping /api/* rate-limited', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bellflow-static-'));
    try {
      const exDir = path.join(tmpDir, 'exercises', 'kettlebell-swing');
      fs.mkdirSync(exDir, { recursive: true });
      fs.writeFileSync(path.join(exDir, 'frame-1.webp'), Buffer.from('RIFF\x00\x00\x00\x00WEBP'));

      current = await buildApp({
        nodeEnv: 'test',
        isProduction: false,
        dbPath: ':memory:',
        staticDir: tmpDir,
        appOrigin: 'https://bellflow.example.com',
        householdUser: 'haushalt',
        initialPassword: 'SuperSecure-TestPassword-2026!',
      });

      const webpRes = await current.app.inject({
        method: 'GET',
        url: '/exercises/kettlebell-swing/frame-1.webp',
      });
      expect(webpRes.statusCode).toBe(200);
      expect(webpRes.headers['cache-control']).toBe('public, max-age=604800');
      expect(webpRes.headers['x-ratelimit-limit']).toBeUndefined();

      const apiRes = await current.app.inject({
        method: 'GET',
        url: '/api/health',
      });
      expect(apiRes.statusCode).toBe(200);
      expect(apiRes.headers['x-ratelimit-limit']).toBe('180');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('BellFlow Exercises, Personal Weights & Non-Destructive Seed Migration', () => {
  it('supports custom exercise CRUD, protects presets, and validates weights', async () => {
    const app = await createTestApp();
    const cookieHeader = await loginAndGetCookie(app);
    const headers = {
      cookie: cookieHeader,
      origin: 'https://bellflow.example.com',
      'content-type': 'application/json',
    };

    // Reject javascript: mediaUrl
    const badCreate = await app.inject({
      method: 'POST',
      url: '/api/exercises',
      headers,
      payload: {
        nameDe: 'Unsichere Übung',
        shortCue: 'Kurz und knapp',
        category: 'kettlebell',
        difficulty: 'medium',
        isUnilateral: false,
        primaryMuscles: ['glutes'],
        secondaryMuscles: [],
        whyGood: 'Test',
        instructions: { steps: ['Schritt 1'], breathing: 'Atmen', commonMistakes: [] },
        mediaUrl: 'javascript:alert(1)',
      },
    });
    expect(badCreate.statusCode).toBe(400);

    // Create custom exercise
    const createdRes = await app.inject({
      method: 'POST',
      url: '/api/exercises',
      headers,
      payload: {
        nameDe: 'Kettlebell Windmill',
        shortCue: 'Blick hoch, Hüfte seitlich schieben',
        category: 'kettlebell',
        difficulty: 'hard',
        isUnilateral: true,
        primaryMuscles: ['core', 'shoulders'],
        secondaryMuscles: ['hamstrings', 'core'],
        whyGood: 'Stärkt seitlichen Rumpf und Schulterstabilität.',
        instructions: {
          steps: ['Kugel über Kopf fixieren', 'Hüfte kontrolliert ausstellen'],
          breathing: 'Beim Absenken einatmen, beim Aufrichten ausatmen.',
          commonMistakes: ['Blick von der Kugel abwenden'],
        },
        mediaUrl: 'https://www.youtube.com/watch?v=example123',
      },
    });
    expect(createdRes.statusCode).toBe(201);
    const created = createdRes.json();
    expect(created.isCustom).toBe(true);
    expect(created.secondaryMuscles).toEqual(['hamstrings']); // primary deduped from secondary

    // Edit custom exercise
    const patchedCustom = await app.inject({
      method: 'PATCH',
      url: `/api/exercises/${created.id}`,
      headers,
      payload: { shortCue: 'Arm gestreckt, Hüfte weit schieben' },
    });
    expect(patchedCustom.statusCode).toBe(200);
    expect(patchedCustom.json().shortCue).toBe('Arm gestreckt, Hüfte weit schieben');

    // Update personal weight including 2x toggle
    const weightRes = await app.inject({
      method: 'PUT',
      url: `/api/profiles/profile-a/weights/${created.id}`,
      headers,
      payload: { defaultWeightKg: 14, isDoubleKb: true },
    });
    expect(weightRes.statusCode).toBe(200);
    expect(weightRes.json()).toMatchObject({
      profileId: 'profile-a',
      exerciseId: created.id,
      defaultWeightKg: 14,
      isDoubleKb: true,
    });

    // Bodyweight (null) automatically resets isDoubleKb to false
    const bwRes = await app.inject({
      method: 'PUT',
      url: `/api/profiles/profile-a/weights/${created.id}`,
      headers,
      payload: { defaultWeightKg: null, isDoubleKb: true },
    });
    expect(bwRes.statusCode).toBe(200);
    expect(bwRes.json()).toMatchObject({
      defaultWeightKg: null,
      isDoubleKb: false,
    });

    // Reject unknown profile/exercise with 404
    const missingWeight = await app.inject({
      method: 'PUT',
      url: '/api/profiles/nonexistent/weights/ex-kb-swing',
      headers,
      payload: { defaultWeightKg: 16, isDoubleKb: false },
    });
    expect(missingWeight.statusCode).toBe(404);

    // Preset protection: cannot overwrite nameDe or delete built-in preset
    const blockedPresetEdit = await app.inject({
      method: 'PATCH',
      url: '/api/exercises/ex-kb-swing',
      headers,
      payload: { nameDe: 'Hacked Swing' },
    });
    expect(blockedPresetEdit.statusCode).toBe(403);

    const blockedPresetDelete = await app.inject({
      method: 'DELETE',
      url: '/api/exercises/ex-kb-swing',
      headers,
      payload: {},
    });
    expect(blockedPresetDelete.statusCode).toBe(403);

    // Allowed: attach external https video link to a preset exercise
    const presetLink = await app.inject({
      method: 'PATCH',
      url: '/api/exercises/ex-kb-swing',
      headers,
      payload: { mediaUrl: 'https://www.youtube.com/watch?v=swing-demo' },
    });
    expect(presetLink.statusCode).toBe(200);
    expect(presetLink.json().mediaUrl).toBe('https://www.youtube.com/watch?v=swing-demo');

    // Delete custom exercise
    const deletedRes = await app.inject({
      method: 'DELETE',
      url: `/api/exercises/${created.id}`,
      headers,
      payload: {},
    });
    expect(deletedRes.statusCode).toBe(200);
    expect(deletedRes.json()).toEqual({ deleted: true, id: created.id });
  });

  it('non-destructively backfills new exercises & workouts onto an existing Etappe 1 SQLite DB', async () => {
    const config = loadConfig({
      nodeEnv: 'test',
      isProduction: false,
      dbPath: ':memory:',
      staticDir: null,
      appOrigin: 'https://bellflow.example.com',
      householdUser: 'haushalt',
      initialPassword: 'InitialPassword-ShouldNotOverwrite!',
    });

    const handle = openDatabase(':memory:');
    try {
      const now = Date.now() - 10_000;
      const customPasswordHash = '$argon2id$v=19$m=19456,t=2,p=1$customUserHashPreserved';

      // Simulate an existing Etappe 1 database with user-modified data
      await handle.db.insert(authAccounts).values({
        id: 'household-main',
        username: 'haushalt',
        passwordHash: customPasswordHash,
        createdAt: now,
        updatedAt: now,
      });

      await handle.db.insert(profiles).values([
        {
          id: 'profile-a',
          slug: 'profil-a',
          displayName: 'Alex',
          themePreference: 'light',
          audioMode: 'tones_and_voice',
          createdAt: now,
        },
        {
          id: 'profile-b',
          slug: 'profil-b',
          displayName: 'Lisa',
          themePreference: 'dark',
          audioMode: 'mute',
          createdAt: now,
        },
      ]);

      // Only seed first 3 exercises (simulating partial Etappe 1 catalog) + 1 custom exercise
      for (const ex of STARTER_EXERCISES.slice(0, 3)) {
        await handle.db.insert(exercises).values({
          id: ex.id,
          slug: ex.slug,
          nameDe: ex.nameDe,
          shortCue: ex.shortCue,
          category: ex.category,
          difficulty: ex.difficulty,
          isUnilateral: ex.isUnilateral,
          primaryMusclesJson: JSON.stringify(ex.primaryMuscles),
          secondaryMusclesJson: JSON.stringify(ex.secondaryMuscles),
          whyGood: ex.whyGood,
          instructionsJson: JSON.stringify(ex.instructions),
          mediaUrl: null,
          isCustom: false,
          createdAt: now,
        });
      }

      // User customized weight on Kettlebell Swing to 24 kg!
      await handle.db.insert(profileExerciseWeights).values({
        profileId: 'profile-a',
        exerciseId: 'ex-kb-swing',
        defaultWeightKg: 24,
        isDoubleKb: true,
        notes: '',
        updatedAt: now,
      });

      // User's own custom exercise (even colliding with a new starter slug must not break seed!)
      await handle.db.insert(exercises).values({
        id: 'ex-custom-user-1',
        slug: 'kettlebell-thruster',
        nameDe: 'Meine eigene Übung',
        shortCue: 'Fokus halten',
        category: 'kettlebell',
        difficulty: 'medium',
        isUnilateral: false,
        primaryMusclesJson: JSON.stringify(['core']),
        secondaryMusclesJson: JSON.stringify([]),
        whyGood: 'Persönlicher Favorit',
        instructionsJson: JSON.stringify({ steps: ['Los'], breathing: 'Ruhig', commonMistakes: [] }),
        mediaUrl: null,
        isCustom: true,
        createdAt: now,
      });

      // Run Etappe 3 seed upgrade
      const firstRun = await ensureSeedData(handle.db, config);
      expect(firstRun.createdAccount).toBe(false);
      expect(firstRun.addedExercises).toBe(STARTER_EXERCISES.length - 3);
      expect(firstRun.addedWorkouts).toBe(6);

      // Verify existing user data is 100% untouched
      const [acct] = await handle.db.select().from(authAccounts);
      expect(acct?.passwordHash).toBe(customPasswordHash);

      const [profA] = await handle.db.select().from(profiles).where(eq(profiles.id, 'profile-a'));
      expect(profA?.displayName).toBe('Alex');
      expect(profA?.audioMode).toBe('tones_and_voice');

      const [swingWeight] = await handle.db
        .select()
        .from(profileExerciseWeights)
        .where(eq(profileExerciseWeights.exerciseId, 'ex-kb-swing'));
      expect(swingWeight?.defaultWeightKg).toBe(24);
      expect(swingWeight?.isDoubleKb).toBe(true);

      // Verify custom exercise still exists alongside all 28 starter exercises
      const allEx = await handle.db.select().from(exercises);
      expect(allEx).toHaveLength(STARTER_EXERCISES.length + 1);

      const allWk = await handle.db.select().from(workouts);
      expect(allWk).toHaveLength(6);

      // Second run is a clean no-op
      const secondRun = await ensureSeedData(handle.db, config);
      expect(secondRun.createdAccount).toBe(false);
      expect(secondRun.addedExercises).toBe(0);
      expect(secondRun.addedWorkouts).toBe(0);
    } finally {
      handle.close();
    }
  });
});
