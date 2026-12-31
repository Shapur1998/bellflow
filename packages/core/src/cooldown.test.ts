import { describe, expect, it } from 'vitest';
import {
  generateMatchedCooldown,
  type ExerciseDto,
  type TimelineBlockInput,
} from './index.js';

function makeExercise(
  overrides: Partial<ExerciseDto> & Pick<ExerciseDto, 'id' | 'nameDe' | 'category' | 'primaryMuscles'>,
): ExerciseDto {
  return {
    slug: overrides.id,
    shortCue: 'Kontrolliert und ruhig ausführen',
    difficulty: 'easy',
    isUnilateral: false,
    secondaryMuscles: [],
    whyGood: 'Fördert Beweglichkeit und Regeneration.',
    instructions: {
      steps: ['Position einnehmen', 'Ruhig halten'],
      breathing: 'Langsam durch die Nase ein- und ausatmen.',
      commonMistakes: ['Luft anhalten'],
    },
    mediaUrl: null,
    isCustom: false,
    ...overrides,
  };
}

const catalog: ExerciseDto[] = [
  makeExercise({
    id: 'kb-swing',
    nameDe: 'Kettlebell Swing',
    category: 'kettlebell',
    primaryMuscles: ['glutes', 'hamstrings'],
    secondaryMuscles: ['lower_back', 'core'],
  }),
  makeExercise({
    id: 'kb-goblet',
    nameDe: 'Goblet Squat',
    category: 'kettlebell',
    primaryMuscles: ['quads', 'glutes'],
    secondaryMuscles: ['core'],
  }),
  makeExercise({
    id: 'kb-press',
    nameDe: 'Overhead Press',
    category: 'kettlebell',
    isUnilateral: true,
    primaryMuscles: ['shoulders'],
    secondaryMuscles: ['core', 'upper_back'],
  }),
  makeExercise({
    id: 'st-hip-flexor',
    nameDe: 'Hüftbeuger-Dehnung',
    category: 'stretching',
    isUnilateral: true,
    primaryMuscles: ['hip_flexors', 'quads'],
    secondaryMuscles: ['glutes'],
  }),
  makeExercise({
    id: 'st-hamstring',
    nameDe: 'Beinbeuger-Dehnung',
    category: 'stretching',
    isUnilateral: true,
    primaryMuscles: ['hamstrings'],
    secondaryMuscles: ['lower_back', 'calves'],
  }),
  makeExercise({
    id: 'yo-pigeon',
    nameDe: 'Taube (Pigeon Pose)',
    category: 'yoga',
    isUnilateral: true,
    primaryMuscles: ['glutes', 'hip_flexors'],
    secondaryMuscles: ['lower_back'],
  }),
  makeExercise({
    id: 'st-thoracic',
    nameDe: 'Thorakale Rotation',
    category: 'stretching',
    isUnilateral: true,
    primaryMuscles: ['thoracic', 'chest'],
    secondaryMuscles: ['shoulders'],
  }),
  makeExercise({
    id: 'yo-child-pose',
    nameDe: 'Kindeshaltung (Child Pose)',
    category: 'yoga',
    isUnilateral: false,
    primaryMuscles: ['lower_back', 'shoulders'],
    secondaryMuscles: ['lats', 'thoracic'],
  }),
  makeExercise({
    id: 'st-calves',
    nameDe: 'Waden-Dehnung',
    category: 'stretching',
    isUnilateral: true,
    primaryMuscles: ['calves'],
    secondaryMuscles: [],
  }),
];

