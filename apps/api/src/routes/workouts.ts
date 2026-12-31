import crypto from 'node:crypto';
import {
  createWorkoutInputSchema,
  updateWorkoutInputSchema,
  type ExerciseDto,
  type WorkoutBlockDto,
  type WorkoutBlockInput,
  type WorkoutDto,
} from '@bellflow/core';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { BellFlowDb } from '../db/index.js';
import {
  exercises,
  workoutBlockExercises,
  workoutBlocks,
  workouts,
} from '../db/schema.js';
import { mapExerciseRow } from './exercises.js';

type DbTransaction = Parameters<Parameters<BellFlowDb['transaction']>[0]>[0];

export async function loadWorkoutsWithBlocks(
  db: BellFlowDb,
  workoutId?: string,
): Promise<WorkoutDto[]> {
  const workoutRows = workoutId
    ? await db
        .select()
        .from(workouts)
        .where(eq(workouts.id, workoutId))
        .orderBy(desc(workouts.isFavorite), asc(workouts.createdAt))
    : await db
        .select()
        .from(workouts)
        .orderBy(desc(workouts.isFavorite), asc(workouts.createdAt));

  if (workoutRows.length === 0) {
    return [];
  }

  const blockRows = workoutId
    ? await db
        .select()
        .from(workoutBlocks)
        .where(eq(workoutBlocks.workoutId, workoutId))
        .orderBy(asc(workoutBlocks.orderIndex))
    : await db.select().from(workoutBlocks).orderBy(asc(workoutBlocks.orderIndex));

  const blockIds = blockRows.map((b) => b.id);

  const blockExerciseRows =
    blockIds.length === 0
      ? []
      : workoutId
        ? await db
            .select()
            .from(workoutBlockExercises)
            .where(inArray(workoutBlockExercises.blockId, blockIds))
            .orderBy(asc(workoutBlockExercises.orderIndex))
        : await db
            .select()
            .from(workoutBlockExercises)
            .orderBy(asc(workoutBlockExercises.orderIndex));

  const exerciseIds = Array.from(new Set(blockExerciseRows.map((be) => be.exerciseId)));
  const exerciseRows =
    exerciseIds.length === 0
      ? []
      : await db.select().from(exercises).where(inArray(exercises.id, exerciseIds));

  const exerciseMap = new Map<string, ExerciseDto>(
    exerciseRows.map((row) => [row.id, mapExerciseRow(row)]),
  );

  const blocksByWorkoutId = new Map<string, (typeof blockRows)[number][]>();
  for (const block of blockRows) {
    const list = blocksByWorkoutId.get(block.workoutId);
    if (list) {
      list.push(block);
    } else {
      blocksByWorkoutId.set(block.workoutId, [block]);
    }
  }

  const itemsByBlockId = new Map<string, (typeof blockExerciseRows)[number][]>();
  for (const item of blockExerciseRows) {
    const list = itemsByBlockId.get(item.blockId);
    if (list) {
      list.push(item);
    } else {
      itemsByBlockId.set(item.blockId, [item]);
    }
  }

  return workoutRows.map((w) => {
    const wBlocks: WorkoutBlockDto[] = (blocksByWorkoutId.get(w.id) ?? []).map((b) => {
      const items = itemsByBlockId.get(b.id) ?? [];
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
}

async function verifyExerciseIdsExist(
  db: BellFlowDb,
  blocks: WorkoutBlockInput[],
): Promise<boolean> {
  const uniqueIds = Array.from(
    new Set(blocks.flatMap((b) => b.exercises.map((e) => e.exerciseId))),
  );
  if (uniqueIds.length === 0) {
    return true;
  }
  const found = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(inArray(exercises.id, uniqueIds));
  return found.length === uniqueIds.length;
}

function insertBlocksTx(
  tx: DbTransaction,
  workoutId: string,
  blocks: WorkoutBlockInput[],
): void {
  for (let blockIdx = 0; blockIdx < blocks.length; blockIdx++) {
    const block = blocks[blockIdx]!;
    const blockId = `wb-${crypto.randomUUID().slice(0, 12)}`;

    tx.insert(workoutBlocks)
      .values({
        id: blockId,
        workoutId,
        orderIndex: blockIdx,
        title: block.title,
        blockType: block.blockType,
        rounds: block.rounds,
        workSec: block.workSec,
        restSec: block.restSec,
        roundRestSec: block.roundRestSec,
        switchSec: block.switchSec,
        unilateralMode: block.unilateralMode,
        totalSec: null,
      })
      .run();

    for (let exIdx = 0; exIdx < block.exercises.length; exIdx++) {
      const ex = block.exercises[exIdx]!;
      const wbeId = `wbe-${crypto.randomUUID().slice(0, 12)}`;

      tx.insert(workoutBlockExercises)
        .values({
          id: wbeId,
          blockId,
          orderIndex: exIdx,
          exerciseId: ex.exerciseId,
          notes: ex.notes,
        })
        .run();
    }
  }
}

export async function registerWorkoutRoutes(
  app: FastifyInstance,
  db: BellFlowDb,
): Promise<void> {
  app.get('/api/workouts', async () => {
    return loadWorkoutsWithBlocks(db);
  });

  app.post('/api/workouts', async (req, reply) => {
    const parsed = createWorkoutInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Ungültige Workout-Eingabe.',
      });
    }

    const input = parsed.data;
    const allExercisesExist = await verifyExerciseIdsExist(db, input.blocks);
    if (!allExercisesExist) {
      return reply.code(400).send({
        error: 'Mindestens eine ausgewählte Übung existiert nicht.',
      });
    }

    const now = Date.now();
    const workoutId = `wk-custom-${crypto.randomUUID().slice(0, 12)}`;

    db.transaction((tx) => {
      tx.insert(workouts)
        .values({
          id: workoutId,
          title: input.title,
          description: input.description,
          isPreset: false,
          isFavorite: input.isFavorite,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      insertBlocksTx(tx, workoutId, input.blocks);
    });

    const [created] = await loadWorkoutsWithBlocks(db, workoutId);
    return reply.code(201).send(created!);
  });

  app.patch('/api/workouts/:id', async (req, reply) => {
    const params = z.object({ id: z.string().min(1).max(64) }).strict().safeParse(req.params);
    const parsed = updateWorkoutInputSchema.safeParse(req.body);
    if (!params.success || !parsed.success) {
      return reply.code(400).send({
        error: parsed.success
          ? 'Ungültige Workout-ID.'
          : (parsed.error.issues[0]?.message ?? 'Ungültige Workout-Änderung.'),
      });
    }

    const [existing] = await db
      .select()
      .from(workouts)
      .where(eq(workouts.id, params.data.id))
      .limit(1);

    if (!existing) {
      return reply.code(404).send({ error: 'Workout nicht gefunden.' });
    }

    const patch = parsed.data;
    const now = Date.now();

    if (existing.isPreset) {
      const hasDisallowedChanges =
        patch.title !== undefined ||
        patch.description !== undefined ||
        patch.blocks !== undefined;
      if (hasDisallowedChanges) {
        return reply.code(403).send({
          error:
            'Standard-Workouts können nicht direkt überschrieben werden — bitte duplizieren.',
        });
      }

      await db
        .update(workouts)
        .set({
          isFavorite: patch.isFavorite ?? existing.isFavorite,
          updatedAt: now,
        })
        .where(eq(workouts.id, existing.id));

      const [updated] = await loadWorkoutsWithBlocks(db, existing.id);
      return updated!;
    }

    if (patch.blocks !== undefined) {
      const allExercisesExist = await verifyExerciseIdsExist(db, patch.blocks);
      if (!allExercisesExist) {
        return reply.code(400).send({
          error: 'Mindestens eine ausgewählte Übung existiert nicht.',
        });
      }
    }

    db.transaction((tx) => {
      tx.update(workouts)
        .set({
          title: patch.title ?? existing.title,
          description: patch.description ?? existing.description,
          isFavorite: patch.isFavorite ?? existing.isFavorite,
          updatedAt: now,
        })
        .where(eq(workouts.id, existing.id))
        .run();

      if (patch.blocks !== undefined) {
        tx.delete(workoutBlocks).where(eq(workoutBlocks.workoutId, existing.id)).run();
        insertBlocksTx(tx, existing.id, patch.blocks);
      }
    });

    const [updated] = await loadWorkoutsWithBlocks(db, existing.id);
    return updated!;
  });

  app.delete('/api/workouts/:id', async (req, reply) => {
    const params = z.object({ id: z.string().min(1).max(64) }).strict().safeParse(req.params);
    if (!params.success) {
      return reply.code(400).send({ error: 'Ungültige Workout-ID.' });
    }

    const [existing] = await db
      .select()
      .from(workouts)
      .where(eq(workouts.id, params.data.id))
      .limit(1);

    if (!existing) {
      return reply.code(404).send({ error: 'Workout nicht gefunden.' });
    }

    if (existing.isPreset) {
      return reply.code(403).send({ error: 'Standard-Workouts können nicht gelöscht werden.' });
    }

    await db.delete(workouts).where(eq(workouts.id, existing.id));
    return { deleted: true, id: existing.id };
  });

  app.post('/api/workouts/:id/duplicate', async (req, reply) => {
    const params = z.object({ id: z.string().min(1).max(64) }).strict().safeParse(req.params);
    if (!params.success) {
      return reply.code(400).send({ error: 'Ungültige Workout-ID.' });
    }

    const [source] = await db
      .select()
      .from(workouts)
      .where(eq(workouts.id, params.data.id))
      .limit(1);

    if (!source) {
      return reply.code(404).send({ error: 'Workout nicht gefunden.' });
    }

    const sourceBlocks = await db
      .select()
      .from(workoutBlocks)
      .where(eq(workoutBlocks.workoutId, source.id))
      .orderBy(asc(workoutBlocks.orderIndex));

    const sourceBlockIds = sourceBlocks.map((b) => b.id);
    const sourceBlockExercises =
      sourceBlockIds.length === 0
        ? []
        : await db
            .select()
            .from(workoutBlockExercises)
            .where(inArray(workoutBlockExercises.blockId, sourceBlockIds))
            .orderBy(asc(workoutBlockExercises.orderIndex));

    const exercisesByBlockId = new Map<string, (typeof sourceBlockExercises)[number][]>();
    for (const item of sourceBlockExercises) {
      const list = exercisesByBlockId.get(item.blockId);
      if (list) {
        list.push(item);
      } else {
        exercisesByBlockId.set(item.blockId, [item]);
      }
    }

    const now = Date.now();
    const newWorkoutId = `wk-custom-${crypto.randomUUID().slice(0, 12)}`;
    const duplicatedTitle = `${source.title} (Kopie)`.slice(0, 90);

    db.transaction((tx) => {
      tx.insert(workouts)
        .values({
          id: newWorkoutId,
          title: duplicatedTitle,
          description: source.description,
          isPreset: false,
          isFavorite: false,
          createdAt: now,
          updatedAt: now,
        })
        .run();

      for (let blockIdx = 0; blockIdx < sourceBlocks.length; blockIdx++) {
        const srcBlock = sourceBlocks[blockIdx]!;
        const newBlockId = `wb-${crypto.randomUUID().slice(0, 12)}`;

        tx.insert(workoutBlocks)
          .values({
            id: newBlockId,
            workoutId: newWorkoutId,
            orderIndex: blockIdx,
            title: srcBlock.title,
            blockType: srcBlock.blockType,
            rounds: srcBlock.rounds,
            workSec: srcBlock.workSec,
            restSec: srcBlock.restSec,
            roundRestSec: srcBlock.roundRestSec,
            switchSec: srcBlock.switchSec,
            unilateralMode: srcBlock.unilateralMode,
            totalSec: srcBlock.totalSec,
          })
          .run();

        const srcItems = exercisesByBlockId.get(srcBlock.id) ?? [];
        for (let exIdx = 0; exIdx < srcItems.length; exIdx++) {
          const srcItem = srcItems[exIdx]!;
          tx.insert(workoutBlockExercises)
            .values({
              id: `wbe-${crypto.randomUUID().slice(0, 12)}`,
              blockId: newBlockId,
              orderIndex: exIdx,
              exerciseId: srcItem.exerciseId,
              notes: srcItem.notes,
            })
            .run();
        }
      }
    });

    const [created] = await loadWorkoutsWithBlocks(db, newWorkoutId);
    return reply.code(201).send(created!);
  });
}
