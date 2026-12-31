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
