import { z } from 'zod';

export const themePreferenceSchema = z.enum(['light', 'dark', 'system']);
export type ThemePreference = z.infer<typeof themePreferenceSchema>;

export const audioModeSchema = z.enum(['tones', 'tones_and_voice', 'mute']);
export type AudioMode = z.infer<typeof audioModeSchema>;

export const exerciseCategorySchema = z.enum(['kettlebell', 'stretching', 'yoga', 'warmup']);
export type ExerciseCategory = z.infer<typeof exerciseCategorySchema>;

export const blockTypeSchema = z.enum(['interval', 'emom', 'hold', 'free', 'amrap', 'circuit']);
export type BlockType = z.infer<typeof blockTypeSchema>;

export const unilateralModeSchema = z.enum(['sequential_sides', 'alternate_rounds']);
export type UnilateralMode = z.infer<typeof unilateralModeSchema>;

export const trainingAudienceSchema = z.enum(['solo', 'partner']);
export type TrainingAudience = z.infer<typeof trainingAudienceSchema>;

export const KETTLEBELL_WEIGHT_STEPS = [
  4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32,
] as const;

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
  difficulty: z.enum(['easy', 'medium', 'hard']),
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

export function formatWeightLabel(weightKg: number | null, isDoubleKb: boolean): string {
  if (weightKg === null || weightKg <= 0) {
    return 'Körpergewicht';
  }
  return isDoubleKb ? `2×${weightKg} kg` : `${weightKg} kg`;
}
