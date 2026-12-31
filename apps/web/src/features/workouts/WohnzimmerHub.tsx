import {
  formatClockMs,
  type PartnerStyle,
  type ProfileDto,
  type TimelineBlockInput,
  type WorkoutDto,
  type WorkoutLogDto,
} from '@bellflow/core';
import {
  Activity,
  BookOpen,
  Calendar,
  Clock,
  Flame,
  ListChecks,
  Minus,
  Play,
  Plus,
  Sparkles,
  Star,
  Timer,
  Trash2,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ActiveAudience } from '../player/WorkoutPlayer';
import {
  getWorkoutFocusTags,
  isCalmWorkout,
  isKracherWorkout,
  workoutDurationMinutes,
  workoutToTimelineBlocks,
} from './workoutUtils';

export interface WohnzimmerHubProps {
  profiles: ProfileDto[];
  workouts: WorkoutDto[];
  recentLogs: WorkoutLogDto[];
  exerciseCount: number;
  audience: ActiveAudience;
  partnerStyle: PartnerStyle;
  includeWarmup: boolean;
  onAudienceChange: (next: ActiveAudience) => void;
  onPartnerStyleChange: (next: PartnerStyle) => void;
  onIncludeWarmupChange: (next: boolean) => void;
  onStartWorkout: (title: string, blocks: TimelineBlockInput[], workoutId?: string) => void;
  onDeleteLog: (logId: string) => Promise<void>;
  onNavigateTab: (tab: 'catalog' | 'workouts' | 'history') => void;
}

type FreeTimerMode = 'interval' | 'emom' | 'hold';
type HubWorkoutFilter =
  | 'all'
  | 'favorites'
  | 'kracher'
  | 'legs_booty'
  | 'upper_arms'
  | 'core'
  | 'calm';

const FREE_PRESETS: Array<{
  label: string;
  mode: FreeTimerMode;
  workSec: number;
  restSec: number;
  rounds: number;
}> = [
  { label: '40 / 20', mode: 'interval', workSec: 40, restSec: 20, rounds: 10 },
  { label: '30 / 15', mode: 'interval', workSec: 30, restSec: 15, rounds: 12 },
  { label: 'EMOM 10×', mode: 'emom', workSec: 60, restSec: 0, rounds: 10 },
  { label: 'Hold 45s', mode: 'hold', workSec: 45, restSec: 10, rounds: 8 },
];

function startOfCurrentWeekMs(now: Date): number {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayOfWeek = start.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  start.setDate(start.getDate() - diffToMonday);
  return start.getTime();
}