describe('generateMatchedCooldown', () => {
  it('prioritizes matching lower-body stretches and antagonist relief for a hinge/squat session', () => {
    const sessionBlocks: TimelineBlockInput[] = [
      {
        id: 'b1',
        title: 'Unterkörper',
        blockType: 'interval',
        rounds: 3,
        workSec: 40,
        restSec: 20,
        roundRestSec: 45,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          {
            id: 'kb-swing',
            nameDe: 'Kettlebell Swing',
            shortCue: 'Hüfte explosiv strecken',
            category: 'kettlebell',
            isUnilateral: false,
            primaryMuscles: ['glutes', 'hamstrings'],
          },
          {
            id: 'kb-goblet',
            nameDe: 'Goblet Squat',
            shortCue: 'Brust stolz',
            category: 'kettlebell',
            isUnilateral: false,
            primaryMuscles: ['quads', 'glutes'],
          },
        ],
      },
    ];

    const result = generateMatchedCooldown(sessionBlocks, catalog);
    expect(result).not.toBeNull();
    expect(result!.exercises.map((e) => e.id)).toEqual([
      'yo-pigeon',
      'st-hip-flexor',
      'st-hamstring',
    ]);
    expect(result!.targetMuscles[0]).toBe('glutes');
    expect(result!.targetMuscleLabelsDe[0]).toBe('Gesäß');
    expect(result!.title).toBe('Cooldown: Gesäß & Beinbeuger');
    expect(result!.blocks).toHaveLength(1);
    expect(result!.blocks[0]).toMatchObject({
      id: 'matched-cooldown',
      title: 'Gezielter Cooldown',
      blockType: 'hold',
      rounds: 1,
      workSec: 45,
      restSec: 10,
      roundRestSec: 0,
      switchSec: 6,
      unilateralMode: 'sequential_sides',
    });
    // 3 unilateral stretches * (45 + 6 + 45) + 2 * 10s rest = 308s => ~5 min
    expect(result!.estimatedMinutes).toBe(5);
  });

  it('applies antagonist/synergist relief boosts for shoulder/chest workouts', () => {
    const sessionBlocks: TimelineBlockInput[] = [
      {
        id: 'b-upper',
        title: 'Oberkörper',
        blockType: 'interval',
        rounds: 3,
        workSec: 35,
        restSec: 25,
        roundRestSec: 0,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          {
            id: 'kb-press',
            nameDe: 'Overhead Press',
            shortCue: 'Rumpf fest',
            category: 'kettlebell',
            isUnilateral: true,
            primaryMuscles: ['shoulders'],
          },
        ],
      },
    ];

    const result = generateMatchedCooldown(sessionBlocks, catalog, { maxExercises: 2 });
    expect(result).not.toBeNull();
    expect(result!.exercises.map((e) => e.id)).toEqual(['st-thoracic', 'yo-child-pose']);
    expect(result!.title).toBe('Cooldown: Schultern & Core & Bauch');
  });

  it('penalizes stretching/yoga exercises already performed in the session', () => {
    const sessionBlocks: TimelineBlockInput[] = [
      {
        id: 'b-mixed',
        title: 'Mix',
        blockType: 'interval',
        rounds: 2,
        workSec: 40,
        restSec: 20,
        roundRestSec: 0,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          {
            id: 'kb-press',
            nameDe: 'Overhead Press',
            shortCue: 'Rumpf fest',
            category: 'kettlebell',
            isUnilateral: true,
            primaryMuscles: ['shoulders'],
          },
          {
            id: 'st-thoracic',
            nameDe: 'Thorakale Rotation',
            shortCue: 'Ruhig rotieren',
            category: 'stretching',
            isUnilateral: true,
            primaryMuscles: ['thoracic', 'chest'],
          },
        ],
      },
    ];

    const result = generateMatchedCooldown(sessionBlocks, catalog, { maxExercises: 1 });
    expect(result).not.toBeNull();
    // yo-child-pose scores higher once st-thoracic receives the -3 duplicate penalty
    expect(result!.exercises[0]?.id).toBe('yo-child-pose');
  });

  it('falls back to Spontan-Stretch deterministically when session has no exercises (e.g. Free Timer)', () => {
    const freeBlocks: TimelineBlockInput[] = [
      {
        id: 'free-1',
        title: 'Freier Timer',
        blockType: 'free',
        rounds: 5,
        workSec: 40,
        restSec: 20,
        roundRestSec: 0,
        switchSec: 0,
        unilateralMode: 'alternate_rounds',
        exercises: [],
      },
    ];

    const result = generateMatchedCooldown(freeBlocks, catalog, {
      maxExercises: 2,
      holdSec: 30,
      restSec: 5,
      switchSec: 4,
    });
    expect(result).not.toBeNull();
    expect(result!.title).toBe('5 Min Spontan-Stretch');
    expect(result!.targetMuscles).toEqual([]);
    expect(result!.targetMuscleLabelsDe).toEqual([]);
    // Deterministic alphabetical tie-break by id
    expect(result!.exercises.map((e) => e.id)).toEqual(['st-calves', 'st-hamstring']);
    expect(result!.blocks[0]?.workSec).toBe(30);
    expect(result!.blocks[0]?.restSec).toBe(5);
    expect(result!.blocks[0]?.switchSec).toBe(4);
  });

  it('returns fewer exercises when catalog has fewer candidates, and null when none exist', () => {
    const onlyOneStretch = catalog.filter((e) => e.id === 'st-calves' || e.category === 'kettlebell');
    const partial = generateMatchedCooldown([], onlyOneStretch, { maxExercises: 3 });
    expect(partial).not.toBeNull();
    expect(partial!.exercises).toHaveLength(1);
    expect(partial!.exercises[0]?.id).toBe('st-calves');

    const onlyKettlebell = catalog.filter((e) => e.category === 'kettlebell');
    expect(generateMatchedCooldown([], onlyKettlebell)).toBeNull();
    expect(generateMatchedCooldown([], catalog, { maxExercises: 0 })).toBeNull();
  });
});
