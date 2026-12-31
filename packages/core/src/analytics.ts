import {
  MUSCLE_IDS,
  MUSCLE_LABELS_DE,
  type ExerciseDto,
  type MuscleId,
  type WorkoutDto,
  type WorkoutLogDto,
} from './schemas.js';

export type HeatmapLevel = 0 | 1 | 2 | 3;

export interface LoadedMuscleEntry {
  muscleId: MuscleId;
  labelDe: string;
  score: number;
  level: HeatmapLevel;
}

export interface WeeklyMuscleHeatmapResult {
  scores: Record<MuscleId, number>;
  levels: Record<MuscleId, HeatmapLevel>;
  sessionsCount: number;
  totalMinutes: number;
  hardSessionsRecentCount: number;
  topLoadedMuscles: LoadedMuscleEntry[];
  freshStrengthMuscles: MuscleId[];
}

export interface WorkoutRecommendation {
  workout: WorkoutDto;
  reasonDe: string;
  targetFreshLabelsDe: string[];
  isRecovery: boolean;
}

export interface CalendarDayCell {
  dateKey: string;
  dayOfMonth: number;
  logs: WorkoutLogDto[];
  totalMinutes: number;
  hasStrength: boolean;
  hasCalm: boolean;
  isToday: boolean;
}

export interface StreakAndCalendarResult {
  currentDayStreak: number;
  currentWeekStreak: number;
  totalSessions: number;
  totalMinutes: number;
  thisWeekSessions: number;
  thisWeekMinutes: number;
  thisMonthSessions: number;
  thisMonthMinutes: number;
  /** Leading nulls align day 1 onto a Monday-first (0=Mon..6=Sun) 7-column grid */
  calendarCells: Array<CalendarDayCell | null>;
  trainedDateKeys: string[];
}

export interface WeightHistoryPoint {
  logId: string;
  dateMs: number;
  kg: number;
  isDoubleKb: boolean;
  rpe: number | null;
}

export interface ExerciseWeightProgress {
  exerciseId: string;
  nameDe: string;
  currentKg: number;
  currentIsDoubleKb: boolean;
  firstKg: number;
  maxKg: number;
  deltaKg: number;
  sessionCount: number;
  lastLoggedAt: number;
  suggestLevelUp: boolean;
  history: WeightHistoryPoint[];
}

const STRENGTH_FOCUS_MUSCLES: readonly MuscleId[] = [
  'glutes',
  'hamstrings',
  'quads',
  'core',
  'upper_back',
  'lats',
  'shoulders',
  'chest',
  'arms',
];

const VALID_MUSCLE_SET = new Set<string>(MUSCLE_IDS);

