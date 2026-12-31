import {
  createWorkoutTimeline,
  type TimelineBlockInput,
  type WorkoutBlockDto,
  type WorkoutDto,
} from '@bellflow/core';

export function workoutToTimelineBlocks(workout: WorkoutDto): TimelineBlockInput[] {
  return workout.blocks.map((b) => ({
    id: b.id,
    title: b.title,
    blockType: b.blockType,
    rounds: b.rounds,
    workSec: b.workSec,
    restSec: b.restSec,
    roundRestSec: b.roundRestSec,
    switchSec: b.switchSec,
    unilateralMode: b.unilateralMode,
    exercises: b.exercises.map((e) => ({
      id: e.id,
      nameDe: e.nameDe,
      shortCue: e.shortCue,
      category: e.category,
      isUnilateral: e.isUnilateral,
      primaryMuscles: e.primaryMuscles,
      targetReps: b.exerciseNotes?.[e.id] ?? null,
    })),
  }));
}

export function workoutDurationMinutes(workout: WorkoutDto): number {
  const tl = createWorkoutTimeline(workoutToTimelineBlocks(workout), {
    prepSec: 5,
    blockTransitionSec: 12,
  });
  return Math.max(1, Math.round(tl.totalDurationMs / 60_000));
}

export function workoutDurationLabel(workout: WorkoutDto): string {
  return `${workoutDurationMinutes(workout)} Min`;
}

export function formatBlockSummary(block: WorkoutBlockDto): string {
  if (block.blockType === 'emom') {
    const mins = block.rounds * Math.max(1, block.exercises.length);
    return `EMOM ${block.workSec}s · ${mins} Min (${block.rounds} Runden)`;
  }
  if (block.blockType === 'hold') {
    const sideText =
      block.unilateralMode === 'sequential_sides' ? 'L/R direkt' : 'L/R abwechselnd';
    return `Halten ${block.workSec}s · Wechsel ${block.switchSec}s · ${sideText}`;
  }
  const restPart = block.restSec > 0 ? ` / ${block.restSec}s` : '';
  return `${block.workSec}s${restPart} · ${block.rounds} Runden`;
}

export function isCalmWorkout(workout: WorkoutDto): boolean {
  const first = workout.blocks[0];
  if (!first) return false;
  if (first.blockType === 'hold' && workout.blocks.length === 1) return true;
  return workout.blocks.every((b) => b.blockType === 'hold');
}

export type WorkoutFocusTag =
  | 'kracher'
  | 'legs_booty'
  | 'upper_arms'
  | 'core'
  | 'emom'
  | 'calm';

export function isKracherWorkout(workout: WorkoutDto): boolean {
  if (isCalmWorkout(workout)) return false;
  const totalMin = workoutDurationMinutes(workout);
  const hasHighDensityInterval = workout.blocks.some(
    (b) =>
      b.blockType === 'interval' &&
      b.workSec >= 40 &&
      b.restSec <= 15 &&
      b.rounds >= 3,
  );
  const hasMultiBlockEmom =
    workout.blocks.length >= 2 && workout.blocks.some((b) => b.blockType === 'emom');
  return totalMin >= 17 && (hasHighDensityInterval || hasMultiBlockEmom);
}

export function getWorkoutFocusTags(workout: WorkoutDto): WorkoutFocusTag[] {
  const tags = new Set<WorkoutFocusTag>();
  if (isCalmWorkout(workout)) {
    tags.add('calm');
    return Array.from(tags);
  }
  if (workout.blocks.some((b) => b.blockType === 'emom')) {
    tags.add('emom');
  }
  if (isKracherWorkout(workout)) {
    tags.add('kracher');
  }

  const muscleCounts = new Map<string, number>();
  for (const blk of workout.blocks) {
    if (blk.blockType === 'hold') continue;
    for (const ex of blk.exercises) {
      for (const m of ex.primaryMuscles) {
        muscleCounts.set(m, (muscleCounts.get(m) ?? 0) + 2);
      }
      for (const m of ex.secondaryMuscles) {
        muscleCounts.set(m, (muscleCounts.get(m) ?? 0) + 1);
      }
    }
  }

  const score = (keys: string[]) => keys.reduce((sum, k) => sum + (muscleCounts.get(k) ?? 0), 0);
  const legScore = score(['quads', 'glutes', 'hamstrings']);
  const upperScore = score(['shoulders', 'upper_back', 'lats', 'chest', 'arms']);
  const coreScore = score(['core']);

  if (legScore >= 8) tags.add('legs_booty');
  if (upperScore >= 8) tags.add('upper_arms');
  if (coreScore >= 6 || /bauch|core|rumpf/i.test(workout.title)) tags.add('core');
  if (/beine|booty|glute|hüft/i.test(workout.title)) tags.add('legs_booty');
  if (/oberkörper|arme|schulter|push|pull/i.test(workout.title)) tags.add('upper_arms');

  return Array.from(tags);
}
