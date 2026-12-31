import {
  updateProfileInputSchema,
  updateWeightInputSchema,
  type ExerciseDto,
  type ExerciseWeightDto,
  type ProfileDto,
  type WorkoutBlockDto,
  type WorkoutDto,
} from '@bellflow/core';
import { asc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { BellFlowDb } from '../db/index.js';
import {
  exercises,
  profileExerciseWeights,
  profiles,
  workoutBlockExercises,
  workoutBlocks,
  workouts,
} from '../db/schema.js';
import { mapExerciseRow } from './exercises.js';

export async function registerBootstrapRoutes(
  app: FastifyInstance,
  db: BellFlowDb,
): Promise<void> {
  app.get('/api/bootstrap', async () => {
    const profileRows = await db.select().from(profiles).orderBy(asc(profiles.createdAt));
    const exerciseRows = await db.select().from(exercises).orderBy(asc(exercises.createdAt));
    const weightRows = await db.select().from(profileExerciseWeights);
    const workoutRows = await db.select().from(workouts).orderBy(asc(workouts.createdAt));
    const blockRows = await db
      .select()
      .from(workoutBlocks)
      .orderBy(asc(workoutBlocks.orderIndex));
    const blockExerciseRows = await db
      .select()
      .from(workoutBlockExercises)
      .orderBy(asc(workoutBlockExercises.orderIndex));

    const mappedProfiles: ProfileDto[] = profileRows.map((p) => ({
      id: p.id,
      slug: p.slug,
      displayName: p.displayName,
      themePreference: p.themePreference as ProfileDto['themePreference'],
      audioMode: p.audioMode as ProfileDto['audioMode'],
    }));

    const mappedExercises: ExerciseDto[] = exerciseRows.map(mapExerciseRow);
    const exerciseMap = new Map(mappedExercises.map((e) => [e.id, e]));

    const mappedWeights: ExerciseWeightDto[] = weightRows.map((w) => ({
      profileId: w.profileId,
      exerciseId: w.exerciseId,
      defaultWeightKg: w.defaultWeightKg,
      isDoubleKb: w.isDoubleKb,
    }));

    const mappedWorkouts: WorkoutDto[] = workoutRows.map((w) => {
      const wBlocks: WorkoutBlockDto[] = blockRows
        .filter((b) => b.workoutId === w.id)
        .map((b) => {
          const items = blockExerciseRows.filter((be) => be.blockId === b.id);
          const bEx: ExerciseDto[] = [];
          const exerciseNotes: Record<string, string> = {};

          for (const item of items) {
            const found = exerciseMap.get(item.exerciseId);
            if (found) {
              bEx.push(found);
              if (item.notes) {
                exerciseNotes[found.id] = item.notes;
              }
            }
          }

          return {
            id: b.id,
            orderIndex: b.orderIndex,
            title: b.title,
            blockType: b.blockType as WorkoutBlockDto['blockType'],
            rounds: b.rounds,
            workSec: b.workSec,
            restSec: b.restSec,
            roundRestSec: b.roundRestSec,
            switchSec: b.switchSec,
            unilateralMode: b.unilateralMode as WorkoutBlockDto['unilateralMode'],
            exercises: bEx,
            ...(Object.keys(exerciseNotes).length > 0 ? { exerciseNotes } : {}),
          };
        });

      return {
        id: w.id,
        title: w.title,
        description: w.description,
        isPreset: w.isPreset,
        isFavorite: w.isFavorite,
        blocks: wBlocks,
      };
    });

    return {
      profiles: mappedProfiles,
      exercises: mappedExercises,
      weights: mappedWeights,
      workouts: mappedWorkouts,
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
