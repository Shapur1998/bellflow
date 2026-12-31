import { MUSCLE_LABELS_DE, type ExerciseDto } from './schemas.js';
import { createWorkoutTimeline, type TimelineBlockInput } from './timer.js';

export interface MatchedCooldownOptions {
  maxExercises?: number;
  holdSec?: number;
  switchSec?: number;
  restSec?: number;
}

export interface MatchedCooldownResult {
  title: string;
  targetMuscles: string[];
  targetMuscleLabelsDe: string[];
  exercises: ExerciseDto[];
  blocks: TimelineBlockInput[];
  estimatedMinutes: number;
}

function addWeight(map: Map<string, number>, muscle: string, delta: number): void {
  map.set(muscle, (map.get(muscle) ?? 0) + delta);
}

export function generateMatchedCooldown(
  sessionBlocks: TimelineBlockInput[],
  allExercises: ExerciseDto[],
  options: MatchedCooldownOptions = {},
): MatchedCooldownResult | null {
  const maxExercises = Math.floor(options.maxExercises ?? 3);
  if (maxExercises <= 0) {
    return null;
  }

  const candidates = allExercises.filter(
    (ex) => ex.category === 'stretching' || ex.category === 'yoga',
  );
  if (candidates.length === 0) {
    return null;
  }

  const exerciseById = new Map<string, ExerciseDto>(allExercises.map((ex) => [ex.id, ex]));
  const sessionExerciseIds = new Set<string>();
  const rawTrainedWeights = new Map<string, number>();
  const primaryTrainedWeights = new Map<string, number>();

  for (const block of sessionBlocks) {
    for (const ex of block.exercises) {
      sessionExerciseIds.add(ex.id);
      if (ex.category === 'stretching' || ex.category === 'yoga') {
        continue;
      }
      for (const muscle of ex.primaryMuscles) {
        addWeight(rawTrainedWeights, muscle, 2);
        addWeight(primaryTrainedWeights, muscle, 2);
      }
      const fullExercise = exerciseById.get(ex.id);
      if (fullExercise) {
        for (const muscle of fullExercise.secondaryMuscles) {
          addWeight(rawTrainedWeights, muscle, 1);
        }
      }
    }
  }

  const scoringWeights = new Map<string, number>(rawTrainedWeights);

  if (rawTrainedWeights.has('glutes') || rawTrainedWeights.has('hamstrings')) {
    addWeight(scoringWeights, 'hip_flexors', 1);
    addWeight(scoringWeights, 'lower_back', 1);
  }
  if (rawTrainedWeights.has('shoulders') || rawTrainedWeights.has('chest')) {
    addWeight(scoringWeights, 'thoracic', 1);
    addWeight(scoringWeights, 'chest', 1);
  }
  if (rawTrainedWeights.has('quads')) {
    addWeight(scoringWeights, 'hip_flexors', 1);
    addWeight(scoringWeights, 'adductors', 1);
  }

  const scored = candidates.map((candidate, orderIndex) => {
    let score = 0;
    for (const muscle of candidate.primaryMuscles) {
      score += (scoringWeights.get(muscle) ?? 0) * 2;
    }
    for (const muscle of candidate.secondaryMuscles) {
      score += (scoringWeights.get(muscle) ?? 0) * 1;
    }
    if (sessionExerciseIds.has(candidate.id)) {
      score -= 3;
    }
    return { candidate, score, orderIndex };
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.candidate.id.localeCompare(b.candidate.id) ||
      a.orderIndex - b.orderIndex,
  );

  const selectedExercises = scored.slice(0, maxExercises).map((entry) => entry.candidate);

  const holdSec = Math.max(5, Math.round(options.holdSec ?? 45));
  const restSec = Math.max(0, Math.round(options.restSec ?? 10));
  const switchSec = Math.max(0, Math.round(options.switchSec ?? 6));

  const cooldownBlock: TimelineBlockInput = {
    id: 'matched-cooldown',
    title: 'Gezielter Cooldown',
    blockType: 'hold',
    rounds: 1,
    workSec: holdSec,
    restSec,
    roundRestSec: 0,
    switchSec,
    unilateralMode: 'sequential_sides',
    exercises: selectedExercises.map((ex) => ({
      id: ex.id,
      nameDe: ex.nameDe,
      shortCue: ex.shortCue,
      category: ex.category,
      isUnilateral: ex.isUnilateral,
      primaryMuscles: ex.primaryMuscles,
    })),
  };

  const targetMuscles = Array.from(rawTrainedWeights.entries())
    .sort(
      (a, b) =>
        b[1] - a[1] ||
        (primaryTrainedWeights.get(b[0]) ?? 0) - (primaryTrainedWeights.get(a[0]) ?? 0) ||
        a[0].localeCompare(b[0]),
    )
    .slice(0, 4)
    .map(([muscle]) => muscle);

  const targetMuscleLabelsDe = targetMuscles.map((muscle) => MUSCLE_LABELS_DE[muscle] ?? muscle);

  const title =
    targetMuscleLabelsDe.length > 0
      ? `Cooldown: ${targetMuscleLabelsDe.slice(0, 2).join(' & ')}`
      : '5 Min Spontan-Stretch';

  const timeline = createWorkoutTimeline([cooldownBlock], { prepSec: 0 });
  const estimatedMinutes = Math.max(1, Math.round(timeline.totalDurationMs / 60_000));

  return {
    title,
    targetMuscles,
    targetMuscleLabelsDe,
    exercises: selectedExercises,
    blocks: [cooldownBlock],
    estimatedMinutes,
  };
}
