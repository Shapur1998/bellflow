import { describe, expect, it } from 'vitest';
import {
  computeStreakAndCalendar,
  computeWeeklyMuscleHeatmap,
  computeWeightProgression,
  recommendNextWorkout,
} from './analytics.js';
import type { ExerciseDto, WorkoutDto, WorkoutLogDto } from './schemas.js';

function makeExercise(
  id: string,
  nameDe: string,
  category: ExerciseDto['category'],
  primaryMuscles: string[],
  secondaryMuscles: string[] = [],
): ExerciseDto {
  return {
    id,
    slug: id,
    nameDe,
    shortCue: 'Kurz-Cue',
    category,
    difficulty: 'medium',
    isUnilateral: false,
    primaryMuscles,
    secondaryMuscles,
    whyGood: 'Gut',
    instructions: { steps: ['Schritt 1'], breathing: 'Atmen', commonMistakes: [] },
    mediaUrl: null,
    isCustom: false,
  };
}

const EX_SWING = makeExercise('ex-kb-swing', 'Kettlebell Swing', 'kettlebell', ['glutes', 'hamstrings'], ['core']);
const EX_SQUAT = makeExercise('ex-goblet-squat', 'Goblet Squat', 'kettlebell', ['quads', 'glutes'], ['core']);
const EX_PRESS = makeExercise('ex-clean-press', 'Clean & Press', 'kettlebell', ['shoulders', 'core'], ['arms']);
const EX_ROW = makeExercise('ex-gorilla-row', 'Gorilla Row', 'kettlebell', ['upper_back', 'lats'], ['arms']);
const EX_STRETCH = makeExercise('ex-hip', 'Hüftbeuger-Dehnung', 'stretching', ['hip_flexors'], ['quads']);

const ALL_EXERCISES = [EX_SWING, EX_SQUAT, EX_PRESS, EX_ROW, EX_STRETCH];

const WK_LEGS: WorkoutDto = {
  id: 'wk-legs',
  title: 'Beine & Booty',
  description: 'Stark',
  isPreset: true,
  isFavorite: false,
  blocks: [
    {
      id: 'b1',
      orderIndex: 0,
      title: 'Beine',
      blockType: 'interval',
      rounds: 4,
      workSec: 45,
      restSec: 15,
      roundRestSec: 30,
      switchSec: 5,
      unilateralMode: 'alternate_rounds',
      exercises: [EX_SWING, EX_SQUAT],
    },
  ],
};

const WK_UPPER: WorkoutDto = {
  id: 'wk-upper',
  title: 'Oberkörper Power',
  description: 'Push & Pull',
  isPreset: true,
  isFavorite: false,
  blocks: [
    {
      id: 'b2',
      orderIndex: 0,
      title: 'Oberkörper',
      blockType: 'interval',
      rounds: 4,
      workSec: 40,
      restSec: 15,
      roundRestSec: 30,
      switchSec: 5,
      unilateralMode: 'alternate_rounds',
      exercises: [EX_PRESS, EX_ROW],
    },
  ],
};

const WK_CALM: WorkoutDto = {
  id: 'wk-calm',
  title: 'Abend-Yoga',
  description: 'Ruhig',
  isPreset: true,
  isFavorite: false,
  blocks: [
    {
      id: 'b3',
      orderIndex: 0,
      title: 'Flow',
      blockType: 'hold',
      rounds: 1,
      workSec: 45,
      restSec: 10,
      roundRestSec: 0,
      switchSec: 6,
      unilateralMode: 'sequential_sides',
      exercises: [EX_STRETCH],
    },
  ],
};

function makeLog(overrides: Partial<WorkoutLogDto> & { id: string; finishedAt: number }): WorkoutLogDto {
  return {
    workoutId: 'wk-legs',
    title: 'Beine & Booty',
    mode: 'solo',
    startedAt: overrides.finishedAt - 1200_000,
    durationSec: 1200,
    summary: {
      exerciseIds: ['ex-kb-swing', 'ex-goblet-squat'],
      primaryMuscles: ['glutes', 'hamstrings', 'quads'],
      blockCount: 1,
      totalRounds: 4,
    },
    notes: '',
    participants: [
      {
        profileId: 'prof-a',
        displayName: 'Katrin',
        weights: { 'ex-kb-swing': { kg: 12, isDoubleKb: false } },
        perceivedEffort: 3,
      },
    ],
    ...overrides,
  };
}

