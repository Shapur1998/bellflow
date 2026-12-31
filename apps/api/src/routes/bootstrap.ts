import {
  updateProfileInputSchema,
  updateWeightInputSchema,
  type ExerciseDto,
  type ExerciseWeightDto,
  type ProfileDto,
} from '@bellflow/core';
import { asc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { BellFlowDb } from '../db/index.js';
import { exercises, profileExerciseWeights, profiles } from '../db/schema.js';
import { mapExerciseRow } from './exercises.js';
import { loadRecentLogs } from './logs.js';
import { loadWorkoutsWithBlocks } from './workouts.js';

export async function registerBootstrapRoutes(
  app: FastifyInstance,
  db: BellFlowDb,
): Promise<void> {
  app.get('/api/bootstrap', async () => {
    const profileRows = await db.select().from(profiles).orderBy(asc(profiles.createdAt));
    const exerciseRows = await db.select().from(exercises).orderBy(asc(exercises.createdAt));
    const weightRows = await db.select().from(profileExerciseWeights);

    const mappedProfiles: ProfileDto[] = profileRows.map((p) => ({
      id: p.id,
      slug: p.slug,
      displayName: p.displayName,
      themePreference: p.themePreference as ProfileDto['themePreference'],
      audioMode: p.audioMode as ProfileDto['audioMode'],
    }));

    const mappedExercises: ExerciseDto[] = exerciseRows.map(mapExerciseRow);

    const mappedWeights: ExerciseWeightDto[] = weightRows.map((w) => ({
      profileId: w.profileId,
      exerciseId: w.exerciseId,
      defaultWeightKg: w.defaultWeightKg,
      isDoubleKb: w.isDoubleKb,
    }));

    const mappedWorkouts = await loadWorkoutsWithBlocks(db);
    const recentLogs = await loadRecentLogs(db, 120);

    return {
      profiles: mappedProfiles,
      exercises: mappedExercises,
      weights: mappedWeights,
      workouts: mappedWorkouts,
      recentLogs,
    };
  });

  app.patch('/api/profiles/:id', async (req, reply) => {
    const params = z.object({ id: z.string().min(1).max(64) }).strict().safeParse(req.params);
    const body = updateProfileInputSchema.safeParse(req.body);
    if (!params.success || !body.success) {
      return reply.code(400).send({ error: 'Ungültige Profileingabe.' });
    }

    const [existing] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.id, params.data.id))
      .limit(1);

    if (!existing) {
      return reply.code(404).send({ error: 'Profil nicht gefunden.' });
    }

    const nextDisplayName = body.data.displayName ?? existing.displayName;
    const nextTheme = body.data.themePreference ?? existing.themePreference;
    const nextAudio = body.data.audioMode ?? existing.audioMode;

    await db
      .update(profiles)
      .set({
        displayName: nextDisplayName,
        themePreference: nextTheme,
        audioMode: nextAudio,
      })
      .where(eq(profiles.id, existing.id));

    return {
      id: existing.id,
      slug: existing.slug,
      displayName: nextDisplayName,
      themePreference: nextTheme,
      audioMode: nextAudio,
    };
  });

  app.put('/api/profiles/:profileId/weights/:exerciseId', async (req, reply) => {
    const params = z
      .object({
        profileId: z.string().min(1).max(64),
        exerciseId: z.string().min(1).max(64),
      })
      .strict()
      .safeParse(req.params);
    const body = updateWeightInputSchema.safeParse(req.body);

    if (!params.success || !body.success) {
      return reply.code(400).send({ error: 'Ungültige Gewichtseingabe.' });
    }

    const [profileRow] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.id, params.data.profileId))
      .limit(1);
    if (!profileRow) {
      return reply.code(404).send({ error: 'Profil nicht gefunden.' });
    }

    const [exerciseRow] = await db
      .select({ id: exercises.id })
      .from(exercises)
      .where(eq(exercises.id, params.data.exerciseId))
      .limit(1);
    if (!exerciseRow) {
      return reply.code(404).send({ error: 'Übung nicht gefunden.' });
    }

    const effectiveDoubleKb =
      body.data.defaultWeightKg === null ? false : body.data.isDoubleKb;
    const now = Date.now();
    await db
      .insert(profileExerciseWeights)
      .values({
        profileId: params.data.profileId,
        exerciseId: params.data.exerciseId,
        defaultWeightKg: body.data.defaultWeightKg,
        isDoubleKb: effectiveDoubleKb,
        notes: '',
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [profileExerciseWeights.profileId, profileExerciseWeights.exerciseId],
        set: {
          defaultWeightKg: body.data.defaultWeightKg,
          isDoubleKb: effectiveDoubleKb,
          updatedAt: now,
        },
      });

    return {
      profileId: params.data.profileId,
      exerciseId: params.data.exerciseId,
      defaultWeightKg: body.data.defaultWeightKg,
      isDoubleKb: effectiveDoubleKb,
    };
  });
}
