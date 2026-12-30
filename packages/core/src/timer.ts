import type { BlockType, ExerciseCategory, UnilateralMode } from './schemas.js';

export type TimerPhaseKind = 'prep' | 'work' | 'stretch' | 'rest' | 'switch' | 'round_rest';

export type TimerSide = 'left' | 'right' | null;

export interface TimelineExercise {
  id: string;
  nameDe: string;
  shortCue: string;
  category: ExerciseCategory;
  isUnilateral: boolean;
  primaryMuscles: string[];
}

export interface TimelineBlockInput {
  id: string;
  title: string;
  blockType: BlockType;
  rounds: number;
  workSec: number;
  restSec: number;
  roundRestSec: number;
  switchSec: number;
  unilateralMode: UnilateralMode;
  exercises: TimelineExercise[];
}

export interface TimelineSegment {
  index: number;
  kind: TimerPhaseKind;
  label: string;
  startMs: number;
  endMs: number;
  durationMs: number;
  blockIndex: number;
  blockTitle: string;
  blockType: BlockType;
  round: number;
  totalRounds: number;
  side: TimerSide;
  exercise: TimelineExercise | null;
  nextExercise: TimelineExercise | null;
  nextLabel: string | null;
}

export interface WorkoutTimeline {
  segments: TimelineSegment[];
  totalDurationMs: number;
}

export interface TimerSnapshot {
  status: 'idle' | 'running' | 'paused' | 'finished';
  elapsedMs: number;
  totalDurationMs: number;
  totalRemainingMs: number;
  overallProgress: number;
  segmentIndex: number;
  segment: TimelineSegment | null;
  segmentElapsedMs: number;
  segmentRemainingMs: number;
  segmentRemainingSec: number;
  segmentProgress: number;
}

export interface CreateTimelineOptions {
  prepSec?: number;
  blockTransitionSec?: number;
}

function workKindForBlock(blockType: BlockType, exercise: TimelineExercise | null): TimerPhaseKind {
  if (blockType === 'hold') return 'stretch';
  if (exercise && (exercise.category === 'stretching' || exercise.category === 'yoga')) {
    return 'stretch';
  }
  return 'work';
}

function labelForKind(kind: TimerPhaseKind, side: TimerSide): string {
  switch (kind) {
    case 'prep':
      return 'Bereit machen';
    case 'work':
      if (side === 'left') return 'Arbeit · Links';
      if (side === 'right') return 'Arbeit · Rechts';
      return 'Arbeit';
    case 'stretch':
      if (side === 'left') return 'Halten · Links';
      if (side === 'right') return 'Halten · Rechts';
      return 'Halten & Atmen';
    case 'switch':
      return 'Seitenwechsel';
    case 'rest':
      return 'Pause';
    case 'round_rest':
      return 'Rundenpause';
  }
}