describe('BellFlow Etappe 5 Analytics', () => {
  const fixedNow = new Date(2026, 11, 16, 18, 0, 0).getTime(); // Wed Dec 16, 2026 18:00 local

  it('computes 7-day weekly muscle heatmap and ignores older logs', () => {
    const logs = [
      makeLog({ id: 'l1', finishedAt: fixedNow - 1 * 86_400_000 }),
      makeLog({ id: 'l2', finishedAt: fixedNow - 2 * 86_400_000 }),
      makeLog({ id: 'l3-old', finishedAt: fixedNow - 10 * 86_400_000 }),
    ];

    const heatmap = computeWeeklyMuscleHeatmap(logs, ALL_EXERCISES, {
      profileId: 'prof-a',
      nowMs: fixedNow,
    });

    expect(heatmap.sessionsCount).toBe(2);
    expect(heatmap.levels.glutes).toBe(3);
    expect(heatmap.levels.quads).toBeGreaterThanOrEqual(2);
    expect(heatmap.levels.shoulders).toBe(0);
    expect(heatmap.levels.lats).toBe(0);
    expect(heatmap.freshStrengthMuscles).toContain('shoulders');
    expect(heatmap.freshStrengthMuscles).toContain('lats');
  });

  it('recommends fresh-muscle workout after heavy lower-body sessions', () => {
    const logs = [
      makeLog({ id: 'l1', finishedAt: fixedNow - 1 * 86_400_000 }),
      makeLog({ id: 'l2', finishedAt: fixedNow - 2 * 86_400_000 }),
    ];

    const heatmap = computeWeeklyMuscleHeatmap(logs, ALL_EXERCISES, {
      profileId: 'prof-a',
      nowMs: fixedNow,
    });
    const rec = recommendNextWorkout([WK_LEGS, WK_UPPER, WK_CALM], heatmap, logs, {
      profileId: 'prof-a',
    });

    expect(rec).not.toBeNull();
    expect(rec?.workout.id).toBe('wk-upper');
    expect(rec?.isRecovery).toBe(false);
  });

  it('recommends recovery calm workout when full body has high recent load', () => {
    const fullBodySummary = {
      exerciseIds: ['ex-kb-swing', 'ex-goblet-squat', 'ex-clean-press', 'ex-gorilla-row'],
      primaryMuscles: ['glutes', 'quads', 'shoulders', 'lats', 'upper_back', 'core'],
      blockCount: 2,
      totalRounds: 6,
    };
    const logs = [
      makeLog({ id: 'h1', finishedAt: fixedNow - 1 * 86_400_000, durationSec: 1800, summary: fullBodySummary }),
      makeLog({ id: 'h2', finishedAt: fixedNow - 2 * 86_400_000, durationSec: 1800, summary: fullBodySummary }),
      makeLog({ id: 'h3', finishedAt: fixedNow - 3 * 86_400_000, durationSec: 1800, summary: fullBodySummary }),
    ];

    const heatmap = computeWeeklyMuscleHeatmap(logs, ALL_EXERCISES, {
      profileId: 'prof-a',
      nowMs: fixedNow,
    });
    const rec = recommendNextWorkout([WK_LEGS, WK_UPPER, WK_CALM], heatmap, logs, {
      profileId: 'prof-a',
    });

    expect(rec?.isRecovery).toBe(true);
    expect(rec?.workout.id).toBe('wk-calm');
  });

  it('calculates forgiving day & week streaks and Monday-first monthly calendar', () => {
    // Yesterday (Tue Dec 15), Mon Dec 14, and previous week Thu Dec 10
    const logs = [
      makeLog({ id: 'd1', finishedAt: new Date(2026, 11, 15, 19, 0).getTime() }),
      makeLog({ id: 'd2', finishedAt: new Date(2026, 11, 14, 19, 0).getTime() }),
      makeLog({ id: 'd3', finishedAt: new Date(2026, 11, 10, 19, 0).getTime() }),
    ];

    const cal = computeStreakAndCalendar(logs, ALL_EXERCISES, {
      profileId: 'prof-a',
      year: 2026,
      monthIndex: 11, // December 2026 (Dec 1 is Tuesday -> 1 leading null)
      nowMs: fixedNow,
    });

    expect(cal.currentDayStreak).toBe(2);
    expect(cal.currentWeekStreak).toBe(2);
    expect(cal.thisWeekSessions).toBe(2);
    expect(cal.thisMonthSessions).toBe(3);
    expect(cal.calendarCells[0]).toBeNull(); // Monday empty before Dec 1 (Tue)
    expect(cal.calendarCells[1]?.dayOfMonth).toBe(1);
    const dec15Cell = cal.calendarCells.find((c) => c?.dayOfMonth === 15);
    expect(dec15Cell?.logs).toHaveLength(1);
    expect(dec15Cell?.hasStrength).toBe(true);
  });

  it('tracks weight progression delta and level-up suggestion after easy sessions', () => {
    const logs = [
      makeLog({
        id: 'w1',
        finishedAt: fixedNow - 14 * 86_400_000,
        participants: [
          {
            profileId: 'prof-a',
            displayName: 'Katrin',
            weights: { 'ex-kb-swing': { kg: 12, isDoubleKb: false } },
            perceivedEffort: 4,
          },
        ],
      }),
      makeLog({
        id: 'w2',
        finishedAt: fixedNow - 5 * 86_400_000,
        participants: [
          {
            profileId: 'prof-a',
            displayName: 'Katrin',
            weights: { 'ex-kb-swing': { kg: 16, isDoubleKb: false } },
            perceivedEffort: 2,
          },
        ],
      }),
      makeLog({
        id: 'w3',
        finishedAt: fixedNow - 1 * 86_400_000,
        participants: [
          {
            profileId: 'prof-a',
            displayName: 'Katrin',
            weights: { 'ex-kb-swing': { kg: 16, isDoubleKb: false } },
            perceivedEffort: 2,
          },
        ],
      }),
    ];

    const prog = computeWeightProgression(logs, ALL_EXERCISES, 'prof-a');
    expect(prog).toHaveLength(1);
    expect(prog[0]!.firstKg).toBe(12);
    expect(prog[0]!.currentKg).toBe(16);
    expect(prog[0]!.deltaKg).toBe(4);
    expect(prog[0]!.suggestLevelUp).toBe(true);
  });
});