function formatRelativeDateDe(timestampMs: number, now: Date): string {
  const target = new Date(timestampMs);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate(),
  ).getTime();
  const diffDays = Math.round((todayStart - targetStart) / 86_400_000);

  if (diffDays === 0) return 'Heute';
  if (diffDays === 1) return 'Gestern';
  const dd = String(target.getDate()).padStart(2, '0');
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.`;
}

export function WohnzimmerHub({
  profiles,
  workouts,
  recentLogs,
  exerciseCount,
  audience,
  partnerStyle,
  includeWarmup,
  onAudienceChange,
  onPartnerStyleChange,
  onIncludeWarmupChange,
  onStartWorkout,
  onDeleteLog,
  onNavigateTab,
}: WohnzimmerHubProps) {
  const [freeWork, setFreeWork] = useState(40);
  const [freeRest, setFreeRest] = useState(20);
  const [freeRounds, setFreeRounds] = useState(10);
  const [freeMode, setFreeMode] = useState<FreeTimerMode>('interval');
  const [hubFilter, setHubFilter] = useState<HubWorkoutFilter>('all');
  const [confirmDeleteLogId, setConfirmDeleteLogId] = useState<string | null>(null);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);

  const filteredWorkouts = useMemo(() => {
    return [...workouts]
      .filter((wk) => {
        if (hubFilter === 'all') return true;
        if (hubFilter === 'favorites') return wk.isFavorite;
        return getWorkoutFocusTags(wk).includes(hubFilter);
      })
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite));
  }, [workouts, hubFilter]);

  const { visibleLogs, weekCount, weekMinutes } = useMemo(() => {
    const filtered =
      audience.mode === 'partner'
        ? recentLogs
        : recentLogs.filter((log) =>
            log.participants.some((p) => p.profileId === audience.profileId),
          );
    const weekStart = startOfCurrentWeekMs(new Date());
    const thisWeek = filtered.filter((log) => log.finishedAt >= weekStart);
    const totalSec = thisWeek.reduce((acc, log) => acc + log.durationSec, 0);
    return {
      visibleLogs: filtered.slice(0, 4),
      weekCount: thisWeek.length,
      weekMinutes: Math.round(totalSec / 60),
    };
  }, [recentLogs, audience]);

  const freeTotalMs =
    5000 +
    freeRounds * freeWork * 1000 +
    (freeMode === 'emom' ? 0 : Math.max(0, freeRounds - 1) * freeRest * 1000);

  const launchFreeTimer = () => {
    const title =
      freeMode === 'emom'
        ? `Freier EMOM (${freeRounds} Min)`
        : freeMode === 'hold'
          ? `Freier Hold-Timer (${freeWork}s)`
          : `Freier Timer (${freeWork}/${freeRest})`;

    onStartWorkout(title, [
      {
        id: 'free-block',
        title:
          freeMode === 'emom'
            ? 'EMOM 60s'
            : freeMode === 'hold'
              ? `Halten ${freeWork}s / Wechsel ${freeRest}s`
              : `Intervall ${freeWork}s / ${freeRest}s`,
        blockType: freeMode === 'emom' ? 'emom' : freeMode === 'hold' ? 'hold' : 'free',
        rounds: freeRounds,
        workSec: freeWork,
        restSec: freeMode === 'emom' ? 0 : freeRest,
        roundRestSec: 0,
        switchSec: 0,
        unilateralMode: 'alternate_rounds',
        exercises: [],
      },
    ]);
  };

  const handleConfirmDeleteLog = async (logId: string) => {
    if (deletingLogId === logId) return;
    setDeletingLogId(logId);
    try {
      await onDeleteLog(logId);
      setConfirmDeleteLogId(null);
    } finally {
      setDeletingLogId(null);
    }
  };

  const now = new Date();

  return (
    <div className="space-y-6">
      {/* 1-Tap Audience Switch: Wer trainiert heute? */}
      <section className="bf-hero rounded-[1.75rem] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="micro-label">Wer trainiert heute?</p>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              Kein Ausloggen nötig — Gewichte, Theme &amp; Anzeige passen sich sofort an.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:min-w-[340px]">
            {profiles.map((prof) => {
              const isSelected = audience.mode === 'solo' && audience.profileId === prof.id;
              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => onAudienceChange({ mode: 'solo', profileId: prof.id })}
                  className="h-12 px-3 rounded-xl font-medium text-sm bf-tactile flex items-center justify-center gap-1.5 border cursor-pointer"
                  style={{
                    background: isSelected
                      ? 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))'
                      : 'var(--surface-subtle)',
                    borderColor: isSelected ? 'transparent' : 'var(--hairline)',
                    color: isSelected ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  <User size={15} />
                  <span className="truncate">{prof.displayName}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onAudienceChange({ mode: 'partner' })}
              className="h-12 px-3 rounded-xl font-medium text-sm bf-tactile flex items-center justify-center gap-1.5 border cursor-pointer"
              style={{
                background:
                  audience.mode === 'partner'
                    ? 'linear-gradient(135deg, var(--phase-stretch-from), var(--phase-stretch-to))'
                    : 'var(--surface-subtle)',
                borderColor: audience.mode === 'partner' ? 'transparent' : 'var(--hairline)',
                color: audience.mode === 'partner' ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              <Users size={15} />
              <span>Gemeinsam</span>
            </button>
          </div>
        </div>

        {/* Partner Style Switcher (Gleichzeitig vs. Abwechselnd YGIG) */}
        {audience.mode === 'partner' && (
          <div className="pt-3 border-t border-[var(--hairline)] space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onPartnerStyleChange('simultaneous')}
                className="rounded-xl px-3.5 py-2.5 text-left bf-tactile border cursor-pointer"
                style={{
                  background:
                    partnerStyle === 'simultaneous'
                      ? 'var(--phase-stretch-soft)'
                      : 'var(--surface-subtle)',
                  borderColor:
                    partnerStyle === 'simultaneous'
                      ? 'var(--phase-stretch-from)'
                      : 'var(--hairline)',
                }}
              >
                <div
                  className="text-xs sm:text-sm font-semibold"
                  style={{
                    color:
                      partnerStyle === 'simultaneous'
                        ? 'var(--phase-stretch-from)'
                        : 'var(--text-primary)',
                  }}
                >
                  Gleichzeitig
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">Beide zusammen</div>
              </button>

              <button
                type="button"
                onClick={() => onPartnerStyleChange('ygig')}
                className="rounded-xl px-3.5 py-2.5 text-left bf-tactile border cursor-pointer"
                style={{
                  background:
                    partnerStyle === 'ygig'
                      ? 'var(--phase-work-soft)'
                      : 'var(--surface-subtle)',
                  borderColor:
                    partnerStyle === 'ygig' ? 'var(--phase-work-from)' : 'var(--hairline)',
                }}
              >
                <div
                  className="text-xs sm:text-sm font-semibold"
                  style={{
                    color:
                      partnerStyle === 'ygig'
                        ? 'var(--phase-work-from)'
                        : 'var(--text-primary)',
                  }}
                >
                  Abwechselnd (YGIG)
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">Du gehst, ich gehe</div>
              </button>
            </div>
            <p className="text-xs text-[var(--text-muted)] px-0.5">
              Abwechselnd: einer trainiert, einer pausiert — Dehnen bleibt gemeinsam.
            </p>
          </div>
        )}
      </section>

      {/* Ready-to-launch 1-Click Workouts */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-2 px-1">
          <div>
            <p className="micro-label">Sofort loslegen</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide mt-0.5">
              1-Klick-Workouts
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={includeWarmup}
              onClick={() => onIncludeWarmupChange(!includeWarmup)}
              className="h-9 px-3 rounded-xl text-xs font-semibold border bf-tactile inline-flex items-center gap-1.5 cursor-pointer"
              style={{
                background: includeWarmup ? 'var(--phase-stretch-soft)' : 'var(--surface-subtle)',
                borderColor: includeWarmup ? 'var(--phase-stretch-from)' : 'var(--hairline)',
                color: includeWarmup ? 'var(--phase-stretch-from)' : 'var(--text-secondary)',
              }}
            >
              <Flame size={13} />
              <span>+3 Min Warm-up: {includeWarmup ? 'An' : 'Aus'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('workouts')}
              className="text-xs font-semibold text-[var(--phase-work-from)] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <ListChecks size={14} />
              Alle Details
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 px-0.5">
          {(
            [
              { id: 'all', label: 'Alle' },
              { id: 'favorites', label: 'Favoriten' },
              { id: 'kracher', label: 'Kracher' },
              { id: 'legs_booty', label: 'Beine & Booty' },
              { id: 'upper_arms', label: 'Oberkörper' },
              { id: 'core', label: 'Bauch' },
              { id: 'calm', label: 'Dehnen & Yoga' },
            ] as const
          ).map((item) => {
            const active = hubFilter === item.id;
            const isCalm = item.id === 'calm';
            const isKracher = item.id === 'kracher';
            const accentFrom = isCalm
              ? 'var(--phase-stretch-from)'
              : isKracher
                ? 'var(--phase-switch-from)'
                : 'var(--phase-work-from)';
            const accentSoft = isCalm
              ? 'var(--phase-stretch-soft)'
              : isKracher
                ? 'var(--phase-switch-soft)'
                : 'var(--phase-work-soft)';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setHubFilter(item.id)}
                className="h-8 px-3 rounded-xl text-xs font-semibold bf-tactile border inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  background: active ? accentSoft : 'var(--surface-subtle)',
                  borderColor: active ? accentFrom : 'var(--hairline)',
                  color: active ? accentFrom : 'var(--text-secondary)',
                }}
              >
                {item.id === 'favorites' && (
                  <Star size={11} fill={active ? 'currentColor' : 'none'} />
                )}
                {item.id === 'kracher' && (
                  <Zap size={11} fill={active ? 'currentColor' : 'none'} />
                )}
                {item.label}
              </button>
            );
          })}
        </div>

        {filteredWorkouts.length === 0 ? (
          <div className="bf-card rounded-2xl p-5 text-center space-y-2.5">
            <p className="text-sm text-[var(--text-secondary)]">
              {hubFilter === 'favorites'
                ? 'Noch keine Favoriten markiert — tippe im Workouts-Tab auf den Stern.'
                : 'Keine Workouts in dieser Auswahl.'}
            </p>
            <button
              type="button"
              onClick={() => setHubFilter('all')}
              className="h-9 px-3.5 rounded-xl bf-card bf-tactile text-xs font-semibold cursor-pointer"
            >
              Alle Workouts anzeigen
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredWorkouts.map((wk) => {
            const calm = isCalmWorkout(wk);
            const isEmom = wk.blocks.some((b) => b.blockType === 'emom');
            const isKracher = isKracherWorkout(wk);
            const accentFrom = calm ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)';
            const accentTo = calm ? 'var(--phase-stretch-to)' : 'var(--phase-work-to)';
            const accentSoft = calm ? 'var(--phase-stretch-soft)' : 'var(--phase-work-soft)';
            const previewExercises = wk.blocks
              .flatMap((b) => b.exercises.map((e) => e.nameDe))
              .slice(0, 4);

            return (
              <article
                key={wk.id}
                className="bf-card rounded-[1.5rem] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
                        style={{ background: accentSoft, color: accentFrom }}
                      >
                        {calm ? (
                          <Sparkles size={13} />
                        ) : isEmom ? (
                          <Timer size={13} />
                        ) : (
                          <Flame size={13} />
                        )}
                        {calm ? 'Dehnen & Yoga' : isEmom ? 'EMOM' : 'Kettlebell'}
                      </span>
                      {isKracher && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                          style={{
                            background: 'var(--phase-switch-soft)',
                            color: 'var(--phase-switch-from)',
                          }}
                        >
                          <Zap size={11} fill="currentColor" />
                          Kracher
                        </span>
                      )}
                      {wk.isFavorite && (
                        <Star
                          size={14}
                          fill="currentColor"
                          style={{ color: 'var(--phase-work-from)' }}
                          aria-label="Favorit"
                        />
                      )}
                    </div>
                    <span className="font-mono-num text-xs text-[var(--text-secondary)] inline-flex items-center gap-1 shrink-0">
                      <Clock size={13} />
                      {workoutDurationMinutes(wk) + (includeWarmup && !calm ? 3 : 0)} Min
                    </span>
                  </div>

                  <h3 className="font-display text-2xl font-bold tracking-wide">{wk.title}</h3>
                  {wk.description && (
                    <p className="text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                      {wk.description}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {previewExercises.map((name, idx) => (
                      <span
                        key={`${wk.id}-${name}-${idx}`}
                        className="text-xs px-2.5 py-0.5 rounded-lg bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onStartWorkout(wk.title, workoutToTimelineBlocks(wk), wk.id)}
                  className="w-full h-12 rounded-xl font-semibold text-sm text-white bf-tactile flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    background: `linear-gradient(135deg, ${accentFrom}, ${accentTo})`,
                  }}
                >
                  <Play size={16} fill="currentColor" />
                  Workout starten
                </button>
              </article>
            );
          })}
        </div>
        )}
      </section>

      {/* Free Timer (Zero-Exercise Quick Launch: Interval, EMOM, Hold) */}
      <section className="bf-card rounded-[1.75rem] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <p className="micro-label">Ohne Übungsliste</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide mt-0.5 flex items-center gap-2">
              <Timer size={22} style={{ color: 'var(--phase-rest-from)' }} />
              Freier Timer
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FREE_PRESETS.map((p) => {
              const active =
                freeMode === p.mode &&
                freeWork === p.workSec &&
                freeRest === p.restSec &&
                freeRounds === p.rounds;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setFreeMode(p.mode);
                    setFreeWork(p.workSec);
                    setFreeRest(p.restSec);
                    setFreeRounds(p.rounds);
                  }}
                  className="h-9 px-3 rounded-lg font-mono-num text-xs font-medium bf-tactile border cursor-pointer"
                  style={{
                    background: active ? 'var(--phase-rest-soft)' : 'var(--surface-subtle)',
                    borderColor: active ? 'var(--phase-rest-from)' : 'var(--hairline)',
                    color: active ? 'var(--phase-rest-from)' : 'var(--text-primary)',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode Switcher: Intervall / EMOM / Hold */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {(
            [
              { id: 'interval', label: 'Intervall' },
              { id: 'emom', label: 'EMOM' },
              { id: 'hold', label: 'Hold / Dehnen' },
            ] as const
          ).map((m) => {
            const active = freeMode === m.id;
            const accent =
              m.id === 'hold' ? 'var(--phase-stretch-from)' : 'var(--phase-rest-from)';
            const soft =
              m.id === 'hold' ? 'var(--phase-stretch-soft)' : 'var(--phase-rest-soft)';
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setFreeMode(m.id);
                  if (m.id === 'emom') {
                    setFreeWork(60);
                    setFreeRest(0);
                  } else if (m.id === 'hold' && freeRest === 0) {
                    setFreeWork(45);
                    setFreeRest(10);
                  } else if (m.id === 'interval' && freeRest === 0) {
                    setFreeWork(40);
                    setFreeRest(20);
                  }
                }}
                className="h-10 rounded-xl text-xs font-semibold bf-tactile border cursor-pointer"
                style={{
                  background: active ? soft : 'var(--surface-subtle)',
                  borderColor: active ? accent : 'var(--hairline)',
                  color: active ? accent : 'var(--text-secondary)',
                }}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 mb-4">
          <div className="rounded-2xl bg-[var(--surface-subtle)] p-3 text-center">
            <div className="micro-label mb-2">
              {freeMode === 'hold' ? 'Halten' : freeMode === 'emom' ? 'Takt' : 'Arbeit'}
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setFreeWork((v) => Math.max(10, v - 5))}
                className="h-9 w-9 rounded-lg bf-card bf-tactile flex items-center justify-center cursor-pointer"
                aria-label="Zeit verringern"
              >
                <Minus size={15} />
              </button>
              <span className="font-mono-num text-base sm:text-lg font-semibold w-12">
                {freeWork}s
              </span>
              <button
                type="button"
                onClick={() => setFreeWork((v) => Math.min(300, v + 5))}
                className="h-9 w-9 rounded-lg bf-card bf-tactile flex items-center justify-center cursor-pointer"
                aria-label="Zeit erhöhen"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--surface-subtle)] p-3 text-center">
            <div className="micro-label mb-2">{freeMode === 'hold' ? 'Wechsel' : 'Pause'}</div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={freeMode === 'emom'}
                onClick={() => setFreeRest((v) => Math.max(0, v - 5))}
                className="h-9 w-9 rounded-lg bf-card bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
                aria-label="Pause verringern"
              >
                <Minus size={15} />
              </button>
              <span className="font-mono-num text-base sm:text-lg font-semibold w-12">
                {freeMode === 'emom' ? '—' : `${freeRest}s`}
              </span>
              <button
                type="button"
                disabled={freeMode === 'emom'}
                onClick={() => setFreeRest((v) => Math.min(180, v + 5))}
                className="h-9 w-9 rounded-lg bf-card bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
                aria-label="Pause erhöhen"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--surface-subtle)] p-3 text-center">
            <div className="micro-label mb-2">Runden</div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setFreeRounds((v) => Math.max(1, v - 1))}
                className="h-9 w-9 rounded-lg bf-card bf-tactile flex items-center justify-center cursor-pointer"
                aria-label="Runden verringern"
              >
                <Minus size={15} />
              </button>
              <span className="font-mono-num text-base sm:text-lg font-semibold w-10">
                {freeRounds}
              </span>
              <button
                type="button"
                onClick={() => setFreeRounds((v) => Math.min(40, v + 1))}
                className="h-9 w-9 rounded-lg bf-card bf-tactile flex items-center justify-center cursor-pointer"
                aria-label="Runden erhöhen"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={launchFreeTimer}
          className="w-full h-12 rounded-xl font-semibold text-sm text-white bf-tactile flex items-center justify-center gap-2 cursor-pointer"
          style={{
            background:
              freeMode === 'hold'
                ? 'linear-gradient(135deg, var(--phase-stretch-from), var(--phase-stretch-to))'
                : 'linear-gradient(135deg, var(--phase-rest-from), var(--phase-rest-to))',
          }}
        >
          <Play size={16} fill="currentColor" />
          Freien Timer starten · {formatClockMs(freeTotalMs)}
        </button>
      </section>

      {/* Compact Recent Training History: Letzte Trainings */}
      <section className="bf-card rounded-[1.5rem] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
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
              <p className="micro-label">Verlauf</p>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide leading-tight">
                Letzte Trainings
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono-num text-xs font-semibold"
              style={{
                background: 'var(--phase-stretch-soft)',
                color: 'var(--phase-stretch-from)',
              }}
            >
              <span>
                Diese Woche: {weekCount} {weekCount === 1 ? 'Training' : 'Trainings'}
              </span>
              <span className="opacity-60">·</span>
              <span>{weekMinutes} Min</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('history')}
              className="text-xs font-semibold text-[var(--phase-work-from)] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Activity size={14} />
              Heatmap &amp; Kalender
            </button>
          </div>
        </div>

        {visibleLogs.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)] rounded-xl bg-[var(--surface-subtle)] px-4 py-3">
            Noch kein Training geloggt — starte oben ein 1-Klick-Workout!
          </p>
        ) : (
          <div className="space-y-2">
            {visibleLogs.map((log) => {
              const isConfirming = confirmDeleteLogId === log.id;
              const isDeleting = deletingLogId === log.id;
              const isYgig = log.summary.partnerStyle === 'ygig';

              return (
                <div
                  key={log.id}
                  className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] px-3.5 py-2.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-[11px] font-semibold text-[var(--text-muted)]">
                        {formatRelativeDateDe(log.finishedAt, now)}
                      </span>
                      <span className="text-sm font-semibold truncate">{log.title}</span>
                      <span className="font-mono-num text-xs text-[var(--text-secondary)] inline-flex items-center gap-1">
                        <Clock size={12} />
                        {formatClockMs(log.durationSec * 1000)}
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

                    {log.notes && (
                      <p className="text-xs text-[var(--text-secondary)] italic truncate">
                        „{log.notes}“
                      </p>
                    )}
                  </div>

                  <div className="shrink-0 flex items-center gap-1">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleConfirmDeleteLog(log.id)}
                          className="h-8 px-2.5 rounded-lg text-[11px] font-semibold bf-tactile border cursor-pointer disabled:opacity-50"
                          style={{
                            background: 'var(--phase-switch-soft)',
                            borderColor: 'var(--phase-switch-from)',
                            color: 'var(--phase-switch-from)',
                          }}
                        >
                          {isDeleting ? '…' : 'Sicher?'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLogId(null)}
                          className="h-8 px-2 rounded-lg text-[11px] text-[var(--text-muted)] cursor-pointer"
                        >
                          Nein
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteLogId(log.id)}
                        aria-label="Trainingseintrag löschen"
                        className="h-8 w-8 rounded-lg bf-tactile flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--phase-switch-from)] cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Entry to Catalog + Anatomical Muscle Map */}
      <section className="bf-card rounded-[1.5rem] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'var(--phase-work-soft)', color: 'var(--phase-work-from)' }}
          >
            <BookOpen size={20} />
          </div>
          <div>
            <h3 className="font-display text-xl font-bold tracking-wide">
              Übungskatalog &amp; Muskelkarte
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              {exerciseCount} Übungen mit anatomischer Muskelkarte, Technik-Cues &amp; persönlichen
              Gewichten.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('catalog')}
          className="h-11 px-4 rounded-xl bf-card bf-tactile text-sm font-semibold text-[var(--text-primary)] shrink-0 cursor-pointer"
        >
          Katalog öffnen
        </button>
      </section>
    </div>
  );
}
