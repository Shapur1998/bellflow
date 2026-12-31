import { z } from 'zod';

export const themePreferenceSchema = z.enum(['light', 'dark', 'system']);
export type ThemePreference = z.infer<typeof themePreferenceSchema>;

export const audioModeSchema = z.enum(['tones', 'tones_and_voice', 'mute']);
export type AudioMode = z.infer<typeof audioModeSchema>;

export const exerciseCategorySchema = z.enum(['kettlebell', 'stretching', 'yoga', 'warmup']);
export type ExerciseCategory = z.infer<typeof exerciseCategorySchema>;

export const exerciseDifficultySchema = z.enum(['easy', 'medium', 'hard']);
export type ExerciseDifficulty = z.infer<typeof exerciseDifficultySchema>;

export const blockTypeSchema = z.enum(['interval', 'emom', 'hold', 'free', 'amrap', 'circuit']);
export type BlockType = z.infer<typeof blockTypeSchema>;

export const unilateralModeSchema = z.enum(['sequential_sides', 'alternate_rounds']);
export type UnilateralMode = z.infer<typeof unilateralModeSchema>;

export const trainingAudienceSchema = z.enum(['solo', 'partner']);
export type TrainingAudience = z.infer<typeof trainingAudienceSchema>;

export const KETTLEBELL_WEIGHT_STEPS = [
  4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32,
] as const;

export const MUSCLE_IDS = [
  'glutes',
  'hamstrings',
  'quads',
  'core',
  'lower_back',
  'upper_back',
  'lats',
  'shoulders',
  'chest',
  'arms',
  'hip_flexors',
  'adductors',
  'calves',
  'thoracic',
] as const;

export type MuscleId = (typeof MUSCLE_IDS)[number];

export const muscleIdSchema = z.enum(MUSCLE_IDS);

export const MUSCLE_LABELS_DE: Record<string, string> = {
  glutes: 'Gesäß',
  hamstrings: 'Beinbeuger',
  quads: 'Oberschenkel',
  core: 'Core & Bauch',
  lower_back: 'Unterer Rücken',
  upper_back: 'Oberer Rücken',
  lats: 'Latissimus',
  shoulders: 'Schultern',
  chest: 'Brust',
  arms: 'Arme & Griff',
  hip_flexors: 'Hüftbeuger',
  adductors: 'Adduktoren',
  calves: 'Waden',
  thoracic: 'Brustwirbelsäule',
};

export const CATEGORY_LABELS_DE: Record<ExerciseCategory, string> = {
  kettlebell: 'Kettlebell',
  warmup: 'Warm-up',
  stretching: 'Dehnen',
  yoga: 'Yoga',
};

export const DIFFICULTY_LABELS_DE: Record<ExerciseDifficulty, string> = {
  easy: 'Leicht',
  medium: 'Mittel',
  hard: 'Anspruchsvoll',
};

export const httpsUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Link muss mit https:// beginnen.' },
  );

export const loginInputSchema = z
  .object({
    username: z.string().trim().min(1).max(64),
    password: z.string().min(1).max(200),
  })
  .strict();

export type LoginInput = z.infer<typeof loginInputSchema>;

export const changePasswordInputSchema = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: z.string().min(10, 'Passwort muss mindestens 10 Zeichen lang sein').max(200),
  })
  .strict();

export type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>;

export const logoutInputSchema = z
  .object({
    allDevices: z.boolean().optional(),
  })
  .strict();

export const updateProfileInputSchema = z
  .object({
    displayName: z.string().trim().min(1).max(32).optional(),
    themePreference: themePreferenceSchema.optional(),
    audioMode: audioModeSchema.optional(),
  })
  .strict();

export type UpdateProfileInput = z.infer<typeof updateProfileInputSchema>;

export const updateWeightInputSchema = z
  .object({
    defaultWeightKg: z.number().min(2).max(64).nullable(),
    isDoubleKb: z.boolean(),
  })
  .strict();

export type UpdateWeightInput = z.infer<typeof updateWeightInputSchema>;

export const exerciseInstructionsSchema = z
  .object({
    steps: z.array(z.string().trim().min(1).max(280)).min(1).max(8),
    breathing: z.string().trim().max(240),
    commonMistakes: z.array(z.string().trim().min(1).max(200)).max(6),
  })
  .strict();

