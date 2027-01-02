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
import { ensureSeedData, PRESET_WORKOUTS, STARTER_EXERCISES } from './db/seed.js';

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
    expect(data.workouts).toHaveLength(PRESET_WORKOUTS.length);
    expect(data.exercises).toHaveLength(47);
    const ardaWorkout = data.workouts.find((w: { id: string }) => w.id === 'wk-arda-mobility-25');
    expect(ardaWorkout).toBeDefined();
    const ardaExerciseCount = ardaWorkout.blocks.reduce(
      (sum: number, blk: { exercises: unknown[] }) => sum + blk.exercises.length,
      0,
    );
    expect(ardaExerciseCount).toBe(15);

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
      expect(firstRun.addedWorkouts).toBe(PRESET_WORKOUTS.length);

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

      // Verify custom exercise still exists alongside all 38 starter exercises
      const allEx = await handle.db.select().from(exercises);
      expect(allEx).toHaveLength(STARTER_EXERCISES.length + 1);

      const allWk = await handle.db.select().from(workouts);
      expect(allWk).toHaveLength(PRESET_WORKOUTS.length);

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

describe('BellFlow Etappe 4: Workout Builder CRUD & Workout Logs', () => {
  it('enforces 401 auth on /api/workouts and /api/logs endpoints', async () => {
    const app = await createTestApp();

    const getWorkouts = await app.inject({ method: 'GET', url: '/api/workouts' });
    expect(getWorkouts.statusCode).toBe(401);

    const postWorkout = await app.inject({
      method: 'POST',
      url: '/api/workouts',
      headers: {
        origin: 'https://bellflow.example.com',
        'content-type': 'application/json',
      },
      payload: { title: 'Test', blocks: [] },
    });
    expect(postWorkout.statusCode).toBe(401);

    const getLogs = await app.inject({ method: 'GET', url: '/api/logs' });
    expect(getLogs.statusCode).toBe(401);

    const postLog = await app.inject({
      method: 'POST',
      url: '/api/logs',
      headers: {
        origin: 'https://bellflow.example.com',
        'content-type': 'application/json',
      },
      payload: {},
    });
    expect(postLog.statusCode).toBe(401);
  });

  it('supports custom multi-block workout CRUD, preset protection, favorite ordering, and duplication', async () => {
    const app = await createTestApp();
    const cookieHeader = await loginAndGetCookie(app);
    const headers = {
      cookie: cookieHeader,
      origin: 'https://bellflow.example.com',
      'content-type': 'application/json',
    };

    // Initial seeded presets
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/workouts',
      headers: { cookie: cookieHeader },
    });
    expect(listRes.statusCode).toBe(200);
    const initialWorkouts = listRes.json();
    expect(initialWorkouts).toHaveLength(PRESET_WORKOUTS.length);
    const presetWorkout = initialWorkouts.find(
      (w: { isPreset: boolean; isFavorite: boolean }) => w.isPreset && !w.isFavorite,
    );
    expect(presetWorkout).toBeDefined();

    // Reject unknown exerciseId on create
    const badCreate = await app.inject({
      method: 'POST',
      url: '/api/workouts',
      headers,
      payload: {
        title: 'Ungültiges Workout',
        description: 'Enthält unbekannte Übung',
        blocks: [
          {
            title: 'Hauptblock',
            blockType: 'interval',
            rounds: 3,
            workSec: 40,
            restSec: 20,
            roundRestSec: 60,
            switchSec: 5,
            unilateralMode: 'sequential_sides',
            exercises: [{ exerciseId: 'ex-does-not-exist', notes: '' }],
          },
        ],
      },
    });
    expect(badCreate.statusCode).toBe(400);

    // Create multi-block custom workout
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/workouts',
      headers,
      payload: {
        title: 'Abend-Kraft & Core',
        description: 'Zwei Blöcke für Kraft und Rumpf',
        isFavorite: false,
        blocks: [
          {
            title: 'Warm-up',
            blockType: 'interval',
            rounds: 2,
            workSec: 30,
            restSec: 15,
            roundRestSec: 30,
            switchSec: 5,
            unilateralMode: 'sequential_sides',
            exercises: [{ exerciseId: 'ex-clean-press', notes: 'Locker starten' }],
          },
          {
            title: 'Kettlebell Power',
            blockType: 'emom',
            rounds: 4,
            workSec: 45,
            restSec: 15,
            roundRestSec: 60,
            switchSec: 5,
            unilateralMode: 'alternate_rounds',
            exercises: [
              { exerciseId: 'ex-kb-swing', notes: 'Explosiv' },
              { exerciseId: 'ex-goblet-squat', notes: 'Tief bleiben' },
            ],
          },
        ],
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json();
    expect(created.id).toMatch(/^wk-custom-/);
    expect(created.isPreset).toBe(false);
    expect(created.isFavorite).toBe(false);
    expect(created.blocks).toHaveLength(2);
    expect(created.blocks[0].orderIndex).toBe(0);
    expect(created.blocks[0].exerciseNotes).toEqual({ 'ex-clean-press': 'Locker starten' });
    expect(created.blocks[1].exercises.map((e: { id: string }) => e.id)).toEqual([
      'ex-kb-swing',
      'ex-goblet-squat',
    ]);

    // Edit custom workout (including atomic block replacement)
    const patchCustomRes = await app.inject({
      method: 'PATCH',
      url: `/api/workouts/${created.id}`,
      headers,
      payload: {
        title: 'Abend-Kraft & Core v2',
        isFavorite: true,
        blocks: [
          {
            title: 'Kompakt-Zirkel',
            blockType: 'circuit',
            rounds: 5,
            workSec: 40,
            restSec: 20,
            roundRestSec: 45,
            switchSec: 5,
            unilateralMode: 'sequential_sides',
            exercises: [{ exerciseId: 'ex-kb-swing', notes: 'Spannung halten' }],
          },
        ],
      },
    });
    expect(patchCustomRes.statusCode).toBe(200);
    const patchedCustom = patchCustomRes.json();
    expect(patchedCustom.title).toBe('Abend-Kraft & Core v2');
    expect(patchedCustom.isFavorite).toBe(true);
    expect(patchedCustom.blocks).toHaveLength(1);
    expect(patchedCustom.blocks[0].title).toBe('Kompakt-Zirkel');
    expect(patchedCustom.blocks[0].exercises).toHaveLength(1);

    // Reject unknown exerciseId on custom workout PATCH
    const badPatchBlocks = await app.inject({
      method: 'PATCH',
      url: `/api/workouts/${created.id}`,
      headers,
      payload: {
        blocks: [
          {
            title: 'Kaputt',
            blockType: 'interval',
            rounds: 2,
            workSec: 30,
            restSec: 15,
            roundRestSec: 0,
            switchSec: 5,
            unilateralMode: 'sequential_sides',
            exercises: [{ exerciseId: 'ex-missing-999', notes: '' }],
          },
        ],
      },
    });
    expect(badPatchBlocks.statusCode).toBe(400);

    // Preset protection: toggling isFavorite is allowed
    const favPresetRes = await app.inject({
      method: 'PATCH',
      url: `/api/workouts/${presetWorkout.id}`,
      headers,
      payload: { isFavorite: true },
    });
    expect(favPresetRes.statusCode).toBe(200);
    expect(favPresetRes.json().isFavorite).toBe(true);

    // Verify favorite ordering: all favorites strictly precede non-favorites
    const orderedRes = await app.inject({
      method: 'GET',
      url: '/api/workouts',
      headers: { cookie: cookieHeader },
    });
    const orderedWorkouts = orderedRes.json() as Array<{ id: string; isFavorite: boolean }>;
    const firstNonFavIdx = orderedWorkouts.findIndex((w) => !w.isFavorite);
    expect(firstNonFavIdx).toBeGreaterThan(0);
    for (let i = firstNonFavIdx; i < orderedWorkouts.length; i++) {
      expect(orderedWorkouts[i]!.isFavorite).toBe(false);
    }
    expect(
      orderedWorkouts.slice(0, firstNonFavIdx).some((w) => w.id === presetWorkout.id),
    ).toBe(true);

    // Preset protection: editing title/description/blocks returns 403 with clear German message
    const blockedPresetEdit = await app.inject({
      method: 'PATCH',
      url: `/api/workouts/${presetWorkout.id}`,
      headers,
      payload: { title: 'Überschrieben' },
    });
    expect(blockedPresetEdit.statusCode).toBe(403);
    expect(blockedPresetEdit.json().error).toBe(
      'Standard-Workouts können nicht direkt überschrieben werden — bitte duplizieren.',
    );

    // Preset protection: deleting preset returns 403
    const blockedPresetDelete = await app.inject({
      method: 'DELETE',
      url: `/api/workouts/${presetWorkout.id}`,
      headers,
      payload: {},
    });
    expect(blockedPresetDelete.statusCode).toBe(403);

    // Duplicate preset into a custom editable workout
    const dupRes = await app.inject({
      method: 'POST',
      url: `/api/workouts/${presetWorkout.id}/duplicate`,
      headers,
      payload: {},
    });
    expect(dupRes.statusCode).toBe(201);
    const duplicated = dupRes.json();
    expect(duplicated.id).toMatch(/^wk-custom-/);
    expect(duplicated.id).not.toBe(presetWorkout.id);
    expect(duplicated.title).toBe(`${presetWorkout.title} (Kopie)`.slice(0, 90));
    expect(duplicated.isPreset).toBe(false);
    expect(duplicated.isFavorite).toBe(false);
    expect(duplicated.blocks).toHaveLength(presetWorkout.blocks.length);
    expect(duplicated.blocks[0].exercises.length).toBe(presetWorkout.blocks[0].exercises.length);

    // Delete custom workouts cleanly
    const delCreated = await app.inject({
      method: 'DELETE',
      url: `/api/workouts/${created.id}`,
      headers,
      payload: {},
    });
    expect(delCreated.statusCode).toBe(200);
    expect(delCreated.json()).toEqual({ deleted: true, id: created.id });

    const delMissing = await app.inject({
      method: 'DELETE',
      url: `/api/workouts/${created.id}`,
      headers,
      payload: {},
    });
    expect(delMissing.statusCode).toBe(404);
  });

  it('supports workout logs CRUD, offline-outbox idempotency, graceful deleted workoutId, RPE/notes PATCH, and /api/bootstrap recentLogs', async () => {
    const app = await createTestApp();
    const cookieHeader = await loginAndGetCookie(app);
    const headers = {
      cookie: cookieHeader,
      origin: 'https://bellflow.example.com',
      'content-type': 'application/json',
    };

    const bootBefore = await app.inject({
      method: 'GET',
      url: '/api/bootstrap',
      headers: { cookie: cookieHeader },
    });
    expect(bootBefore.statusCode).toBe(200);
    const bootBeforeData = bootBefore.json();
    expect(bootBeforeData.recentLogs).toEqual([]);
    const presetWorkoutId = bootBeforeData.workouts[0].id as string;

    // Reject unknown participant profileId
    const badParticipantLog = await app.inject({
      method: 'POST',
      url: '/api/logs',
      headers,
      payload: {
        title: 'Ungültiger Teilnehmer',
        mode: 'solo',
        startedAt: 1_700_000_000_000,
        finishedAt: 1_700_001_200_000,
        durationSec: 1200,
        participants: [{ profileId: 'profile-nonexistent', weights: {} }],
      },
    });
    expect(badParticipantLog.statusCode).toBe(400);

    // Create workout log with explicit client-generated id (for offline outbox sync)
    const clientLogId = 'log-offline-sync-0001';
    const logPayload = {
      id: clientLogId,
      workoutId: presetWorkoutId,
      title: 'Ganzkörper-Klassiker',
      mode: 'partner',
      startedAt: 1_700_000_000_000,
      finishedAt: 1_700_001_500_000,
      durationSec: 1500,
      summary: {
        exerciseIds: ['ex-kb-swing', 'ex-goblet-squat'],
        primaryMuscles: ['glutes', 'quads'],
        blockCount: 2,
        totalRounds: 6,
        partnerStyle: 'simultaneous',
      },
      notes: 'Starkes Tempo heute',
      participants: [
        {
          profileId: 'profile-a',
          weights: {
            'ex-kb-swing': { kg: 16, isDoubleKb: false },
            'ex-goblet-squat': { kg: 12, isDoubleKb: false },
          },
          perceivedEffort: 4,
        },
        {
          profileId: 'profile-b',
          weights: {
            'ex-kb-swing': { kg: 12, isDoubleKb: false },
          },
          perceivedEffort: null,
        },
      ],
    };

    const createLogRes = await app.inject({
      method: 'POST',
      url: '/api/logs',
      headers,
      payload: logPayload,
    });
    expect(createLogRes.statusCode).toBe(201);
    const createdLog = createLogRes.json();
    expect(createdLog.id).toBe(clientLogId);
    expect(createdLog.workoutId).toBe(presetWorkoutId);
    expect(createdLog.participants).toHaveLength(2);
    expect(createdLog.participants[0].displayName).toBeTruthy();
    expect(createdLog.participants[0].weights['ex-kb-swing']).toEqual({
      kg: 16,
      isDoubleKb: false,
    });

    // Idempotent duplicate POST with same id returns 200 with existing log (no error, no duplicate)
    const duplicatePostRes = await app.inject({
      method: 'POST',
      url: '/api/logs',
      headers,
      payload: {
        ...logPayload,
        notes: 'Duplicate retry payload should not overwrite',
      },
    });
    expect(duplicatePostRes.statusCode).toBe(200);
    expect(duplicatePostRes.json().id).toBe(clientLogId);
    expect(duplicatePostRes.json().notes).toBe('Starkes Tempo heute');

    // Offline resilience: non-existent workoutId is stored as null instead of failing FK
    const orphanLogRes = await app.inject({
      method: 'POST',
      url: '/api/logs',
      headers,
      payload: {
        workoutId: 'wk-deleted-while-offline',
        title: 'Gelöschtes Custom Workout',
        mode: 'solo',
        startedAt: 1_700_002_000_000,
        finishedAt: 1_700_003_000_000,
        durationSec: 1000,
        participants: [
          {
            profileId: 'profile-a',
            weights: { 'ex-kb-swing': { kg: 20, isDoubleKb: false } },
            perceivedEffort: 5,
          },
        ],
      },
    });
    expect(orphanLogRes.statusCode).toBe(201);
    const orphanLog = orphanLogRes.json();
    expect(orphanLog.workoutId).toBeNull();

    // PATCH RPE & notes (preserving existing weights when weights is omitted)
    const patchLogRes = await app.inject({
      method: 'PATCH',
      url: `/api/logs/${clientLogId}`,
      headers,
      payload: {
        notes: 'Sehr gutes Gefühl nach dem Cooldown',
        participants: [
          {
            profileId: 'profile-b',
            perceivedEffort: 3,
          },
        ],
      },
    });
    expect(patchLogRes.statusCode).toBe(200);
    const patchedLog = patchLogRes.json();
    expect(patchedLog.notes).toBe('Sehr gutes Gefühl nach dem Cooldown');
    const profB = patchedLog.participants.find(
      (p: { profileId: string }) => p.profileId === 'profile-b',
    );
    expect(profB.perceivedEffort).toBe(3);
    expect(profB.weights['ex-kb-swing']).toEqual({ kg: 12, isDoubleKb: false });

    // GET /api/logs ordered by finishedAt DESC and respects ?limit=
    const getLogsRes = await app.inject({
      method: 'GET',
      url: '/api/logs?limit=1',
      headers: { cookie: cookieHeader },
    });
    expect(getLogsRes.statusCode).toBe(200);
    expect(getLogsRes.json()).toHaveLength(1);
    expect(getLogsRes.json()[0].id).toBe(orphanLog.id);

    const getAllLogsRes = await app.inject({
      method: 'GET',
      url: '/api/logs',
      headers: { cookie: cookieHeader },
    });
    expect(getAllLogsRes.statusCode).toBe(200);
    expect(getAllLogsRes.json().map((l: { id: string }) => l.id)).toEqual([
      orphanLog.id,
      clientLogId,
    ]);

    // /api/bootstrap includes recentLogs
    const bootAfter = await app.inject({
      method: 'GET',
      url: '/api/bootstrap',
      headers: { cookie: cookieHeader },
    });
    expect(bootAfter.statusCode).toBe(200);
    expect(bootAfter.json().recentLogs).toHaveLength(2);
    expect(bootAfter.json().recentLogs[0].id).toBe(orphanLog.id);

    // DELETE log
    const delLogRes = await app.inject({
      method: 'DELETE',
      url: `/api/logs/${clientLogId}`,
      headers,
      payload: {},
    });
    expect(delLogRes.statusCode).toBe(200);
    expect(delLogRes.json()).toEqual({ deleted: true, id: clientLogId });

    const delLogMissing = await app.inject({
      method: 'DELETE',
      url: `/api/logs/${clientLogId}`,
      headers,
      payload: {},
    });
    expect(delLogMissing.statusCode).toBe(404);
  });
});
