import type { BlockType, ExerciseCategory, UnilateralMode } from './schemas.js';

export type TimerPhaseKind = 'prep' | 'work' | 'stretch' | 'rest' | 'switch' | 'round_rest';

export type TimerSide = 'left' | 'right' | null;

export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished';

export interface TimelineExercise {
  id: string;
  nameDe: string;
  shortCue: string;
  category: ExerciseCategory;
  isUnilateral: boolean;
  primaryMuscles: string[];
  targetReps?: string | null;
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
  totalBlocks: number;
  blockTitle: string;
  blockType: BlockType;
  round: number;
  totalRounds: number;
  exerciseIndexInRound: number;
  exercisesPerRound: number;
  side: TimerSide;
  exercise: TimelineExercise | null;
  targetReps: string | null;
  nextExercise: TimelineExercise | null;
  nextLabel: string | null;
  activePartnerIndex: 0 | 1 | null;
  activePartnerName: string | null;
}

export interface WorkoutTimeline {
  segments: TimelineSegment[];
  totalDurationMs: number;
}

export interface TimerSnapshot {
  status: TimerStatus;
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

export interface TimerClockState {
  status: TimerStatus;
  accumulatedMs: number;
  startedAtMs: number | null;
}

export interface TimerTransitionEvents {
  phaseChanged: boolean;
  finishedNow: boolean;
  countdownTick: 3 | 2 | 1 | null;
}

export interface PartnerYgigParticipant {
  id: string;
  name: string;
}

export interface PartnerYgigConfig {
  enabled: boolean;
  partners: PartnerYgigParticipant[];
  handoffSec?: number;
}

export interface CreateTimelineOptions {
  prepSec?: number;
  blockTransitionSec?: number;
  partnerYgig?: PartnerYgigConfig;
}

function workKindForBlock(blockType: BlockType, exercise: TimelineExercise | null): TimerPhaseKind {
  if (blockType === 'hold') return 'stretch';
  if (exercise && (exercise.category === 'stretching' || exercise.category === 'yoga')) {
    return 'stretch';
  }
  return 'work';
}

function labelForKind(
  kind: TimerPhaseKind,
  side: TimerSide,
  blockType: BlockType,
  isBlockTransition = false,
): string {
  switch (kind) {
    case 'prep':
      return 'Bereit machen';
    case 'work':
      if (blockType === 'emom') {
        if (side === 'left') return 'EMOM · Links';
        if (side === 'right') return 'EMOM · Rechts';
        return 'EMOM';
      }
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
      return isBlockTransition ? 'Block-Wechsel' : 'Rundenpause';
  }
}

export function createWorkoutTimeline(
  blocks: TimelineBlockInput[],
  options: CreateTimelineOptions = {},
): WorkoutTimeline {
  const prepSec = Math.max(0, options.prepSec ?? 5);
  const blockTransitionSec = Math.max(0, options.blockTransitionSec ?? 15);
  const ygigEnabled = Boolean(
    options.partnerYgig?.enabled && options.partnerYgig.partners.length >= 2,
  );
  const ygigPartner0 = ygigEnabled ? options.partnerYgig!.partners[0]! : null;
  const ygigPartner1 = ygigEnabled ? options.partnerYgig!.partners[1]! : null;
  const validBlocks = blocks.filter((b) => {
    const effectiveWork = b.blockType === 'emom' ? (b.workSec > 0 ? b.workSec : 60) : b.workSec;
    return b.rounds > 0 && effectiveWork > 0;
  });

  if (validBlocks.length === 0) {
    return { segments: [], totalDurationMs: 0 };
  }

  const totalBlocks = validBlocks.length;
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
      exerciseIndexInRound: number;
      exercisesPerRound: number;
      side: TimerSide;
      exercise: TimelineExercise | null;
      isBlockTransition?: boolean;
      labelOverride?: string;
      activePartnerIndex?: 0 | 1 | null;
      activePartnerName?: string | null;
    },
  ) => {
    if (durationSec <= 0) return;
    const durationMs = Math.round(durationSec * 1000);
    if (durationMs <= 0) return;

    rawSegments.push({
      kind,
      label:
        meta.labelOverride ??
        labelForKind(kind, meta.side, meta.blockType, Boolean(meta.isBlockTransition)),
      startMs: cursorMs,
      endMs: cursorMs + durationMs,
      durationMs,
      blockIndex: meta.blockIndex,
      totalBlocks,
      blockTitle: meta.blockTitle,
      blockType: meta.blockType,
      round: meta.round,
      totalRounds: meta.totalRounds,
      exerciseIndexInRound: meta.exerciseIndexInRound,
      exercisesPerRound: meta.exercisesPerRound,
      side: meta.side,
      exercise: meta.exercise,
      targetReps: meta.exercise?.targetReps ?? null,
      activePartnerIndex: meta.activePartnerIndex ?? null,
      activePartnerName: meta.activePartnerName ?? null,
    });
    cursorMs += durationMs;
  };

  const firstBlock = validBlocks[0]!;
  const firstExercise = firstBlock.exercises[0] ?? null;
  if (prepSec > 0) {
    pushSegment('prep', prepSec, {
      blockIndex: 0,
      blockTitle: firstBlock.title,
      blockType: firstBlock.blockType,
      round: 1,
      totalRounds: firstBlock.rounds,
      exerciseIndexInRound: 0,
      exercisesPerRound: Math.max(1, firstBlock.exercises.length),
      side: null,
      exercise: firstExercise,
    });
  }

  for (let bIdx = 0; bIdx < validBlocks.length; bIdx++) {
    const block = validBlocks[bIdx]!;
    const exercises: (TimelineExercise | null)[] =
      block.exercises.length > 0 ? block.exercises : [null];
    const exercisesPerRound = exercises.length;
    const allStretchOrYoga =
      block.exercises.length > 0 &&
      block.exercises.every((ex) => ex.category === 'stretching' || ex.category === 'yoga');
    const isBlockYgig =
      ygigEnabled &&
      ygigPartner0 !== null &&
      ygigPartner1 !== null &&
      block.blockType !== 'hold' &&
      !allStretchOrYoga;

    if (bIdx > 0 && blockTransitionSec > 0) {
      pushSegment('round_rest', blockTransitionSec, {
        blockIndex: bIdx,
        blockTitle: block.title,
        blockType: block.blockType,
        round: 1,
        totalRounds: block.rounds,
        exerciseIndexInRound: 0,
        exercisesPerRound,
        side: null,
        exercise: exercises[0] ?? null,
        isBlockTransition: true,
      });
    }

    for (let round = 1; round <= block.rounds; round++) {
      for (let eIdx = 0; eIdx < exercises.length; eIdx++) {
        const exercise = exercises[eIdx] ?? null;
        const isLastExerciseInRound = eIdx === exercises.length - 1;
        const isLastRound = round === block.rounds;
        const activeKind = workKindForBlock(block.blockType, exercise);
        const isSequentialUnilateral =
          Boolean(exercise?.isUnilateral) && block.unilateralMode === 'sequential_sides';
        const alternateSide: TimerSide =
          exercise?.isUnilateral && block.unilateralMode === 'alternate_rounds'
            ? round % 2 === 1
              ? 'left'
              : 'right'
            : null;

        const partnerTurns: Array<{ index: 0 | 1 | null; name: string | null }> = isBlockYgig
          ? [
              { index: 0, name: ygigPartner0!.name },
              { index: 1, name: ygigPartner1!.name },
            ]
          : [{ index: null, name: null }];

        if (block.blockType === 'emom') {
          const emomDuration = block.workSec > 0 ? block.workSec : 60;
          for (const turn of partnerTurns) {
            if (isSequentialUnilateral) {
              const safeSwitch =
                block.switchSec > 0 && emomDuration >= block.switchSec + 4 ? block.switchSec : 0;
              const workBudget = emomDuration - safeSwitch;
              const leftSec = Math.floor(workBudget / 2);
              const rightSec = workBudget - leftSec;

              pushSegment(activeKind, leftSec, {
                blockIndex: bIdx,
                blockTitle: block.title,
                blockType: block.blockType,
                round,
                totalRounds: block.rounds,
                exerciseIndexInRound: eIdx,
                exercisesPerRound,
                side: 'left',
                exercise,
                activePartnerIndex: turn.index,
                activePartnerName: turn.name,
              });
              if (safeSwitch > 0) {
                pushSegment('switch', safeSwitch, {
                  blockIndex: bIdx,
                  blockTitle: block.title,
                  blockType: block.blockType,
                  round,
                  totalRounds: block.rounds,
                  exerciseIndexInRound: eIdx,
                  exercisesPerRound,
                  side: 'right',
                  exercise,
                  activePartnerIndex: turn.index,
                  activePartnerName: turn.name,
                });
              }
              pushSegment(activeKind, rightSec, {
                blockIndex: bIdx,
                blockTitle: block.title,
                blockType: block.blockType,
                round,
                totalRounds: block.rounds,
                exerciseIndexInRound: eIdx,
                exercisesPerRound,
                side: 'right',
                exercise,
                activePartnerIndex: turn.index,
                activePartnerName: turn.name,
              });
            } else {
              pushSegment(activeKind, emomDuration, {
                blockIndex: bIdx,
                blockTitle: block.title,
                blockType: block.blockType,
                round,
                totalRounds: block.rounds,
                exerciseIndexInRound: eIdx,
                exercisesPerRound,
                side: alternateSide,
                exercise,
                activePartnerIndex: turn.index,
                activePartnerName: turn.name,
              });
            }
          }

          if (isLastExerciseInRound && !isLastRound && block.roundRestSec > 0) {
            pushSegment('round_rest', block.roundRestSec, {
              blockIndex: bIdx,
              blockTitle: block.title,
              blockType: block.blockType,
              round,
              totalRounds: block.rounds,
              exerciseIndexInRound: 0,
              exercisesPerRound,
              side: null,
              exercise: exercises[0] ?? null,
            });
          }
          continue;
        }

        const handoffSec = Math.max(
          0,
          options.partnerYgig?.handoffSec ?? (block.restSec > 0 ? block.restSec : 10),
        );

        for (let turnIdx = 0; turnIdx < partnerTurns.length; turnIdx++) {
          const turn = partnerTurns[turnIdx]!;
          if (turnIdx > 0 && isBlockYgig && handoffSec > 0) {
            pushSegment('rest', handoffSec, {
              blockIndex: bIdx,
              blockTitle: block.title,
              blockType: block.blockType,
              round,
              totalRounds: block.rounds,
              exerciseIndexInRound: eIdx,
              exercisesPerRound,
              side: null,
              exercise,
              labelOverride: 'Partner-Wechsel',
              activePartnerIndex: turn.index,
              activePartnerName: turn.name,
            });
          }

          if (isSequentialUnilateral) {
            pushSegment(activeKind, block.workSec, {
              blockIndex: bIdx,
              blockTitle: block.title,
              blockType: block.blockType,
              round,
              totalRounds: block.rounds,
              exerciseIndexInRound: eIdx,
              exercisesPerRound,
              side: 'left',
              exercise,
              activePartnerIndex: turn.index,
              activePartnerName: turn.name,
            });
            if (block.switchSec > 0) {
              pushSegment('switch', block.switchSec, {
                blockIndex: bIdx,
                blockTitle: block.title,
                blockType: block.blockType,
                round,
                totalRounds: block.rounds,
                exerciseIndexInRound: eIdx,
                exercisesPerRound,
                side: 'right',
                exercise,
                activePartnerIndex: turn.index,
                activePartnerName: turn.name,
              });
            }
            pushSegment(activeKind, block.workSec, {
              blockIndex: bIdx,
              blockTitle: block.title,
              blockType: block.blockType,
              round,
              totalRounds: block.rounds,
              exerciseIndexInRound: eIdx,
              exercisesPerRound,
              side: 'right',
              exercise,
              activePartnerIndex: turn.index,
              activePartnerName: turn.name,
            });
          } else {
            pushSegment(activeKind, block.workSec, {
              blockIndex: bIdx,
              blockTitle: block.title,
              blockType: block.blockType,
              round,
              totalRounds: block.rounds,
              exerciseIndexInRound: eIdx,
              exercisesPerRound,
              side: alternateSide,
              exercise,
              activePartnerIndex: turn.index,
              activePartnerName: turn.name,
            });
          }
        }

        if (!isLastExerciseInRound && block.restSec > 0) {
          pushSegment('rest', block.restSec, {
            blockIndex: bIdx,
            blockTitle: block.title,
            blockType: block.blockType,
            round,
            totalRounds: block.rounds,
            exerciseIndexInRound: eIdx + 1,
            exercisesPerRound,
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
              exerciseIndexInRound: 0,
              exercisesPerRound,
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
    const baseNextLabel = nextActive
      ? nextExercise
        ? nextActive.side === 'right'
          ? `${nextExercise.nameDe} (Rechts)`
          : nextActive.side === 'left'
            ? `${nextExercise.nameDe} (Links)`
            : nextExercise.nameDe
        : `${nextActive.blockTitle} · Runde ${nextActive.round}/${nextActive.totalRounds}`
      : 'Geschafft';

    const nextLabel =
      nextActive && nextActive.activePartnerName
        ? `${baseNextLabel} · ${nextActive.activePartnerName}`
        : baseNextLabel;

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

  const safeElapsed = Number.isFinite(elapsedMsRaw) ? elapsedMsRaw : 0;
  const clamped = Math.max(0, Math.min(safeElapsed, totalDurationMs));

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

  // Binary search for O(log n) segment lookup on long timelines
  let low = 0;
  let high = timeline.segments.length - 1;
  let current = timeline.segments[0]!;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const seg = timeline.segments[mid]!;
    if (clamped < seg.startMs) {
      high = mid - 1;
    } else if (clamped >= seg.endMs) {
      low = mid + 1;
    } else {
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

export function createTimerState(): TimerClockState {
  return {
    status: 'idle',
    accumulatedMs: 0,
    startedAtMs: null,
  };
}

export function computeClockElapsedMs(
  state: TimerClockState,
  timeline: WorkoutTimeline,
  nowMs: number,
): number {
  if (timeline.totalDurationMs <= 0) return 0;
  if (state.status === 'finished') return timeline.totalDurationMs;
  if (state.status === 'running' && state.startedAtMs !== null) {
    const delta = Math.max(0, nowMs - state.startedAtMs);
    return Math.min(timeline.totalDurationMs, Math.max(0, state.accumulatedMs + delta));
  }
  return Math.min(timeline.totalDurationMs, Math.max(0, state.accumulatedMs));
}

export function startTimerState(
  state: TimerClockState,
  timeline: WorkoutTimeline,
  nowMs: number,
): TimerClockState {
  if (timeline.totalDurationMs <= 0) {
    return { status: 'finished', accumulatedMs: 0, startedAtMs: null };
  }
  if (state.status === 'running') {
    return state;
  }
  const baseMs =
    state.status === 'finished' || state.accumulatedMs >= timeline.totalDurationMs
      ? 0
      : Math.max(0, state.accumulatedMs);
  return {
    status: 'running',
    accumulatedMs: baseMs,
    startedAtMs: nowMs,
  };
}

export function pauseTimerState(
  state: TimerClockState,
  timeline: WorkoutTimeline,
  nowMs: number,
): TimerClockState {
  if (state.status !== 'running') {
    return state;
  }
  const elapsed = computeClockElapsedMs(state, timeline, nowMs);
  if (elapsed >= timeline.totalDurationMs) {
    return {
      status: 'finished',
      accumulatedMs: timeline.totalDurationMs,
      startedAtMs: null,
    };
  }
  return {
    status: 'paused',
    accumulatedMs: elapsed,
    startedAtMs: null,
  };
}

export function resetTimerState(): TimerClockState {
  return createTimerState();
}

export function seekTimerState(
  state: TimerClockState,
  timeline: WorkoutTimeline,
  targetMs: number,
  nowMs: number,
): TimerClockState {
  if (timeline.totalDurationMs <= 0) {
    return { status: 'finished', accumulatedMs: 0, startedAtMs: null };
  }
  const clamped = Math.max(0, Math.min(targetMs, timeline.totalDurationMs));
  if (clamped >= timeline.totalDurationMs) {
    return {
      status: 'finished',
      accumulatedMs: timeline.totalDurationMs,
      startedAtMs: null,
    };
  }
  if (state.status === 'running') {
    return {
      status: 'running',
      accumulatedMs: clamped,
      startedAtMs: nowMs,
    };
  }
  return {
    status: state.status === 'finished' ? 'paused' : state.status,
    accumulatedMs: clamped,
    startedAtMs: null,
  };
}

export function jumpToSegmentState(
  state: TimerClockState,
  timeline: WorkoutTimeline,
  targetSegmentIndex: number,
  nowMs: number,
): TimerClockState {
  if (timeline.segments.length === 0) {
    return { status: 'finished', accumulatedMs: 0, startedAtMs: null };
  }
  const clampedIdx = Math.max(0, Math.min(targetSegmentIndex, timeline.segments.length - 1));
  const seg = timeline.segments[clampedIdx]!;
  return seekTimerState(state, timeline, seg.startMs, nowMs);
}

export function getTimerSnapshotAt(
  state: TimerClockState,
  timeline: WorkoutTimeline,
  nowMs: number,
): TimerSnapshot {
  const elapsedMs = computeClockElapsedMs(state, timeline, nowMs);
  const modeForSnap: 'idle' | 'running' | 'paused' =
    state.status === 'finished' ? 'paused' : state.status;
  return computeTimerSnapshot(timeline, elapsedMs, modeForSnap);
}

export function detectTimerEvents(
  prev: TimerSnapshot | null,
  next: TimerSnapshot,
  lastAnnouncedSegmentIndex = prev?.status === 'running' ? prev.segmentIndex : -1,
): TimerTransitionEvents {
  if (next.status === 'finished') {
    const finishedNow = prev !== null && prev.status === 'running';
    return { phaseChanged: false, finishedNow, countdownTick: null };
  }

  if (next.status !== 'running' || !next.segment) {
    return { phaseChanged: false, finishedNow: false, countdownTick: null };
  }

  const phaseChanged = next.segmentIndex !== lastAnnouncedSegmentIndex;

  let countdownTick: 3 | 2 | 1 | null = null;
  if (
    next.segment.durationMs >= 4000 &&
    next.segmentRemainingSec >= 1 &&
    next.segmentRemainingSec <= 3
  ) {
    const prevSameSegment =
      prev !== null && prev.status === 'running' && prev.segmentIndex === next.segmentIndex;
    if (!prevSameSegment || prev.segmentRemainingSec !== next.segmentRemainingSec) {
      countdownTick = next.segmentRemainingSec as 3 | 2 | 1;
    }
  }

  return {
    phaseChanged,
    finishedNow: false,
    countdownTick,
  };
}

export function formatClockMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