export const createExerciseInputSchema = z
  .object({
    nameDe: z.string().trim().min(2, 'Name muss mindestens 2 Zeichen lang sein').max(80),
    shortCue: z.string().trim().min(3, 'Kurz-Cue ist erforderlich').max(90),
    category: exerciseCategorySchema,
    difficulty: exerciseDifficultySchema.default('medium'),
    isUnilateral: z.boolean().default(false),
    primaryMuscles: z.array(muscleIdSchema).min(1, 'Mindestens 1 Hauptmuskel wählen').max(5),
    secondaryMuscles: z.array(muscleIdSchema).max(6).default([]),
    whyGood: z.string().trim().min(3, 'Kurze Begründung erforderlich').max(320),
    instructions: exerciseInstructionsSchema,
    mediaUrl: httpsUrlSchema.nullable().optional(),
  })
  .strict();

export type CreateExerciseInput = z.infer<typeof createExerciseInputSchema>;

export const updateExerciseInputSchema = z
  .object({
    nameDe: z.string().trim().min(2).max(80).optional(),
    shortCue: z.string().trim().min(3).max(90).optional(),
    category: exerciseCategorySchema.optional(),
    difficulty: exerciseDifficultySchema.optional(),
    isUnilateral: z.boolean().optional(),
    primaryMuscles: z.array(muscleIdSchema).min(1).max(5).optional(),
    secondaryMuscles: z.array(muscleIdSchema).max(6).optional(),
    whyGood: z.string().trim().min(3).max(320).optional(),
    instructions: exerciseInstructionsSchema.optional(),
    mediaUrl: httpsUrlSchema.nullable().optional(),
  })
  .strict();

export type UpdateExerciseInput = z.infer<typeof updateExerciseInputSchema>;

export const profileDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  displayName: z.string(),
  themePreference: themePreferenceSchema,
  audioMode: audioModeSchema,
});
export type ProfileDto = z.infer<typeof profileDtoSchema>;

export const exerciseWeightDtoSchema = z.object({
  profileId: z.string(),
  exerciseId: z.string(),
  defaultWeightKg: z.number().nullable(),
  isDoubleKb: z.boolean(),
});
export type ExerciseWeightDto = z.infer<typeof exerciseWeightDtoSchema>;

export const exerciseDtoSchema = z.object({
  id: z.string(),
  slug: z.string(),
  nameDe: z.string(),
  shortCue: z.string(),
  category: exerciseCategorySchema,
  difficulty: exerciseDifficultySchema,
  isUnilateral: z.boolean(),
  primaryMuscles: z.array(z.string()),
  secondaryMuscles: z.array(z.string()),
  whyGood: z.string(),
  instructions: z.object({
    steps: z.array(z.string()),
    breathing: z.string(),
    commonMistakes: z.array(z.string()),
  }),
  mediaUrl: z.string().url().nullable(),
  isCustom: z.boolean(),
});
export type ExerciseDto = z.infer<typeof exerciseDtoSchema>;

export const workoutBlockDtoSchema = z.object({
  id: z.string(),
  orderIndex: z.number().int().min(0),
  title: z.string(),
  blockType: blockTypeSchema,
  rounds: z.number().int().min(1).max(60),
  workSec: z.number().int().min(5).max(3600),
  restSec: z.number().int().min(0).max(600),
  roundRestSec: z.number().int().min(0).max(600),
  switchSec: z.number().int().min(0).max(30),
  unilateralMode: unilateralModeSchema,
  exercises: z.array(exerciseDtoSchema),
  exerciseNotes: z.record(z.string(), z.string()).optional(),
});
export type WorkoutBlockDto = z.infer<typeof workoutBlockDtoSchema>;

export const workoutDtoSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  isPreset: z.boolean(),
  isFavorite: z.boolean(),
  blocks: z.array(workoutBlockDtoSchema),
});
export type WorkoutDto = z.infer<typeof workoutDtoSchema>;

// --- Workout Builder CRUD Schemas ---

export const workoutBlockExerciseInputSchema = z
  .object({
    exerciseId: z.string().min(1).max(64),
    notes: z.string().trim().max(60).default(''),
  })
  .strict();
export type WorkoutBlockExerciseInput = z.infer<typeof workoutBlockExerciseInputSchema>;

export const workoutBlockInputSchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    blockType: blockTypeSchema,
    rounds: z.number().int().min(1).max(60),
    workSec: z.number().int().min(5).max(3600),
    restSec: z.number().int().min(0).max(600),
    roundRestSec: z.number().int().min(0).max(600),
    switchSec: z.number().int().min(0).max(30),
    unilateralMode: unilateralModeSchema,
    exercises: z.array(workoutBlockExerciseInputSchema).max(30),
  })
  .strict();