export function createWorkoutTimeline(
  blocks: TimelineBlockInput[],
  options: CreateTimelineOptions = {},
): WorkoutTimeline {
  const prepSec = options.prepSec ?? 5;
  const blockTransitionSec = options.blockTransitionSec ?? 15;
  const rawSegments: Omit<TimelineSegment, 'index' | 'nextExercise' | 'nextLabel'>[] = [];

  let cursorMs = 0;

  const pushSegment = (
    kind: TimerPhaseKind,
    durationSec: number,
    meta: {
      blockIndex: number;
      blockTitle: string;
      blockType: BlockType;
      round: number;
      totalRounds: number;
      side: TimerSide;
      exercise: TimelineExercise | null;
    },
  ) => {
    if (durationSec <= 0) return;
    const durationMs = Math.round(durationSec * 1000);
    rawSegments.push({
      kind,
      label: labelForKind(kind, meta.side),
      startMs: cursorMs,
      endMs: cursorMs + durationMs,
      durationMs,
      ...meta,
    });
    cursorMs += durationMs;
  };

  const firstBlock = blocks[0];
  const firstExercise = firstBlock?.exercises[0] ?? null;
  if (firstBlock && prepSec > 0) {
    pushSegment('prep', prepSec, {
      blockIndex: 0,
      blockTitle: firstBlock.title,
      blockType: firstBlock.blockType,
      round: 1,
      totalRounds: firstBlock.rounds,
      side: null,
      exercise: firstExercise,
    });
  }

  for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
    const block = blocks[bIdx]!;
    if (bIdx > 0 && blockTransitionSec > 0) {
      pushSegment('round_rest', blockTransitionSec, {
        blockIndex: bIdx,
        blockTitle: block.title,
        blockType: block.blockType,
        round: 1,
        totalRounds: block.rounds,
        side: null,
        exercise: block.exercises[0] ?? null,
      });
    }

    const exercises: (TimelineExercise | null)[] =
      block.exercises.length > 0 ? block.exercises : [null];

    for (let round = 1; round <= block.rounds; round++) {
      for (let eIdx = 0; eIdx < exercises.length; eIdx++) {
        const exercise = exercises[eIdx] ?? null;
        const isLastExerciseInRound = eIdx === exercises.length - 1;
        const isLastRound = round === block.rounds;
        const activeKind = workKindForBlock(block.blockType, exercise);

        if (block.blockType === 'emom') {
          const emomDuration = block.workSec > 0 ? block.workSec : 60;
          const side: TimerSide =
            exercise?.isUnilateral && block.unilateralMode === 'alternate_rounds'
              ? round % 2 === 1
                ? 'left'
                : 'right'
              : null;
          pushSegment(activeKind, emomDuration, {
            blockIndex: bIdx,
            blockTitle: block.title,
            blockType: block.blockType,
            round,
            totalRounds: block.rounds,
            side,
            exercise,
          });
          continue;
        }

        const isSequentialUnilateral =
          Boolean(exercise?.isUnilateral) && block.unilateralMode === 'sequential_sides';

        if (isSequentialUnilateral) {
          pushSegment(activeKind, block.workSec, {
            blockIndex: bIdx,
            blockTitle: block.title,
            blockType: block.blockType,
            round,
            totalRounds: block.rounds,
            side: 'left',
            exercise,
          });
          if (block.switchSec > 0) {
            pushSegment('switch', block.switchSec, {
              blockIndex: bIdx,
              blockTitle: block.title,
              blockType: block.blockType,
              round,
              totalRounds: block.rounds,
              side: 'right',
              exercise,
            });
          }
          pushSegment(activeKind, block.workSec, {
            blockIndex: bIdx,
            blockTitle: block.title,
            blockType: block.blockType,
            round,
            totalRounds: block.rounds,
            side: 'right',
            exercise,
          });
        } else {
          const side: TimerSide =
            exercise?.isUnilateral && block.unilateralMode === 'alternate_rounds'
              ? round % 2 === 1
                ? 'left'
                : 'right'
              : null;
          pushSegment(activeKind, block.workSec, {
            blockIndex: bIdx,
            blockTitle: block.title,
            blockType: block.blockType,
            round,
            totalRounds: block.rounds,
            side,
            exercise,
          });
        }

        if (!isLastExerciseInRound && block.restSec > 0) {
          pushSegment('rest', block.restSec, {
            blockIndex: bIdx,
            blockTitle: block.title,
            blockType: block.blockType,
            round,
            totalRounds: block.rounds,
            side: null,
            exercise: exercises[eIdx + 1] ?? null,
          });
        } else if (isLastExerciseInRound && !isLastRound) {
          const restBetweenRounds = block.roundRestSec > 0 ? block.roundRestSec : block.restSec;
          if (restBetweenRounds > 0) {
            pushSegment(block.roundRestSec > 0 ? 'round_rest' : 'rest', restBetweenRounds, {
              blockIndex: bIdx,
              blockTitle: block.title,
              blockType: block.blockType,
              round,
              totalRounds: block.rounds,
              side: null,
              exercise: exercises[0] ?? null,
            });
          }
        }
      }
    }
  }

  const segments: TimelineSegment[] = rawSegments.map((seg, idx) => {
    let nextActive: Omit<TimelineSegment, 'index' | 'nextExercise' | 'nextLabel'> | null = null;
    for (let j = idx + 1; j < rawSegments.length; j++) {
      const candidate = rawSegments[j]!;
      if (candidate.kind === 'work' || candidate.kind === 'stretch') {
        nextActive = candidate;
        break;
      }
    }

    const nextExercise = nextActive?.exercise ?? null;
    const nextLabel = nextActive
      ? nextExercise
        ? nextActive.side === 'right'
          ? `${nextExercise.nameDe} (Rechts)`
          : nextActive.side === 'left'
            ? `${nextExercise.nameDe} (Links)`
            : nextExercise.nameDe
        : `${nextActive.blockTitle} · Runde ${nextActive.round}/${nextActive.totalRounds}`
      : 'Geschafft';

    return {
      ...seg,
      index: idx,
      nextExercise,
      nextLabel,
    };
  });

  return {
    segments,
    totalDurationMs: cursorMs,
  };
}

export function computeTimerSnapshot(
  timeline: WorkoutTimeline,
  elapsedMsRaw: number,
  status: 'idle' | 'running' | 'paused',
): TimerSnapshot {
  const totalDurationMs = timeline.totalDurationMs;

  if (totalDurationMs <= 0 || timeline.segments.length === 0) {
    return {
      status: 'finished',
      elapsedMs: 0,
      totalDurationMs: 0,
      totalRemainingMs: 0,
      overallProgress: 1,
      segmentIndex: -1,
      segment: null,
      segmentElapsedMs: 0,
      segmentRemainingMs: 0,
      segmentRemainingSec: 0,
      segmentProgress: 1,
    };
  }

  const clamped = Math.max(0, Math.min(elapsedMsRaw, totalDurationMs));

  if (clamped >= totalDurationMs) {
    const lastSeg = timeline.segments[timeline.segments.length - 1]!;
    return {
      status: 'finished',
      elapsedMs: totalDurationMs,
      totalDurationMs,
      totalRemainingMs: 0,
      overallProgress: 1,
      segmentIndex: lastSeg.index,
      segment: lastSeg,
      segmentElapsedMs: lastSeg.durationMs,
      segmentRemainingMs: 0,
      segmentRemainingSec: 0,
      segmentProgress: 1,
    };
  }

  let current = timeline.segments[0]!;
  for (let i = 0; i < timeline.segments.length; i++) {
    const seg = timeline.segments[i]!;
    if (clamped >= seg.startMs && clamped < seg.endMs) {
      current = seg;
      break;
    }
  }

  const segmentElapsedMs = clamped - current.startMs;
  const segmentRemainingMs = Math.max(0, current.endMs - clamped);
  const segmentRemainingSec = Math.ceil(segmentRemainingMs / 1000);
  const segmentProgress = current.durationMs > 0 ? segmentElapsedMs / current.durationMs : 1;

  return {
    status,
    elapsedMs: clamped,
    totalDurationMs,
    totalRemainingMs: Math.max(0, totalDurationMs - clamped),
    overallProgress: clamped / totalDurationMs,
    segmentIndex: current.index,
    segment: current,
    segmentElapsedMs,
    segmentRemainingMs,
    segmentRemainingSec,
    segmentProgress,
  };
}

export function formatClockMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