export function toLocalDateKey(timestampMs: number): string {
  const d = new Date(timestampMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function startOfLocalDayMs(timestampMs: number): number {
  const d = new Date(timestampMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function startOfIsoWeekMs(timestampMs: number): number {
  const d = new Date(timestampMs);
  const localMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayOfWeek = localMidnight.getDay(); // 0=Sun, 1=Mon..6=Sat
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  localMidnight.setDate(localMidnight.getDate() - diffToMonday);
  return localMidnight.getTime();
}

export function filterLogsForProfile(
  logs: WorkoutLogDto[],
  profileId?: string | null,
): WorkoutLogDto[] {
  if (!profileId) return logs;
  return logs.filter((log) => log.participants.some((p) => p.profileId === profileId));
}

function isLogCalmOnly(
  log: WorkoutLogDto,
  exerciseById: Map<string, ExerciseDto>,
): boolean {
  const ids = log.summary.exerciseIds;
  if (ids.length === 0) {
    return /dehn|yoga|stretch|cooldown|flow|entspann/i.test(log.title);
  }
  const resolved = ids
    .map((id) => exerciseById.get(id))
    .filter((ex): ex is ExerciseDto => Boolean(ex));
  if (resolved.length === 0) {
    return /dehn|yoga|stretch|cooldown|flow|entspann/i.test(log.title);
  }
  return resolved.every((ex) => ex.category === 'stretching' || ex.category === 'yoga');
}

function scoreToLevel(score: number): HeatmapLevel {
  if (score <= 0.01) return 0;
  if (score < 4) return 1;
  if (score < 9) return 2;
  return 3;
}

export function computeWeeklyMuscleHeatmap(
  logs: WorkoutLogDto[],
  allExercises: ExerciseDto[],
  options: {
    profileId?: string | null;
    nowMs?: number;
    windowDays?: number;
  } = {},
): WeeklyMuscleHeatmapResult {
  const nowMs = options.nowMs ?? Date.now();
  const windowDays = Math.max(1, Math.round(options.windowDays ?? 7));
  const cutoffMs = nowMs - windowDays * 86_400_000;
  const recentHardCutoffMs = nowMs - 4 * 86_400_000;

  const exerciseById = new Map<string, ExerciseDto>(allExercises.map((ex) => [ex.id, ex]));
  const scopedLogs = filterLogsForProfile(logs, options.profileId).filter(
    (log) => log.finishedAt >= cutoffMs && log.finishedAt <= nowMs + 60_000,
  );

  const scores = Object.fromEntries(MUSCLE_IDS.map((m) => [m, 0])) as Record<MuscleId, number>;
  let totalSec = 0;
  let hardSessionsRecentCount = 0;

  for (const log of scopedLogs) {
    totalSec += Math.max(0, log.durationSec);
    const calmOnly = isLogCalmOnly(log, exerciseById);

    if (!calmOnly && log.finishedAt >= recentHardCutoffMs && log.durationSec >= 480) {
      hardSessionsRecentCount += 1;
    }

    // Duration scaling keeps 20-25 min Kracher sessions heavier than 5-min quick practices
    const durationFactor = Math.max(0.6, Math.min(2.0, log.durationSec / 900));
    const categoryMultiplier = calmOnly ? 0.35 : 1.0;

    if (log.summary.exerciseIds.length > 0) {
      const seenExerciseIds = new Set<string>();
      for (const exId of log.summary.exerciseIds) {
        if (seenExerciseIds.has(exId)) continue;
        seenExerciseIds.add(exId);
        const ex = exerciseById.get(exId);
        if (!ex) continue;

        const exWeight =
          ex.category === 'stretching' || ex.category === 'yoga'
            ? 0.35
            : ex.category === 'warmup'
              ? 0.5
              : 1.0;

        for (const m of ex.primaryMuscles) {
          if (VALID_MUSCLE_SET.has(m)) {
            scores[m as MuscleId] += 2 * exWeight * durationFactor;
          }
        }
        for (const m of ex.secondaryMuscles) {
          if (VALID_MUSCLE_SET.has(m)) {
            scores[m as MuscleId] += 0.8 * exWeight * durationFactor;
          }
        }
      }
    } else {
      for (const m of log.summary.primaryMuscles) {
        if (VALID_MUSCLE_SET.has(m)) {
          scores[m as MuscleId] += 2.5 * categoryMultiplier * durationFactor;
        }
      }
    }
  }

  const levels = Object.fromEntries(
    MUSCLE_IDS.map((m) => [m, scoreToLevel(scores[m])]),
  ) as Record<MuscleId, HeatmapLevel>;

  const topLoadedMuscles: LoadedMuscleEntry[] = MUSCLE_IDS.map((muscleId) => ({
    muscleId,
    labelDe: MUSCLE_LABELS_DE[muscleId] ?? muscleId,
    score: Math.round(scores[muscleId] * 10) / 10,
    level: levels[muscleId],
  }))
    .filter((entry) => entry.level > 0)
    .sort((a, b) => b.score - a.score || a.muscleId.localeCompare(b.muscleId));

  const freshStrengthMuscles = STRENGTH_FOCUS_MUSCLES.filter((m) => levels[m] <= 1).sort(
    (a, b) => scores[a] - scores[b] || a.localeCompare(b),
  );

  return {
    scores,
    levels,
    sessionsCount: scopedLogs.length,
    totalMinutes: Math.round(totalSec / 60),
    hardSessionsRecentCount,
    topLoadedMuscles,
    freshStrengthMuscles,
  };
}

function isWorkoutCalmOnly(workout: WorkoutDto): boolean {
  return workout.blocks.length > 0 && workout.blocks.every((b) => b.blockType === 'hold');
}

export function recommendNextWorkout(
  workouts: WorkoutDto[],
  heatmap: WeeklyMuscleHeatmapResult,
  recentLogs: WorkoutLogDto[],
  options: { profileId?: string | null } = {},
): WorkoutRecommendation | null {
  if (workouts.length === 0) return null;

  const scopedLogs = filterLogsForProfile(recentLogs, options.profileId);
  const lastLog = scopedLogs[0] ?? null;

  const highLoadedStrengthCount = STRENGTH_FOCUS_MUSCLES.filter(
    (m) => heatmap.levels[m] >= 2,
  ).length;

  // Suggest a calming mobility/yoga session if recent training load is very high across the body
  const needsRecovery =
    heatmap.hardSessionsRecentCount >= 3 && highLoadedStrengthCount >= 6;

  if (needsRecovery) {
    const calmWorkouts = workouts.filter((w) => isWorkoutCalmOnly(w));
    if (calmWorkouts.length > 0) {
      const picked =
        calmWorkouts.find((w) => w.id !== lastLog?.workoutId) ?? calmWorkouts[0]!;
      const topLabels = heatmap.topLoadedMuscles.slice(0, 2).map((m) => m.labelDe);
      return {
        workout: picked,
        reasonDe:
          topLabels.length > 0
            ? `Starke Trainingswoche (${topLabels.join(' & ')} hoch belastet) — heute tut aktive Regeneration gut.`
            : 'Starke Trainingswoche — heute tut aktive Regeneration & Mobilisation richtig gut.',
        targetFreshLabelsDe: topLabels,
        isRecovery: true,
      };
    }
  }

  const strengthWorkouts = workouts.filter((w) => !isWorkoutCalmOnly(w));
  const pool = strengthWorkouts.length > 0 ? strengthWorkouts : workouts;

  const scored = pool.map((workout, idx) => {
    const primarySet = new Set<MuscleId>();
    for (const blk of workout.blocks) {
      if (blk.blockType === 'hold') continue;
      for (const ex of blk.exercises) {
        for (const m of ex.primaryMuscles) {
          if (VALID_MUSCLE_SET.has(m)) {
            primarySet.add(m as MuscleId);
          }
        }
      }
    }

    const muscles = Array.from(primarySet);
    let score = 0;
    const freshHits: MuscleId[] = [];

    for (const m of muscles) {
      const lvl = heatmap.levels[m];
      if (lvl === 0) {
        score += 4;
        freshHits.push(m);
      } else if (lvl === 1) {
        score += 1.5;
        freshHits.push(m);
      } else if (lvl === 2) {
        score -= 2.5;
      } else {
        score -= 5;
      }
    }

    // Normalize slightly so mega full-body workouts don't blindly win only by having more exercises
    if (muscles.length > 0) {
      score = score / Math.sqrt(muscles.length);
    }

    if (lastLog?.workoutId && lastLog.workoutId === workout.id) {
      score -= 6;
    }

    if (workout.isFavorite && heatmap.sessionsCount === 0) {
      score += 1.2;
    }

    return { workout, score, freshHits, idx };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  const best = scored[0];
  if (!best) return null;

  const targetFreshLabelsDe = best.freshHits
    .slice(0, 3)
    .map((m) => MUSCLE_LABELS_DE[m] ?? m);

  let reasonDe: string;
  if (heatmap.sessionsCount === 0) {
    reasonDe = 'Alles ist frisch — idealer Einstieg für deine erste Einheit diese Woche!';
  } else if (targetFreshLabelsDe.length > 0 && heatmap.topLoadedMuscles.length > 0) {
    const busyLabel = heatmap.topLoadedMuscles[0]!.labelDe;
    reasonDe = `${targetFreshLabelsDe.slice(0, 2).join(' & ')} sind noch frisch — super Ausgleich nach ${busyLabel}.`;
  } else if (targetFreshLabelsDe.length > 0) {
    reasonDe = `Trifft gezielt ${targetFreshLabelsDe.slice(0, 2).join(' & ')} für eine ausgewogene Woche.`;
  } else {
    reasonDe = 'Starke Abwechslung für deinen nächsten Trainingstag.';
  }

  return {
    workout: best.workout,
    reasonDe,
    targetFreshLabelsDe,
    isRecovery: false,
  };
}

export function computeStreakAndCalendar(
  logs: WorkoutLogDto[],
  allExercises: ExerciseDto[],
  options: {
    profileId?: string | null;
    year: number;
    monthIndex: number; // 0-11
    nowMs?: number;
  },
): StreakAndCalendarResult {
  const nowMs = options.nowMs ?? Date.now();
  const exerciseById = new Map<string, ExerciseDto>(allExercises.map((ex) => [ex.id, ex]));
  const scopedLogs = filterLogsForProfile(logs, options.profileId);

  const logsByDateKey = new Map<string, WorkoutLogDto[]>();
  const trainedDayStarts = new Set<number>();
  const trainedWeekStarts = new Set<number>();

  let totalSec = 0;
  const currentWeekStart = startOfIsoWeekMs(nowMs);
  let thisWeekSessions = 0;
  let thisWeekSec = 0;

  for (const log of scopedLogs) {
    totalSec += Math.max(0, log.durationSec);
    const key = toLocalDateKey(log.finishedAt);
    const list = logsByDateKey.get(key);
    if (list) list.push(log);
    else logsByDateKey.set(key, [log]);

    trainedDayStarts.add(startOfLocalDayMs(log.finishedAt));
    const wkStart = startOfIsoWeekMs(log.finishedAt);
    trainedWeekStarts.add(wkStart);

    if (wkStart === currentWeekStart) {
      thisWeekSessions += 1;
      thisWeekSec += Math.max(0, log.durationSec);
    }
  }

  // Day streak (forgiving: if today isn't trained yet, count backwards from yesterday)
  const todayStart = startOfLocalDayMs(nowMs);
  const yesterdayStart = startOfLocalDayMs(todayStart - 12 * 3_600_000);
  let currentDayStreak = 0;
  let cursorDayMs = trainedDayStarts.has(todayStart)
    ? todayStart
    : trainedDayStarts.has(yesterdayStart)
      ? yesterdayStart
      : -1;

  while (cursorDayMs > 0 && trainedDayStarts.has(cursorDayMs)) {
    currentDayStreak += 1;
    // Step back safely across DST transitions using local date arithmetic
    const d = new Date(cursorDayMs);
    d.setDate(d.getDate() - 1);
    cursorDayMs = d.getTime();
  }

  // Week streak (forgiving: if current week has no session yet, count backwards from previous week)
  const prevWeekDate = new Date(currentWeekStart);
  prevWeekDate.setDate(prevWeekDate.getDate() - 7);
  const prevWeekStart = prevWeekDate.getTime();

  let currentWeekStreak = 0;
  let cursorWeekMs = trainedWeekStarts.has(currentWeekStart)
    ? currentWeekStart
    : trainedWeekStarts.has(prevWeekStart)
      ? prevWeekStart
      : -1;

  while (cursorWeekMs > 0 && trainedWeekStarts.has(cursorWeekMs)) {
    currentWeekStreak += 1;
    const d = new Date(cursorWeekMs);
    d.setDate(d.getDate() - 7);
    cursorWeekMs = d.getTime();
  }

  // Build Monday-first monthly calendar grid
  const firstDayOfMonth = new Date(options.year, options.monthIndex, 1);
  const daysInMonth = new Date(options.year, options.monthIndex + 1, 0).getDate();
  const jsWeekday = firstDayOfMonth.getDay(); // 0=Sun..6=Sat
  const leadingEmpty = jsWeekday === 0 ? 6 : jsWeekday - 1;

  const todayKey = toLocalDateKey(nowMs);
  const calendarCells: Array<CalendarDayCell | null> = [];
  for (let i = 0; i < leadingEmpty; i++) {
    calendarCells.push(null);
  }

  let thisMonthSessions = 0;
  let thisMonthSec = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const cellDate = new Date(options.year, options.monthIndex, day);
    const dateKey = toLocalDateKey(cellDate.getTime());
    const dayLogs = logsByDateKey.get(dateKey) ?? [];
    const daySec = dayLogs.reduce((acc, l) => acc + Math.max(0, l.durationSec), 0);
    thisMonthSessions += dayLogs.length;
    thisMonthSec += daySec;

    let hasStrength = false;
    let hasCalm = false;
    for (const l of dayLogs) {
      if (isLogCalmOnly(l, exerciseById)) hasCalm = true;
      else hasStrength = true;
    }

    calendarCells.push({
      dateKey,
      dayOfMonth: day,
      logs: dayLogs,
      totalMinutes: Math.round(daySec / 60),
      hasStrength,
      hasCalm,
      isToday: dateKey === todayKey,
    });
  }

  return {
    currentDayStreak,
    currentWeekStreak,
    totalSessions: scopedLogs.length,
    totalMinutes: Math.round(totalSec / 60),
    thisWeekSessions,
    thisWeekMinutes: Math.round(thisWeekSec / 60),
    thisMonthSessions,
    thisMonthMinutes: Math.round(thisMonthSec / 60),
    calendarCells,
    trainedDateKeys: Array.from(logsByDateKey.keys()).sort(),
  };
}

export function computeWeightProgression(
  logs: WorkoutLogDto[],
  allExercises: ExerciseDto[],
  profileId: string,
): ExerciseWeightProgress[] {
  const exerciseById = new Map<string, ExerciseDto>(allExercises.map((ex) => [ex.id, ex]));

  // Sort oldest -> newest so progression deltas & sparklines run left to right
  const chronological = [...logs]
    .filter((log) => log.participants.some((p) => p.profileId === profileId))
    .sort((a, b) => a.finishedAt - b.finishedAt);

  const historyByEx = new Map<string, WeightHistoryPoint[]>();

  for (const log of chronological) {
    const participant = log.participants.find((p) => p.profileId === profileId);
    if (!participant) continue;
    for (const [exerciseId, entry] of Object.entries(participant.weights)) {
      if (entry.kg === null || !Number.isFinite(entry.kg)) continue;
      const point: WeightHistoryPoint = {
        logId: log.id,
        dateMs: log.finishedAt,
        kg: entry.kg,
        isDoubleKb: Boolean(entry.isDoubleKb),
        rpe: participant.perceivedEffort ?? null,
      };
      const list = historyByEx.get(exerciseId);
      if (list) list.push(point);
      else historyByEx.set(exerciseId, [point]);
    }
  }

  const results: ExerciseWeightProgress[] = [];

  for (const [exerciseId, history] of historyByEx.entries()) {
    if (history.length === 0) continue;
    const first = history[0]!;
    const latest = history[history.length - 1]!;
    const effective = (pt: WeightHistoryPoint) => (pt.isDoubleKb ? pt.kg * 2 : pt.kg);
    const maxKg = history.reduce((m, pt) => Math.max(m, pt.kg), latest.kg);
    const deltaKg = Math.round((effective(latest) - effective(first)) * 10) / 10;

    // Suggest stepping up weight when the last 2+ sessions at the same load felt easy (RPE <= 2)
    let suggestLevelUp = false;
    if (history.length >= 2) {
      const lastTwo = history.slice(-2);
      const sameLoad =
        lastTwo[0]!.kg === lastTwo[1]!.kg &&
        lastTwo[0]!.isDoubleKb === lastTwo[1]!.isDoubleKb;
      const bothEasy = lastTwo.every((pt) => pt.rpe !== null && pt.rpe <= 2);
      if (sameLoad && bothEasy) {
        suggestLevelUp = true;
      }
    }

    const ex = exerciseById.get(exerciseId);
    results.push({
      exerciseId,
      nameDe: ex?.nameDe ?? exerciseId,
      currentKg: latest.kg,
      currentIsDoubleKb: latest.isDoubleKb,
      firstKg: first.kg,
      maxKg,
      deltaKg,
      sessionCount: history.length,
      lastLoggedAt: latest.dateMs,
      suggestLevelUp,
      history: history.slice(-10),
    });
  }

  results.sort(
    (a, b) =>
      b.lastLoggedAt - a.lastLoggedAt ||
      b.sessionCount - a.sessionCount ||
      a.nameDe.localeCompare(b.nameDe),
  );

  return results;
}
