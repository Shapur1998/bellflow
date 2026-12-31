import {
  MUSCLE_LABELS_DE,
  computeStreakAndCalendar,
  computeWeeklyMuscleHeatmap,
  computeWeightProgression,
  filterLogsForProfile,
  formatClockMs,
  formatWeightLabel,
  recommendNextWorkout,
  toLocalDateKey,
  type ExerciseDto,
  type MuscleId,
  type ProfileDto,
  type TimelineBlockInput,
  type UpdateWorkoutLogInput,
  type WorkoutDto,
  type WorkoutLogDto,
} from '@bellflow/core';
import {
  Activity,
  Award,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Dumbbell,
  Flame,
  Play,
  Sparkles,
  Trash2,
  TrendingUp,
  User,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AnatomicalMuscleMap } from '../catalog/AnatomicalMuscleMap';
import type { ActiveAudience } from '../player/WorkoutPlayer';
import { workoutDurationLabel, workoutToTimelineBlocks } from '../workouts/workoutUtils';

export interface HistoryViewProps {
  profiles: ProfileDto[];
  exercises: ExerciseDto[];
  workouts: WorkoutDto[];
  logs: WorkoutLogDto[];
  audience: ActiveAudience;
  onAudienceChange: (next: ActiveAudience) => void;
  onStartWorkout: (title: string, blocks: TimelineBlockInput[], workoutId?: string) => void;
  onUpdateLog: (logId: string, patch: UpdateWorkoutLogInput) => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
}

const WEEKDAY_SHORT_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const;

const MONTH_NAMES_DE = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
] as const;

const RPE_SHORT = [
  { value: 1, label: '1' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 4, label: '4' },
  { value: 5, label: '5' },
] as const;

