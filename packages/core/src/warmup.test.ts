import { describe, expect, it } from 'vitest';
import type { ExerciseDto } from './schemas.js';
import type { TimelineBlockInput } from './timer.js';
import { generateMatchedWarmup, hasWarmupBlock, isCalmSessionBlocks } from './warmup.js';

const WARMUP_EXERCISES: ExerciseDto[] = [
  {
    id: 'ex-kb-halo',
    slug: 'kettlebell-halo',
    nameDe: 'Kettlebell Halo',
    shortCue: 'Eng kreisen',
    category: 'warmup',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['shoulders', 'thoracic'],
    secondaryMuscles: ['core'],
    whyGood: 'Schultern',
    instructions: { steps: ['Kreisen'], breathing: 'Ruhig', commonMistakes: [] },
    mediaUrl: null,
    isCustom: false,
  },
  {
    id: 'ex-kb-prying-goblet',
    slug: 'prying-goblet-squat',
    nameDe: 'Prying Goblet Squat',
    shortCue: 'Hüfte öffnen',
    category: 'warmup',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['adductors', 'quads'],
    secondaryMuscles: ['glutes', 'hip_flexors'],
    whyGood: 'Hüfte',
    instructions: { steps: ['Tief sitzen'], breathing: 'Tief', commonMistakes: [] },
    mediaUrl: null,
    isCustom: false,
  },
  {
    id: 'ex-cat-cow',
    slug: 'katze-kuh-mobilisation',
    nameDe: 'Katze-Kuh Mobilisation',
    shortCue: 'Wirbel bewegen',
    category: 'warmup',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['thoracic', 'lower_back'],
    secondaryMuscles: ['core'],
    whyGood: 'Rücken',
    instructions: { steps: ['Bewegen'], breathing: 'Ruhig', commonMistakes: [] },
    mediaUrl: null,
    isCustom: false,
  },
  {
    id: 'ex-thoracic-open-book',
    slug: 'brustwirbel-open-book',
    nameDe: 'Brustwirbel Open Book',
    shortCue: 'Aufdrehen',
    category: 'warmup',
    difficulty: 'easy',
    isUnilateral: true,
    primaryMuscles: ['thoracic', 'chest'],
    secondaryMuscles: ['shoulders'],
    whyGood: 'BWS',
    instructions: { steps: ['Öffnen'], breathing: 'Ruhig', commonMistakes: [] },
    mediaUrl: null,
    isCustom: false,
  },
];

describe('generateMatchedWarmup', () => {
  it('returns null for calm hold-only sessions', () => {
    const calmBlocks: TimelineBlockInput[] = [
      {
        id: 'calm-1',
        title: 'Abend-Yoga',
        blockType: 'hold',
        rounds: 1,
        workSec: 45,
        restSec: 10,
        roundRestSec: 0,
        switchSec: 6,
        unilateralMode: 'sequential_sides',
        exercises: [],
      },
    ];
    expect(isCalmSessionBlocks(calmBlocks)).toBe(true);
    expect(generateMatchedWarmup(calmBlocks, WARMUP_EXERCISES)).toBeNull();
  });

  it('builds a ~3 min warmup block prioritizing lower-body prep for leg workouts', () => {
    const legBlocks: TimelineBlockInput[] = [
      {
        id: 'legs-1',
        title: 'Beine-Brenner',
        blockType: 'interval',
        rounds: 4,
        workSec: 45,
        restSec: 15,
        roundRestSec: 30,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          {
            id: 'ex-goblet-squat',
            nameDe: 'Goblet Squat',
            shortCue: 'Stolz',
            category: 'kettlebell',
            isUnilateral: false,
            primaryMuscles: ['quads', 'glutes'],
          },
        ],
      },
    ];

    const result = generateMatchedWarmup(legBlocks, WARMUP_EXERCISES);
    expect(result).not.toBeNull();
    expect(result?.block.id).toBe('auto-warmup');
    expect(result?.exercises).toHaveLength(3);
    expect(result?.exercises[0]?.id).toBe('ex-kb-prying-goblet');
    expect(result?.estimatedMinutes).toBeGreaterThanOrEqual(2);
    expect(result?.estimatedMinutes).toBeLessThanOrEqual(4);
    expect(hasWarmupBlock([result!.block, ...legBlocks])).toBe(true);
  });
});
