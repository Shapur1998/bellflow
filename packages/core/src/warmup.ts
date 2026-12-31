import { type ExerciseDto } from './schemas.js';
import { createWorkoutTimeline, type TimelineBlockInput } from './timer.js';

export interface MatchedWarmupOptions {
  maxExercises?: number;
  workSec?: number;
  restSec?: number;
  switchSec?: number;
}

export interface MatchedWarmupResult {
  block: TimelineBlockInput;
  exercises: ExerciseDto[];
  estimatedMinutes: number;
}

export function isCalmSessionBlocks(blocks: TimelineBlockInput[]): boolean {
  return blocks.length > 0 && blocks.every((b) => b.blockType === 'hold');
}

export function hasWarmupBlock(blocks: TimelineBlockInput[]): boolean {
  return blocks.some((b) => b.id === 'auto-warmup' || /warm-?up/i.test(b.title));
}

export function generateMatchedWarmup(
  targetBlocks: TimelineBlockInput[],
  allExercises: ExerciseDto[],
  options: MatchedWarmupOptions = {},
): MatchedWarmupResult | null {
  if (targetBlocks.length === 0 || isCalmSessionBlocks(targetBlocks)) {
    return null;
  }

  const maxExercises = Math.floor(options.maxExercises ?? 3);
  if (maxExercises <= 0) return null;

  const candidates = allExercises.filter((ex) => ex.category === 'warmup');
  if (candidates.length === 0) return null;

  const targetMuscleCounts = new Map<string, number>();
  const existingWarmupIds = new Set<string>();

  for (const blk of targetBlocks) {
    for (const ex of blk.exercises) {
      if (ex.category === 'warmup') {
        existingWarmupIds.add(ex.id);
      }
      for (const m of ex.primaryMuscles) {
        targetMuscleCounts.set(m, (targetMuscleCounts.get(m) ?? 0) + 2);
      }
    }
  }

  // Always give gentle joint-prep synergy bonuses (hips for lower body, thoracic for upper body)
  const hasLower =
    targetMuscleCounts.has('glutes') ||
    targetMuscleCounts.has('quads') ||
    targetMuscleCounts.has('hamstrings');
  const hasUpper =
    targetMuscleCounts.has('shoulders') ||
    targetMuscleCounts.has('chest') ||
    targetMuscleCounts.has('upper_back') ||
    targetMuscleCounts.has('lats') ||
    targetMuscleCounts.has('arms');

  if (hasLower) {
    targetMuscleCounts.set('adductors', (targetMuscleCounts.get('adductors') ?? 0) + 3);
    targetMuscleCounts.set('hip_flexors', (targetMuscleCounts.get('hip_flexors') ?? 0) + 2);
    targetMuscleCounts.set('lower_back', (targetMuscleCounts.get('lower_back') ?? 0) + 2);
  }
  if (hasUpper) {
    targetMuscleCounts.set('thoracic', (targetMuscleCounts.get('thoracic') ?? 0) + 3);
    targetMuscleCounts.set('shoulders', (targetMuscleCounts.get('shoulders') ?? 0) + 2);
  }

  const scored = candidates.map((ex, orderIndex) => {
    let score = 0;
    for (const m of ex.primaryMuscles) {
      score += (targetMuscleCounts.get(m) ?? 0) * 2;
    }
    for (const m of ex.secondaryMuscles) {
      score += (targetMuscleCounts.get(m) ?? 0) * 1;
    }
    // Prefer bilateral quick-flow warmup moves slightly so the warmup stays tightly around 3 minutes
    if (!ex.isUnilateral) {
      score += 1.5;
    }
    // Avoid duplicating a warmup exercise that is already inside the main workout
    if (existingWarmupIds.has(ex.id)) {
      score -= 2;
    }
    return { ex, score, orderIndex };
  });

  scored.sort(
    (a, b) => b.score - a.score || a.ex.id.localeCompare(b.ex.id) || a.orderIndex - b.orderIndex,
  );

  const selected = scored.slice(0, maxExercises).map((entry) => entry.ex);
  if (selected.length === 0) return null;

  const workSec = Math.max(20, Math.round(options.workSec ?? 45));
  const restSec = Math.max(0, Math.round(options.restSec ?? 10));
  const switchSec = Math.max(0, Math.round(options.switchSec ?? 5));

  const block: TimelineBlockInput = {
    id: 'auto-warmup',
    title: '3-Min Warm-up',
    blockType: 'interval',
    rounds: 1,
    workSec,
    restSec,
    roundRestSec: 0,
    switchSec,
    unilateralMode: 'sequential_sides',
    exercises: selected.map((ex) => ({
      id: ex.id,
      nameDe: ex.nameDe,
      shortCue: ex.shortCue,
      category: ex.category,
      isUnilateral: ex.isUnilateral,
      primaryMuscles: ex.primaryMuscles,
      targetReps: 'Locker mobilisieren',
    })),
  };

  const timeline = createWorkoutTimeline([block], { prepSec: 0 });
  const estimatedMinutes = Math.max(2, Math.round(timeline.totalDurationMs / 60_000));

  return {
    block,
    exercises: selected,
    estimatedMinutes,
  };
}
