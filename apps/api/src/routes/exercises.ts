import crypto from 'node:crypto';
import {
  createExerciseInputSchema,
  updateExerciseInputSchema,
  type ExerciseDto,
} from '@bellflow/core';
import { asc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { BellFlowDb } from '../db/index.js';
import { exercises, profileExerciseWeights, profiles } from '../db/schema.js';

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapExerciseRow(row: typeof exercises.$inferSelect): ExerciseDto {
  return {
    id: row.id,
    slug: row.slug,
    nameDe: row.nameDe,
    shortCue: row.shortCue,
    category: row.category as ExerciseDto['category'],
    difficulty: row.difficulty as ExerciseDto['difficulty'],
    isUnilateral: row.isUnilateral,
    primaryMuscles: safeJsonParse<string[]>(row.primaryMusclesJson, []),
    secondaryMuscles: safeJsonParse<string[]>(row.secondaryMusclesJson, []),
    whyGood: row.whyGood,
    instructions: safeJsonParse<ExerciseDto['instructions']>(row.instructionsJson, {
      steps: [],
      breathing: '',
      commonMistakes: [],
    }),
    mediaUrl: row.mediaUrl,
    isCustom: row.isCustom,
  };
}

function slugifyGerman(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'uebung'}-${suffix}`;
}

export async function registerExerciseRoutes(
  app: FastifyInstance,
  db: BellFlowDb,
): Promise<void> {
  app.get('/api/exercises', async () => {
    const rows = await db.select().from(exercises).orderBy(asc(exercises.createdAt));
    return rows.map(mapExerciseRow);
  });

  app.post('/api/exercises', async (req, reply) => {
    const parsed = createExerciseInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Ungültige Übungseingabe.',
      });
    }

    const input = parsed.data;
    const now = Date.now();
    const id = `ex-custom-${crypto.randomUUID().slice(0, 12)}`;
    const slug = slugifyGerman(input.nameDe);

    // Deduplicate muscle arrays and exclude primary muscles from secondary
    const primaryMuscles = Array.from(new Set(input.primaryMuscles));
    const primarySet = new Set(primaryMuscles);
    const secondaryMuscles = Array.from(new Set(input.secondaryMuscles)).filter(
      (m) => !primarySet.has(m),
    );

    const newRow: typeof exercises.$inferInsert = {
      id,
      slug,
      nameDe: input.nameDe,
      shortCue: input.shortCue,
      category: input.category,
      difficulty: input.difficulty,
      isUnilateral: input.isUnilateral,
      primaryMusclesJson: JSON.stringify(primaryMuscles),
      secondaryMusclesJson: JSON.stringify(secondaryMuscles),
      whyGood: input.whyGood,
      instructionsJson: JSON.stringify(input.instructions),
      mediaUrl: input.mediaUrl ?? null,
      isCustom: true,
      createdAt: now,
    };

    await db.insert(exercises).values(newRow);

    // Initialize weight entries for all household profiles
    const allProfiles = await db.select({ id: profiles.id }).from(profiles);
    const defaultKg = input.category === 'kettlebell' ? 12 : null;
    for (const prof of allProfiles) {
      await db
        .insert(profileExerciseWeights)
        .values({
          profileId: prof.id,
          exerciseId: id,
          defaultWeightKg: defaultKg,
          isDoubleKb: false,
          notes: '',
          updatedAt: now,
        })
        .onConflictDoNothing();
    }

    const [created] = await db.select().from(exercises).where(eq(exercises.id, id)).limit(1);
    return reply.code(201).send(mapExerciseRow(created!));
  });

  app.patch('/api/exercises/:id', async (req, reply) => {
    const params = z.object({ id: z.string().min(1).max(64) }).strict().safeParse(req.params);
    const parsed = updateExerciseInputSchema.safeParse(req.body);
    if (!params.success || !parsed.success) {
      return reply.code(400).send({
        error: parsed.success
          ? 'Ungültige Übungs-ID.'
          : (parsed.error.issues[0]?.message ?? 'Ungültige Übungsänderung.'),
      });
    }

    const [existing] = await db
      .select()
      .from(exercises)
      .where(eq(exercises.id, params.data.id))
      .limit(1);

    if (!existing) {
      return reply.code(404).send({ error: 'Übung nicht gefunden.' });
    }

    const patch = parsed.data;
    // Built-in starter exercises only allow attaching/updating mediaUrl; custom exercises are fully editable
    if (!existing.isCustom) {
      const changedKeys = Object.keys(patch).filter(
        (k) => patch[k as keyof typeof patch] !== undefined,
      );
      const onlyMediaUrl = changedKeys.every((k) => k === 'mediaUrl');
      if (!onlyMediaUrl) {
        return reply.code(403).send({
          error: 'Standardübungen können nicht überschrieben werden — nur eigene Übungen oder Video-Links.',
        });
      }
    }

    const nextPrimary = patch.primaryMuscles
      ? Array.from(new Set(patch.primaryMuscles))
      : safeJsonParse<string[]>(existing.primaryMusclesJson, []);
    const primarySet = new Set(nextPrimary);
    const rawSecondary = patch.secondaryMuscles
      ? patch.secondaryMuscles
      : safeJsonParse<string[]>(existing.secondaryMusclesJson, []);
    const nextSecondary = Array.from(new Set(rawSecondary)).filter((m) => !primarySet.has(m));

    await db
      .update(exercises)
      .set({
        nameDe: patch.nameDe ?? existing.nameDe,
        shortCue: patch.shortCue ?? existing.shortCue,
        category: patch.category ?? existing.category,
        difficulty: patch.difficulty ?? existing.difficulty,
        isUnilateral: patch.isUnilateral ?? existing.isUnilateral,
        primaryMusclesJson: JSON.stringify(nextPrimary),
        secondaryMusclesJson: JSON.stringify(nextSecondary),
        whyGood: patch.whyGood ?? existing.whyGood,
        instructionsJson: patch.instructions
          ? JSON.stringify(patch.instructions)
          : existing.instructionsJson,
        mediaUrl: patch.mediaUrl === undefined ? existing.mediaUrl : patch.mediaUrl,
      })
      .where(eq(exercises.id, existing.id));

    const [updated] = await db
      .select()
      .from(exercises)
      .where(eq(exercises.id, existing.id))
      .limit(1);

    return mapExerciseRow(updated!);
  });

  app.delete('/api/exercises/:id', async (req, reply) => {
    const params = z.object({ id: z.string().min(1).max(64) }).strict().safeParse(req.params);
    if (!params.success) {
      return reply.code(400).send({ error: 'Ungültige Übungs-ID.' });
    }

    const [existing] = await db
      .select()
      .from(exercises)
      .where(eq(exercises.id, params.data.id))
      .limit(1);

    if (!existing) {
      return reply.code(404).send({ error: 'Übung nicht gefunden.' });
    }

    if (!existing.isCustom) {
      return reply.code(403).send({ error: 'Standardübungen können nicht gelöscht werden.' });
    }

    await db.delete(exercises).where(eq(exercises.id, existing.id));
    return { deleted: true, id: existing.id };
  });
}
