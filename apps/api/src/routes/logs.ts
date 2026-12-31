import crypto from 'node:crypto';
import {
  createWorkoutLogInputSchema,
  updateWorkoutLogInputSchema,
  workoutLogSummarySchema,
  type LoggedWeightEntry,
  type WorkoutLogDto,
  type WorkoutLogParticipantDto,
  type WorkoutLogSummary,
} from '@bellflow/core';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { BellFlowDb } from '../db/index.js';
import {
  profiles,
  workoutLogParticipants,
  workoutLogs,
  workouts,
} from '../db/schema.js';

const DEFAULT_SUMMARY: WorkoutLogSummary = {
  exerciseIds: [],
  primaryMuscles: [],
  blockCount: 1,
  totalRounds: 1,
};

function parseSummary(raw: string): WorkoutLogSummary {
  try {
    const parsed = workoutLogSummarySchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : { ...DEFAULT_SUMMARY };
  } catch {
    return { ...DEFAULT_SUMMARY };
  }
}

function parseWeights(raw: string): Record<string, LoggedWeightEntry> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, LoggedWeightEntry>;
    }
    return {};
  } catch {
    return {};
  }
}

async function hydrateLogRows(
  db: BellFlowDb,
  logRows: (typeof workoutLogs.$inferSelect)[],
): Promise<WorkoutLogDto[]> {
  if (logRows.length === 0) {
    return [];
  }

  const logIds = logRows.map((l) => l.id);
  const participantRows = await db
    .select({
      logId: workoutLogParticipants.logId,
      profileId: workoutLogParticipants.profileId,
      displayName: profiles.displayName,
      weightsJson: workoutLogParticipants.weightsJson,
      perceivedEffort: workoutLogParticipants.perceivedEffort,
    })
    .from(workoutLogParticipants)
    .innerJoin(profiles, eq(workoutLogParticipants.profileId, profiles.id))
    .where(inArray(workoutLogParticipants.logId, logIds))
    .orderBy(asc(profiles.createdAt));

  const participantsByLogId = new Map<string, WorkoutLogParticipantDto[]>();
  for (const row of participantRows) {
    const dto: WorkoutLogParticipantDto = {
      profileId: row.profileId,
      displayName: row.displayName,
      weights: parseWeights(row.weightsJson),
      perceivedEffort: row.perceivedEffort ?? null,
    };
    const list = participantsByLogId.get(row.logId);
    if (list) {
      list.push(dto);
    } else {
      participantsByLogId.set(row.logId, [dto]);
    }
  }

  return logRows.map((log) => ({
    id: log.id,
    workoutId: log.workoutId ?? null,
    title: log.title,
    mode: log.mode as WorkoutLogDto['mode'],
    startedAt: log.startedAt,
    finishedAt: log.finishedAt,
    durationSec: log.durationSec,
    summary: parseSummary(log.summaryJson),
    notes: log.notes,
    participants: participantsByLogId.get(log.id) ?? [],
  }));
}

export async function loadRecentLogs(
  db: BellFlowDb,
  limit = 30,
): Promise<WorkoutLogDto[]> {
  const safeLimit = Math.min(200, Math.max(1, Math.trunc(limit)));
  const logRows = await db
    .select()
    .from(workoutLogs)
    .orderBy(desc(workoutLogs.finishedAt))
    .limit(safeLimit);

  return hydrateLogRows(db, logRows);
}

async function loadLogById(db: BellFlowDb, id: string): Promise<WorkoutLogDto | null> {
  const logRows = await db
    .select()
    .from(workoutLogs)
    .where(eq(workoutLogs.id, id))
    .limit(1);
  if (logRows.length === 0) {
    return null;
  }
  const [mapped] = await hydrateLogRows(db, logRows);
  return mapped ?? null;
}