export type WorkoutBlockInput = z.infer<typeof workoutBlockInputSchema>;

export const createWorkoutInputSchema = z
  .object({
    title: z.string().trim().min(2).max(90),
    description: z.string().trim().max(320).default(''),
    isFavorite: z.boolean().default(false),
    blocks: z.array(workoutBlockInputSchema).min(1).max(12),
  })
  .strict();
export type CreateWorkoutInput = z.infer<typeof createWorkoutInputSchema>;

export const updateWorkoutInputSchema = z
  .object({
    title: z.string().trim().min(2).max(90).optional(),
    description: z.string().trim().max(320).optional(),
    isFavorite: z.boolean().optional(),
    blocks: z.array(workoutBlockInputSchema).min(1).max(12).optional(),
  })
  .strict();
export type UpdateWorkoutInput = z.infer<typeof updateWorkoutInputSchema>;

// --- Workout Log Schemas & DTOs ---

export const partnerStyleSchema = z.enum(['simultaneous', 'ygig']);
export type PartnerStyle = z.infer<typeof partnerStyleSchema>;

export const loggedWeightEntrySchema = z
  .object({
    kg: z.number().min(2).max(64).nullable(),
    isDoubleKb: z.boolean(),
  })
  .strict();
export type LoggedWeightEntry = z.infer<typeof loggedWeightEntrySchema>;

export const workoutLogParticipantInputSchema = z
  .object({
    profileId: z.string().min(1).max(64),
    weights: z.record(z.string().max(64), loggedWeightEntrySchema).default({}),
    perceivedEffort: z.number().int().min(1).max(5).nullable().optional(),
  })
  .strict();
export type WorkoutLogParticipantInput = z.infer<typeof workoutLogParticipantInputSchema>;

export const workoutLogSummarySchema = z
  .object({
    exerciseIds: z.array(z.string().max(64)).max(60).default([]),
    primaryMuscles: z.array(z.string().max(40)).max(20).default([]),
    blockCount: z.number().int().min(0).max(30).default(1),
    totalRounds: z.number().int().min(0).max(200).default(1),
    partnerStyle: partnerStyleSchema.optional(),
  })
  .strict();
export type WorkoutLogSummary = z.infer<typeof workoutLogSummarySchema>;

export const createWorkoutLogInputSchema = z
  .object({
    id: z.string().trim().min(8).max(64).optional(),
    workoutId: z.string().min(1).max(64).nullable().optional(),
    title: z.string().trim().min(1).max(120),
    mode: trainingAudienceSchema,
    startedAt: z.number().int().min(0),
    finishedAt: z.number().int().min(0),
    durationSec: z.number().int().min(1).max(86400),
    summary: workoutLogSummarySchema.default(() => ({
      exerciseIds: [],
      primaryMuscles: [],
      blockCount: 1,
      totalRounds: 1,
    })),
    notes: z.string().trim().max(400).default(''),
    participants: z.array(workoutLogParticipantInputSchema).min(1).max(4),
  })
  .strict();
export type CreateWorkoutLogInput = z.infer<typeof createWorkoutLogInputSchema>;

export const updateWorkoutLogInputSchema = z
  .object({
    notes: z.string().trim().max(400).optional(),
    participants: z.array(workoutLogParticipantInputSchema).min(1).max(4).optional(),
  })
  .strict();
export type UpdateWorkoutLogInput = z.infer<typeof updateWorkoutLogInputSchema>;

export const workoutLogParticipantDtoSchema = z.object({
  profileId: z.string(),
  displayName: z.string(),
  weights: z.record(z.string(), loggedWeightEntrySchema),
  perceivedEffort: z.number().int().min(1).max(5).nullable(),
});
export type WorkoutLogParticipantDto = z.infer<typeof workoutLogParticipantDtoSchema>;

export const workoutLogDtoSchema = z.object({
  id: z.string(),
  workoutId: z.string().nullable(),
  title: z.string(),
  mode: trainingAudienceSchema,
  startedAt: z.number().int(),
  finishedAt: z.number().int(),
  durationSec: z.number().int(),
  summary: workoutLogSummarySchema,
  notes: z.string(),
  participants: z.array(workoutLogParticipantDtoSchema),
});
export type WorkoutLogDto = z.infer<typeof workoutLogDtoSchema>;

export function formatWeightLabel(weightKg: number | null, isDoubleKb: boolean): string {
  if (weightKg === null || weightKg <= 0) {
    return 'Körpergewicht';
  }
  return isDoubleKb ? `2×${weightKg} kg` : `${weightKg} kg`;
}
