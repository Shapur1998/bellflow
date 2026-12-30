import { integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const authAccounts = sqliteTable('auth_accounts', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  accountId: text('account_id')
    .notNull()
    .references(() => authAccounts.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: integer('expires_at').notNull(),
  lastTouchedAt: integer('last_touched_at').notNull(),
  userAgent: text('user_agent').notNull().default(''),
  createdAt: integer('created_at').notNull(),
});

export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  displayName: text('display_name').notNull(),
  themePreference: text('theme_preference').notNull().default('system'),
  audioMode: text('audio_mode').notNull().default('tones'),
  createdAt: integer('created_at').notNull(),
});

export const exercises = sqliteTable('exercises', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  nameDe: text('name_de').notNull(),
  shortCue: text('short_cue').notNull(),
  category: text('category').notNull(),
  difficulty: text('difficulty').notNull().default('medium'),
  isUnilateral: integer('is_unilateral', { mode: 'boolean' }).notNull().default(false),
  primaryMusclesJson: text('primary_muscles_json').notNull(),
  secondaryMusclesJson: text('secondary_muscles_json').notNull(),
  whyGood: text('why_good').notNull(),
  instructionsJson: text('instructions_json').notNull(),
  mediaUrl: text('media_url'),
  isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
});

export const profileExerciseWeights = sqliteTable(
  'profile_exercise_weights',
  {
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    defaultWeightKg: real('default_weight_kg'),
    isDoubleKb: integer('is_double_kb', { mode: 'boolean' }).notNull().default(false),
    notes: text('notes').notNull().default(''),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.profileId, table.exerciseId] })],
);

export const workouts = sqliteTable('workouts', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  isPreset: integer('is_preset', { mode: 'boolean' }).notNull().default(false),
  isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const workoutBlocks = sqliteTable('workout_blocks', {
  id: text('id').primaryKey(),
  workoutId: text('workout_id')
    .notNull()
    .references(() => workouts.id, { onDelete: 'cascade' }),
  orderIndex: integer('order_index').notNull(),
  title: text('title').notNull(),
  blockType: text('block_type').notNull(),
  rounds: integer('rounds').notNull().default(3),
  workSec: integer('work_sec').notNull().default(40),
  restSec: integer('rest_sec').notNull().default(20),
  roundRestSec: integer('round_rest_sec').notNull().default(0),
  switchSec: integer('switch_sec').notNull().default(5),
  unilateralMode: text('unilateral_mode').notNull().default('sequential_sides'),
  totalSec: integer('total_sec'),
});

export const workoutBlockExercises = sqliteTable('workout_block_exercises', {
  id: text('id').primaryKey(),
  blockId: text('block_id')
    .notNull()
    .references(() => workoutBlocks.id, { onDelete: 'cascade' }),
  orderIndex: integer('order_index').notNull(),
  exerciseId: text('exercise_id')
    .notNull()
    .references(() => exercises.id, { onDelete: 'cascade' }),
  notes: text('notes').notNull().default(''),
});

export const workoutLogs = sqliteTable('workout_logs', {
  id: text('id').primaryKey(),
  workoutId: text('workout_id').references(() => workouts.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  mode: text('mode').notNull().default('solo'),
  startedAt: integer('started_at').notNull(),
  finishedAt: integer('finished_at').notNull(),
  durationSec: integer('duration_sec').notNull(),
  summaryJson: text('summary_json').notNull().default('{}'),
  notes: text('notes').notNull().default(''),
});

export const workoutLogParticipants = sqliteTable(
  'workout_log_participants',
  {
    logId: text('log_id')
      .notNull()
      .references(() => workoutLogs.id, { onDelete: 'cascade' }),
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    weightsJson: text('weights_json').notNull().default('{}'),
    perceivedEffort: integer('perceived_effort'),
  },
  (table) => [primaryKey({ columns: [table.logId, table.profileId] })],
);