export async function registerLogRoutes(
  app: FastifyInstance,
  db: BellFlowDb,
): Promise<void> {
  app.get('/api/logs', async (req) => {
    const query = req.query as { limit?: string } | undefined;
    let limit = 50;
    if (query?.limit !== undefined) {
      const parsedLimit = Number.parseInt(String(query.limit), 10);
      if (Number.isFinite(parsedLimit)) {
        limit = Math.min(200, Math.max(1, parsedLimit));
      }
    }
    return loadRecentLogs(db, limit);
  });

  app.post('/api/logs', async (req, reply) => {
    const parsed = createWorkoutLogInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Ungültige Protokolleingabe.',
      });
    }

    const input = parsed.data;

    // Idempotent offline-outbox sync: return existing log without duplicating
    if (input.id) {
      const existing = await loadLogById(db, input.id);
      if (existing) {
        return reply.code(200).send(existing);
      }
    }

    // Validate all participant profileIds exist
    const uniqueProfileIds = Array.from(new Set(input.participants.map((p) => p.profileId)));
    const foundProfiles = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(inArray(profiles.id, uniqueProfileIds));

    if (foundProfiles.length !== uniqueProfileIds.length) {
      return reply.code(400).send({
        error: 'Mindestens ein Teilnehmer-Profil existiert nicht.',
      });
    }

    // Resolve workoutId gracefully in case workout was deleted while offline
    let resolvedWorkoutId: string | null = null;
    if (input.workoutId) {
      const [wk] = await db
        .select({ id: workouts.id })
        .from(workouts)
        .where(eq(workouts.id, input.workoutId))
        .limit(1);
      if (wk) {
        resolvedWorkoutId = wk.id;
      }
    }

    const logId = input.id ?? `log-${crypto.randomUUID().slice(0, 12)}`;

    // Deduplicate participants by profileId (keeping last entry if repeated)
    const dedupedParticipants = new Map<
      string,
      (typeof input.participants)[number]
    >();
    for (const p of input.participants) {
      dedupedParticipants.set(p.profileId, p);
    }

    db.transaction((tx) => {
      tx.insert(workoutLogs)
        .values({
          id: logId,
          workoutId: resolvedWorkoutId,
          title: input.title,
          mode: input.mode,
          startedAt: input.startedAt,
          finishedAt: input.finishedAt,
          durationSec: input.durationSec,
          summaryJson: JSON.stringify(input.summary),
          notes: input.notes,
        })
        .run();

      for (const participant of dedupedParticipants.values()) {
        tx.insert(workoutLogParticipants)
          .values({
            logId,
            profileId: participant.profileId,
            weightsJson: JSON.stringify(participant.weights),
            perceivedEffort: participant.perceivedEffort ?? null,
          })
          .run();
      }
    });

    const created = await loadLogById(db, logId);
    return reply.code(201).send(created!);
  });

  app.patch('/api/logs/:id', async (req, reply) => {
    const params = z.object({ id: z.string().min(1).max(64) }).strict().safeParse(req.params);
    const parsed = updateWorkoutLogInputSchema.safeParse(req.body);
    if (!params.success || !parsed.success) {
      return reply.code(400).send({
        error: parsed.success
          ? 'Ungültige Protokoll-ID.'
          : (parsed.error.issues[0]?.message ?? 'Ungültige Protokolländerung.'),
      });
    }

    const [existing] = await db
      .select()
      .from(workoutLogs)
      .where(eq(workoutLogs.id, params.data.id))
      .limit(1);

    if (!existing) {
      return reply.code(404).send({ error: 'Trainingsprotokoll nicht gefunden.' });
    }

    const patch = parsed.data;

    if (patch.participants !== undefined) {
      const uniqueProfileIds = Array.from(new Set(patch.participants.map((p) => p.profileId)));
      const foundProfiles = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(inArray(profiles.id, uniqueProfileIds));

      if (foundProfiles.length !== uniqueProfileIds.length) {
        return reply.code(400).send({
          error: 'Mindestens ein Teilnehmer-Profil existiert nicht.',
        });
      }
    }

    const rawBody = req.body as Record<string, unknown> | undefined;
    const rawParticipants = Array.isArray(rawBody?.participants)
      ? (rawBody.participants as Array<Record<string, unknown>>)
      : [];

    db.transaction((tx) => {
      if (patch.notes !== undefined) {
        tx.update(workoutLogs)
          .set({ notes: patch.notes })
          .where(eq(workoutLogs.id, existing.id))
          .run();
      }

      if (patch.participants !== undefined) {
        for (let i = 0; i < patch.participants.length; i++) {
          const p = patch.participants[i]!;
          const rawEntry = rawParticipants[i];
          const hasExplicitWeights =
            rawEntry !== undefined &&
            typeof rawEntry === 'object' &&
            rawEntry !== null &&
            Object.prototype.hasOwnProperty.call(rawEntry, 'weights');

          const existingParticipant = tx
            .select()
            .from(workoutLogParticipants)
            .where(
              and(
                eq(workoutLogParticipants.logId, existing.id),
                eq(workoutLogParticipants.profileId, p.profileId),
              ),
            )
            .get();

          if (existingParticipant) {
            tx.update(workoutLogParticipants)
              .set({
                weightsJson: hasExplicitWeights
                  ? JSON.stringify(p.weights)
                  : existingParticipant.weightsJson,
                perceivedEffort:
                  p.perceivedEffort !== undefined
                    ? p.perceivedEffort
                    : existingParticipant.perceivedEffort,
              })
              .where(
                and(
                  eq(workoutLogParticipants.logId, existing.id),
                  eq(workoutLogParticipants.profileId, p.profileId),
                ),
              )
              .run();
          } else {
            tx.insert(workoutLogParticipants)
              .values({
                logId: existing.id,
                profileId: p.profileId,
                weightsJson: JSON.stringify(p.weights),
                perceivedEffort: p.perceivedEffort ?? null,
              })
              .run();
          }
        }
      }
    });

    const updated = await loadLogById(db, existing.id);
    return updated!;
  });

  app.delete('/api/logs/:id', async (req, reply) => {
    const params = z.object({ id: z.string().min(1).max(64) }).strict().safeParse(req.params);
    if (!params.success) {
      return reply.code(400).send({ error: 'Ungültige Protokoll-ID.' });
    }

    const [existing] = await db
      .select({ id: workoutLogs.id })
      .from(workoutLogs)
      .where(eq(workoutLogs.id, params.data.id))
      .limit(1);

    if (!existing) {
      return reply.code(404).send({ error: 'Trainingsprotokoll nicht gefunden.' });
    }

    await db.delete(workoutLogs).where(eq(workoutLogs.id, existing.id));
    return { deleted: true, id: existing.id };
  });
}