function formatFullDateTimeDe(ms: number): string {
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} · ${hh}:${min}`;
}

function formatTotalHours(minutes: number): string {
  if (minutes < 60) return `${minutes} Min`;
  const hrs = Math.round((minutes / 60) * 10) / 10;
  return `${String(hrs).replace('.', ',')} Std`;
}

export function HistoryView({
  profiles,
  exercises,
  workouts,
  logs,
  audience,
  onAudienceChange,
  onStartWorkout,
  onUpdateLog,
  onDeleteLog,
}: HistoryViewProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [selectedHeatmapMuscle, setSelectedHeatmapMuscle] = useState<MuscleId | null>(null);
  const [progressProfileId, setProgressProfileId] = useState<string>(profiles[0]?.id ?? '');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [draftNotesByLog, setDraftNotesByLog] = useState<Record<string, string>>({});
  const [savingLogId, setSavingLogId] = useState<string | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const scopedProfileId = audience.mode === 'solo' ? audience.profileId : null;

  const activeProgressProfileId =
    audience.mode === 'solo'
      ? audience.profileId
      : profiles.some((p) => p.id === progressProfileId)
        ? progressProfileId
        : (profiles[0]?.id ?? '');

  const exerciseById = useMemo(
    () => new Map<string, ExerciseDto>(exercises.map((e) => [e.id, e])),
    [exercises],
  );

  const heatmap = useMemo(
    () => computeWeeklyMuscleHeatmap(logs, exercises, { profileId: scopedProfileId }),
    [logs, exercises, scopedProfileId],
  );

  const recommendation = useMemo(
    () => recommendNextWorkout(workouts, heatmap, logs, { profileId: scopedProfileId }),
    [workouts, heatmap, logs, scopedProfileId],
  );

  const calendarStats = useMemo(
    () =>
      computeStreakAndCalendar(logs, exercises, {
        profileId: scopedProfileId,
        year: viewYear,
        monthIndex: viewMonth,
      }),
    [logs, exercises, scopedProfileId, viewYear, viewMonth],
  );

  const weightProgression = useMemo(
    () =>
      activeProgressProfileId
        ? computeWeightProgression(logs, exercises, activeProgressProfileId)
        : [],
    [logs, exercises, activeProgressProfileId],
  );

  const scopedLogs = useMemo(
    () => filterLogsForProfile(logs, scopedProfileId),
    [logs, scopedProfileId],
  );

  const visibleLogs = useMemo(() => {
    if (selectedDateKey) {
      return scopedLogs.filter((l) => toLocalDateKey(l.finishedAt) === selectedDateKey);
    }
    return scopedLogs.slice(0, 20);
  }, [scopedLogs, selectedDateKey]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setSelectedDateKey(null);
  };

  const handleToggleExpand = (log: WorkoutLogDto) => {
    if (expandedLogId === log.id) {
      setExpandedLogId(null);
      return;
    }
    setExpandedLogId(log.id);
    setDraftNotesByLog((prev) =>
      prev[log.id] !== undefined ? prev : { ...prev, [log.id]: log.notes },
    );
  };

  const handleUpdateRpe = async (log: WorkoutLogDto, profileId: string, rpe: number) => {
    if (savingLogId === log.id) return;
    setSavingLogId(log.id);
    try {
      const nextParticipants = log.participants.map((p) => ({
        profileId: p.profileId,
        weights: p.weights,
        perceivedEffort:
          p.profileId === profileId ? (p.perceivedEffort === rpe ? null : rpe) : p.perceivedEffort,
      }));
      await onUpdateLog(log.id, { participants: nextParticipants });
    } finally {
      setSavingLogId(null);
    }
  };

  const handleSaveNotes = async (log: WorkoutLogDto) => {
    if (savingLogId === log.id) return;
    const nextNotes = (draftNotesByLog[log.id] ?? log.notes).trim();
    setSavingLogId(log.id);
    try {
      await onUpdateLog(log.id, { notes: nextNotes });
      setSavedNoticeId(log.id);
      window.setTimeout(() => {
        setSavedNoticeId((cur) => (cur === log.id ? null : cur));
      }, 1800);
    } finally {
      setSavingLogId(null);
    }
  };

  const handleConfirmDelete = async (logId: string) => {
    if (deletingId === logId) return;
    setDeletingId(logId);
    try {
      await onDeleteLog(logId);
      setConfirmDeleteId(null);
      if (expandedLogId === logId) setExpandedLogId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const isCurrentMonth =
    viewYear === now.getFullYear() && viewMonth === now.getMonth();

  return (
    <div className="space-y-6">
      {/* Header + 1-Tap Profile Scope Switch */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 px-1">
        <div>
          <p className="micro-label">Statistik &amp; Muskel-Balance</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-wide mt-0.5">
            Verlauf &amp; Heatmap
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:min-w-[320px]">
          {profiles.map((prof) => {
            const active = audience.mode === 'solo' && audience.profileId === prof.id;
            return (
              <button
                key={prof.id}
                type="button"
                onClick={() => onAudienceChange({ mode: 'solo', profileId: prof.id })}
                className="h-10 px-3 rounded-xl text-xs sm:text-sm font-semibold bf-tactile border inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  background: active
                    ? 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))'
                    : 'var(--surface-subtle)',
                  borderColor: active ? 'transparent' : 'var(--hairline)',
                  color: active ? '#FFFFFF' : 'var(--text-primary)',
                }}
              >
                <User size={14} />
                <span className="truncate">{prof.displayName}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onAudienceChange({ mode: 'partner' })}
            className="h-10 px-3 rounded-xl text-xs sm:text-sm font-semibold bf-tactile border inline-flex items-center justify-center gap-1.5 cursor-pointer"
            style={{
              background:
                audience.mode === 'partner'
                  ? 'linear-gradient(135deg, var(--phase-stretch-from), var(--phase-stretch-to))'
                  : 'var(--surface-subtle)',
              borderColor: audience.mode === 'partner' ? 'transparent' : 'var(--hairline)',
              color: audience.mode === 'partner' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            <Users size={14} />
            <span>Alle</span>
          </button>
        </div>
      </div>

      {/* 4 KPI / Streak Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bf-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between">
            <span className="micro-label">Wochen-Streak</span>
            <Flame size={16} style={{ color: 'var(--phase-work-from)' }} />
          </div>
          <div className="font-display text-3xl sm:text-4xl font-bold tracking-wide">
            {calendarStats.currentWeekStreak}{' '}
            <span className="text-base font-sans font-medium text-[var(--text-secondary)]">
              {calendarStats.currentWeekStreak === 1 ? 'Woche' : 'Wochen'}
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">in Folge aktiv</p>
        </div>

        <div className="bf-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between">
            <span className="micro-label">Tages-Streak</span>
            <Award size={16} style={{ color: 'var(--phase-switch-from)' }} />
          </div>
          <div className="font-display text-3xl sm:text-4xl font-bold tracking-wide">
            {calendarStats.currentDayStreak}{' '}
            <span className="text-base font-sans font-medium text-[var(--text-secondary)]">
              {calendarStats.currentDayStreak === 1 ? 'Tag' : 'Tage'}
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">am Stück trainiert</p>
        </div>

        <div className="bf-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between">
            <span className="micro-label">Diese Woche</span>
            <Activity size={16} style={{ color: 'var(--phase-stretch-from)' }} />
          </div>
          <div className="font-display text-3xl sm:text-4xl font-bold tracking-wide">
            {calendarStats.thisWeekSessions}{' '}
            <span className="text-base font-sans font-medium text-[var(--text-secondary)]">
              {calendarStats.thisWeekSessions === 1 ? 'Einheit' : 'Einheiten'}
            </span>
          </div>
          <p className="font-mono-num text-[11px] text-[var(--text-muted)]">
            {calendarStats.thisWeekMinutes} Min trainiert
          </p>
        </div>

        <div className="bf-card rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between">
            <span className="micro-label">Gesamt</span>
            <Clock size={16} style={{ color: 'var(--phase-rest-from)' }} />
          </div>
          <div className="font-display text-3xl sm:text-4xl font-bold tracking-wide">
            {calendarStats.totalSessions}{' '}
            <span className="text-base font-sans font-medium text-[var(--text-secondary)]">
              Logs
            </span>
          </div>
          <p className="font-mono-num text-[11px] text-[var(--text-muted)]">
            {formatTotalHours(calendarStats.totalMinutes)} gesamt
          </p>
        </div>
      </section>

      {/* Main 2-Column Tablet/Desktop Grid: Weekly Muscle Heatmap + Monthly Calendar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 7-Day Anatomical Muscle Heatmap + Smart Next Workout */}
        <div className="lg:col-span-6 bf-hero rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="micro-label">Letzte 7 Tage</p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-wide mt-0.5">
                Wochen-Muskel-Heatmap
              </h3>
            </div>
            <span
              className="font-mono-num text-xs font-semibold px-3 py-1 rounded-full shrink-0"
              style={{
                background: 'var(--phase-work-soft)',
                color: 'var(--phase-work-from)',
              }}
            >
              {heatmap.sessionsCount} {heatmap.sessionsCount === 1 ? 'Training' : 'Trainings'} ·{' '}
              {heatmap.totalMinutes} Min
            </span>
          </div>

          <AnatomicalMuscleMap
            heatmapLevels={heatmap.levels}
            selectedMuscle={selectedHeatmapMuscle}
            onSelectMuscle={setSelectedHeatmapMuscle}
            compact
            showCredit={false}
          />

          {/* Top loaded & fresh muscle chips */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {heatmap.topLoadedMuscles.slice(0, 4).map((entry) => (
              <span
                key={entry.muscleId}
                className="text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{
                  background:
                    entry.level === 3
                      ? 'var(--phase-work-soft)'
                      : entry.level === 2
                        ? 'var(--phase-switch-soft)'
                        : 'var(--surface-subtle)',
                  color:
                    entry.level === 3
                      ? 'var(--phase-work-from)'
                      : entry.level === 2
                        ? 'var(--phase-switch-from)'
                        : 'var(--text-secondary)',
                }}
              >
                {entry.labelDe} · {entry.level === 3 ? 'Stark' : entry.level === 2 ? 'Aktiv' : 'Leicht'}
              </span>
            ))}
            {heatmap.topLoadedMuscles.length === 0 && (
              <span className="text-xs text-[var(--text-secondary)]">
                In den letzten 7 Tagen noch keine Muskelbelastung geloggt — alle Muskeln sind frisch!
              </span>
            )}
          </div>

          {/* Smart Next Workout Recommendation */}
          {recommendation && (
            <div
              className="rounded-2xl p-4 border space-y-3"
              style={{
                background: recommendation.isRecovery
                  ? 'var(--phase-stretch-soft)'
                  : 'var(--surface-subtle)',
                borderColor: recommendation.isRecovery
                  ? 'var(--phase-stretch-from)'
                  : 'var(--hairline-strong)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                    style={{
                      color: recommendation.isRecovery
                        ? 'var(--phase-stretch-from)'
                        : 'var(--phase-work-from)',
                    }}
                  >
                    <Sparkles size={13} />
                    {recommendation.isRecovery
                      ? 'Regenerations-Tipp'
                      : 'Empfehlung für heute'}
                  </div>
                  <h4 className="font-display text-2xl font-bold tracking-wide leading-tight">
                    {recommendation.workout.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                    {recommendation.reasonDe}
                  </p>
                </div>
                <span className="font-mono-num text-xs text-[var(--text-secondary)] shrink-0 inline-flex items-center gap-1">
                  <Clock size={12} />
                  {workoutDurationLabel(recommendation.workout)}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onStartWorkout(
                    recommendation.workout.title,
                    workoutToTimelineBlocks(recommendation.workout),
                    recommendation.workout.id,
                  )
                }
                className="w-full h-11 rounded-xl text-white text-sm font-semibold bf-tactile flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  background: recommendation.isRecovery
                    ? 'linear-gradient(135deg, var(--phase-stretch-from), var(--phase-stretch-to))'
                    : 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))',
                }}
              >
                <Play size={15} fill="currentColor" />
                Empfohlenes Workout starten
              </button>
            </div>
          )}
        </div>

        {/* Right: Monthly Training Calendar */}
        <div className="lg:col-span-6 bf-card rounded-[1.75rem] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="micro-label">Trainingskalender</p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-wide mt-0.5">
                {MONTH_NAMES_DE[viewMonth]} {viewYear}
              </h3>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Vorheriger Monat"
                className="h-9 w-9 rounded-xl bf-card bf-tactile flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                disabled={isCurrentMonth}
                onClick={() => shiftMonth(1)}
                aria-label="Nächster Monat"
                className="h-9 w-9 rounded-xl bf-card bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>
              Monat: <strong className="text-[var(--text-primary)]">{calendarStats.thisMonthSessions}</strong>{' '}
              {calendarStats.thisMonthSessions === 1 ? 'Training' : 'Trainings'} (
              {calendarStats.thisMonthMinutes} Min)
            </span>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: 'var(--phase-work-from)' }}
                />
                Kraft
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: 'var(--phase-stretch-from)' }}
                />
                Flow
              </span>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAY_SHORT_DE.map((wd) => (
              <div key={wd} className="micro-label text-[10px] py-1">
                {wd}
              </div>
            ))}
          </div>

          {/* Calendar Day Grid */}
          <div className="grid grid-cols-7 gap-1.5">
            {calendarStats.calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-11 sm:h-12" />;
              }
              const hasLogs = cell.logs.length > 0;
              const isSelected = selectedDateKey === cell.dateKey;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  disabled={!hasLogs && !isSelected}
                  onClick={() =>
                    setSelectedDateKey((cur) => (cur === cell.dateKey ? null : cell.dateKey))
                  }
                  className={`h-11 sm:h-12 rounded-xl flex flex-col items-center justify-center gap-1 border transition-colors ${
                    hasLogs ? 'bf-tactile cursor-pointer' : 'cursor-default'
                  }`}
                  style={{
                    background: isSelected
                      ? 'var(--phase-work-soft)'
                      : hasLogs
                        ? 'var(--surface-subtle-hover)'
                        : 'var(--surface-subtle)',
                    borderColor: isSelected
                      ? 'var(--phase-work-from)'
                      : cell.isToday
                        ? 'var(--phase-stretch-from)'
                        : 'transparent',
                  }}
                >
                  <span
                    className={`font-mono-num text-xs sm:text-sm ${
                      cell.isToday || hasLogs
                        ? 'font-bold text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {cell.dayOfMonth}
                  </span>
                  <div className="flex items-center gap-0.5 h-1.5">
                    {cell.hasStrength && (
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ background: 'var(--phase-work-from)' }}
                      />
                    )}
                    {cell.hasCalm && (
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ background: 'var(--phase-stretch-from)' }}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedDateKey && (
            <div className="flex items-center justify-between pt-2 border-t border-[var(--hairline)] text-xs">
              <span className="text-[var(--text-secondary)]">
                Gefiltert auf <strong className="text-[var(--text-primary)]">{selectedDateKey}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSelectedDateKey(null)}
                className="inline-flex items-center gap-1 font-semibold text-[var(--phase-work-from)] cursor-pointer"
              >
                <X size={13} />
                Filter lösen
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Weight Progression Section */}
      <section className="bf-card rounded-[1.75rem] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--phase-work-soft)', color: 'var(--phase-work-from)' }}
            >
              <TrendingUp size={18} />
            </div>
            <div>
              <p className="micro-label">Kraftentwicklung</p>
              <h3 className="font-display text-2xl font-bold tracking-wide leading-tight">
                Gewichts-Fortschritt
              </h3>
            </div>
          </div>

          {audience.mode === 'partner' && profiles.length > 1 && (
            <div className="flex items-center gap-1.5">
              {profiles.map((p) => {
                const active = activeProgressProfileId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setProgressProfileId(p.id)}
                    className="h-8 px-3 rounded-lg text-xs font-semibold border bf-tactile cursor-pointer"
                    style={{
                      background: active ? 'var(--phase-work-soft)' : 'var(--surface-subtle)',
                      borderColor: active ? 'var(--phase-work-from)' : 'var(--hairline)',
                      color: active ? 'var(--phase-work-from)' : 'var(--text-secondary)',
                    }}
                  >
                    {p.displayName}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {weightProgression.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)] rounded-xl bg-[var(--surface-subtle)] px-4 py-3">
            Sobald du ein Kettlebell-Workout abschließt, siehst du hier automatisch deine Gewichte
            und Fortschritte pro Übung.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {weightProgression.slice(0, 9).map((item) => {
              const maxHist = Math.max(1, ...item.history.map((h) => (h.isDoubleKb ? h.kg * 2 : h.kg)));
              return (
                <div
                  key={item.exerciseId}
                  className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--hairline)] p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-semibold text-sm truncate">{item.nameDe}</h4>
                      <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                        {item.sessionCount} {item.sessionCount === 1 ? 'Einheit' : 'Einheiten'}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-num text-base font-bold">
                        {formatWeightLabel(item.currentKg, item.currentIsDoubleKb)}
                      </div>
                      {item.deltaKg > 0 && (
                        <span
                          className="font-mono-num text-[11px] font-semibold"
                          style={{ color: 'var(--phase-stretch-from)' }}
                        >
                          +{item.deltaKg} kg
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Mini Bar Sparkline */}
                  {item.history.length > 1 && (
                    <div className="flex items-end gap-1 h-8 pt-1">
                      {item.history.map((pt, idx) => {
                        const eff = pt.isDoubleKb ? pt.kg * 2 : pt.kg;
                        const pct = Math.max(22, Math.round((eff / maxHist) * 100));
                        const isLatest = idx === item.history.length - 1;
                        return (
                          <div
                            key={`${pt.logId}-${idx}`}
                            title={`${formatWeightLabel(pt.kg, pt.isDoubleKb)}`}
                            className="flex-1 rounded-t-md"
                            style={{
                              height: `${pct}%`,
                              background: isLatest
                                ? 'linear-gradient(180deg, var(--phase-work-from), var(--phase-work-to))'
                                : 'var(--hairline-strong)',
                            }}
                          />
                        );
                      })}
                    </div>
                  )}

                  {item.suggestLevelUp && (
                    <div
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
                      style={{
                        background: 'var(--phase-stretch-soft)',
                        color: 'var(--phase-stretch-from)',
                      }}
                    >
                      <Dumbbell size={12} />
                      Zuletzt locker (RPE ≤ 2) — nächste Stufe testen?
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Full Training Logs List with Expandable Detail & Inline Edit */}
      <section className="bf-card rounded-[1.75rem] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: 'var(--phase-stretch-soft)',
                color: 'var(--phase-stretch-from)',
              }}
            >
              <Calendar size={17} />
            </div>
            <div>
              <p className="micro-label">Trainingsprotokoll</p>
              <h3 className="font-display text-2xl font-bold tracking-wide leading-tight">
                {selectedDateKey ? `Trainings am ${selectedDateKey}` : 'Alle Trainings'}
              </h3>
            </div>
          </div>
          <span className="font-mono-num text-xs text-[var(--text-muted)]">
            {visibleLogs.length} Einträge
          </span>
        </div>

        {visibleLogs.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)] rounded-xl bg-[var(--surface-subtle)] px-4 py-3">
            Noch keine Trainings in dieser Auswahl vorhanden.
          </p>
        ) : (
          <div className="space-y-2.5">
            {visibleLogs.map((log) => {
              const expanded = expandedLogId === log.id;
              const isYgig = log.summary.partnerStyle === 'ygig';
              const isSaving = savingLogId === log.id;
              const isConfirmingDel = confirmDeleteId === log.id;
              const isDeleting = deletingId === log.id;
              const draftNotes = draftNotesByLog[log.id] ?? log.notes;

              return (
                <div
                  key={log.id}
                  className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--hairline)] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleExpand(log)}
                    className="w-full p-4 text-left flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-[11px] font-semibold text-[var(--text-muted)]">
                          {formatFullDateTimeDe(log.finishedAt)}
                        </span>
                        {isYgig && (
                          <span
                            className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded-md"
                            style={{
                              background: 'var(--phase-work-soft)',
                              color: 'var(--phase-work-from)',
                            }}
                          >
                            YGIG
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-xl font-bold tracking-wide">
                          {log.title}
                        </span>
                        <span className="font-mono-num text-xs text-[var(--text-secondary)] inline-flex items-center gap-1">
                          <Clock size={12} />
                          {formatClockMs(log.durationSec * 1000)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {log.participants.map((p) => (
                          <span
                            key={p.profileId}
                            className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] bg-[var(--card-surface)] border border-[var(--hairline)] px-2 py-0.5 rounded-full"
                          >
                            <span>{p.displayName}</span>
                            {p.perceivedEffort !== null && (
                              <span
                                className="font-mono-num font-semibold"
                                style={{ color: 'var(--phase-work-from)' }}
                              >
                                · RPE {p.perceivedEffort}/5
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                    <span className="text-[var(--text-muted)] shrink-0">
                      {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </span>
                  </button>

                  {expanded && (
                    <div className="px-4 pb-4 pt-3 border-t border-[var(--hairline)] space-y-4">
                      {/* Trained Muscles & Rounds */}
                      {log.summary.primaryMuscles.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono-num text-[11px] text-[var(--text-muted)] mr-1">
                            {log.summary.totalRounds} Runden:
                          </span>
                          {log.summary.primaryMuscles.map((m) => (
                            <span
                              key={m}
                              className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--card-surface)] border border-[var(--hairline)] text-[var(--text-secondary)]"
                            >
                              {MUSCLE_LABELS_DE[m] ?? m}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Participants: Weights & Editable RPE */}
                      <div className="space-y-3">
                        {log.participants.map((p) => {
                          const weightEntries = Object.entries(p.weights).filter(
                            ([, w]) => w.kg !== null,
                          );
                          return (
                            <div
                              key={p.profileId}
                              className="rounded-xl bg-[var(--card-surface)] border border-[var(--hairline)] p-3 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-sm font-semibold">{p.displayName}</span>
                                <div className="flex items-center gap-1">
                                  <span className="text-[11px] text-[var(--text-muted)] mr-1">
                                    RPE:
                                  </span>
                                  {RPE_SHORT.map((opt) => {
                                    const active = p.perceivedEffort === opt.value;
                                    return (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() => void handleUpdateRpe(log, p.profileId, opt.value)}
                                        className="h-7 w-7 rounded-lg font-mono-num text-xs font-semibold border bf-tactile cursor-pointer disabled:opacity-50"
                                        style={{
                                          background: active
                                            ? 'var(--phase-work-from)'
                                            : 'var(--surface-subtle)',
                                          borderColor: active
                                            ? 'var(--phase-work-from)'
                                            : 'var(--hairline)',
                                          color: active ? '#FFFFFF' : 'var(--text-secondary)',
                                        }}
                                      >
                                        {opt.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              {weightEntries.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                  {weightEntries.map(([exId, entry]) => (
                                    <span
                                      key={exId}
                                      className="text-xs px-2.5 py-1 rounded-lg bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                                    >
                                      {exerciseById.get(exId)?.nameDe ?? exId}:{' '}
                                      <strong className="font-mono-num text-[var(--text-primary)]">
                                        {formatWeightLabel(entry.kg, entry.isDoubleKb)}
                                      </strong>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Editable Notes */}
                      <div className="space-y-2">
                        <label
                          htmlFor={`notes-${log.id}`}
                          className="micro-label block"
                        >
                          Notizen
                        </label>
                        <textarea
                          id={`notes-${log.id}`}
                          rows={2}
                          maxLength={400}
                          value={draftNotes}
                          onChange={(e) =>
                            setDraftNotesByLog((prev) => ({
                              ...prev,
                              [log.id]: e.target.value,
                            }))
                          }
                          placeholder="Wie lief das Training? Gewicht beim nächsten Mal erhöhen?"
                          className="w-full rounded-xl bg-[var(--card-surface)] border border-[var(--hairline)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--phase-work-from)]"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => void handleSaveNotes(log)}
                              className="h-9 px-3.5 rounded-xl text-xs font-semibold text-white bf-tactile inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                              style={{
                                background:
                                  'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))',
                              }}
                            >
                              <Check size={14} />
                              {savedNoticeId === log.id ? 'Gespeichert' : 'Notiz speichern'}
                            </button>
                          </div>

                          {isConfirmingDel ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => void handleConfirmDelete(log.id)}
                                className="h-9 px-3 rounded-xl text-xs font-semibold border bf-tactile inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                style={{
                                  background: 'var(--phase-switch-soft)',
                                  borderColor: 'var(--phase-switch-from)',
                                  color: 'var(--phase-switch-from)',
                                }}
                              >
                                <Trash2 size={13} />
                                {isDeleting ? 'Löscht…' : 'Wirklich löschen?'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-9 px-2.5 rounded-xl text-xs text-[var(--text-muted)] cursor-pointer"
                              >
                                Abbrechen
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(log.id)}
                              className="h-9 px-3 rounded-xl bg-[var(--card-surface)] border border-[var(--hairline)] bf-tactile text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Trash2 size={13} />
                              Löschen
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
