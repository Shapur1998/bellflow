import {
  formatWeightLabel,
  type ExerciseDto,
  type ExerciseWeightDto,
  type ProfileDto,
  type TimelineBlockInput,
  type WorkoutDto,
} from '@bellflow/core';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Flame,
  Layers,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Star,
  Timer,
  Trash2,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ActiveAudience } from '../player/WorkoutPlayer';
import {
  formatBlockSummary,
  getWorkoutFocusTags,
  isCalmWorkout,
  isKracherWorkout,
  workoutDurationMinutes,
  workoutToTimelineBlocks,
} from './workoutUtils';

export interface WorkoutsViewProps {
  workouts: WorkoutDto[];
  profiles: ProfileDto[];
  weights: ExerciseWeightDto[];
  audience: ActiveAudience;
  includeWarmup: boolean;
  onIncludeWarmupChange: (next: boolean) => void;
  onStartWorkout: (title: string, blocks: TimelineBlockInput[], workoutId?: string) => void;
  onInspectExercise: (exercise: ExerciseDto) => void;
  onOpenCreateWorkout: () => void;
  onEditWorkout: (workout: WorkoutDto) => void;
  onDuplicateWorkout: (workout: WorkoutDto) => Promise<void>;
  onDeleteWorkout: (workoutId: string) => Promise<void>;
  onToggleFavorite: (workout: WorkoutDto) => Promise<void>;
}

type WorkoutFilter =
  | 'all'
  | 'favorites'
  | 'kracher'
  | 'legs_booty'
  | 'upper_arms'
  | 'core'
  | 'emom'
  | 'calm';

export function WorkoutsView({
  workouts,
  profiles,
  weights,
  audience,
  includeWarmup,
  onIncludeWarmupChange,
  onStartWorkout,
  onInspectExercise,
  onOpenCreateWorkout,
  onEditWorkout,
  onDuplicateWorkout,
  onDeleteWorkout,
  onToggleFavorite,
}: WorkoutsViewProps) {
  const [filter, setFilter] = useState<WorkoutFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(workouts[0]?.id ?? null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const activeProfiles = useMemo(() => {
    if (audience.mode === 'partner') return profiles;
    const found = profiles.find((p) => p.id === audience.profileId);
    return found ? [found] : profiles.slice(0, 1);
  }, [audience, profiles]);

  const filtered = useMemo(() => {
    return [...workouts]
      .filter((wk) => {
        if (filter === 'all') return true;
        if (filter === 'favorites') return wk.isFavorite;
        return getWorkoutFocusTags(wk).includes(filter);
      })
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite));
  }, [workouts, filter]);

  const getWeight = (profileId: string, exerciseId: string) => {
    const entry = weights.find((w) => w.profileId === profileId && w.exerciseId === exerciseId);
    return {
      kg: entry?.defaultWeightKg ?? null,
      isDoubleKb: entry?.isDoubleKb ?? false,
    };
  };

  const handleToggleFavorite = async (wk: WorkoutDto) => {
    if (busyId === `fav-${wk.id}`) return;
    setActionError(null);
    setBusyId(`fav-${wk.id}`);
    try {
      await onToggleFavorite(wk);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Favorit konnte gerade nicht aktualisiert werden.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (wk: WorkoutDto) => {
    if (busyId === `dup-${wk.id}`) return;
    setActionError(null);
    setBusyId(`dup-${wk.id}`);
    try {
      await onDuplicateWorkout(wk);
    } catch (err) {
      setActionError(
        typeof navigator !== 'undefined' && !navigator.onLine
          ? 'Offline — zum Duplizieren eines Workouts ist kurz eine Verbindung nötig.'
          : err instanceof Error
            ? err.message
            : 'Workout konnte nicht dupliziert werden.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async (workoutId: string) => {
    if (busyId === `del-${workoutId}`) return;
    setActionError(null);
    setBusyId(`del-${workoutId}`);
    try {
      await onDeleteWorkout(workoutId);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(
        typeof navigator !== 'undefined' && !navigator.onLine
          ? 'Offline — zum Löschen eines Workouts ist kurz eine Verbindung nötig.'
          : err instanceof Error
            ? err.message
            : 'Workout konnte nicht gelöscht werden.',
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3 px-1">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="micro-label">Vorlagen &amp; Eigene Workouts</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-wide mt-0.5">
              Workouts{' '}
              <span className="font-mono-num text-base sm:text-lg font-medium text-[var(--text-muted)]">
                ({filtered.length})
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={includeWarmup}
              onClick={() => onIncludeWarmupChange(!includeWarmup)}
              className="h-11 px-3.5 rounded-xl text-xs sm:text-sm font-semibold border bf-tactile inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                background: includeWarmup ? 'var(--phase-stretch-soft)' : 'var(--surface-subtle)',
                borderColor: includeWarmup ? 'var(--phase-stretch-from)' : 'var(--hairline)',
                color: includeWarmup ? 'var(--phase-stretch-from)' : 'var(--text-secondary)',
              }}
            >
              <Flame size={14} />
              <span>+3 Min Warm-up: {includeWarmup ? 'An' : 'Aus'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenCreateWorkout}
              className="h-11 px-4 rounded-xl text-white text-sm font-semibold bf-tactile inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
              style={{
                background: 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))',
              }}
            >
              <Plus size={16} />
              Neues Workout
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'Alle' },
              { id: 'favorites', label: 'Favoriten' },
              { id: 'kracher', label: 'Kracher' },
              { id: 'legs_booty', label: 'Beine & Booty' },
              { id: 'upper_arms', label: 'Oberkörper & Arme' },
              { id: 'core', label: 'Bauch & Core' },
              { id: 'emom', label: 'EMOM' },
              { id: 'calm', label: 'Dehnen & Yoga' },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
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
                onClick={() => setFilter(item.id)}
                className="h-9 px-3.5 rounded-xl text-xs font-semibold bf-tactile border inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  background: active ? accentSoft : 'var(--surface-subtle)',
                  borderColor: active ? accentFrom : 'var(--hairline)',
                  color: active ? accentFrom : 'var(--text-secondary)',
                }}
              >
                {item.id === 'favorites' && (
                  <Star size={12} fill={active ? 'currentColor' : 'none'} />
                )}
                {item.id === 'kracher' && (
                  <Zap size={12} fill={active ? 'currentColor' : 'none'} />
                )}
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-2xl px-4 py-3 text-sm flex items-center justify-between gap-3 border"
          style={{
            background: 'var(--phase-switch-soft)',
            borderColor: 'var(--phase-switch-from)',
            color: 'var(--phase-switch-from)',
          }}
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs font-semibold underline shrink-0 cursor-pointer"
          >
            Schließen
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bf-card rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm text-[var(--text-secondary)]">
            {filter === 'favorites'
              ? 'Noch keine Favoriten markiert — tippe auf den Stern bei einem Workout.'
              : 'Keine Workouts in dieser Kategorie gefunden.'}
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="h-10 px-4 rounded-xl bf-card bf-tactile text-xs font-semibold cursor-pointer"
          >
            Alle Workouts anzeigen
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((wk) => {
            const calm = isCalmWorkout(wk);
            const isEmom = wk.blocks.some((b) => b.blockType === 'emom');
            const isKracher = isKracherWorkout(wk);
            const accentFrom = calm ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)';
            const accentTo = calm ? 'var(--phase-stretch-to)' : 'var(--phase-work-to)';
            const accentSoft = calm ? 'var(--phase-stretch-soft)' : 'var(--phase-work-soft)';
            const expanded = expandedId === wk.id;
            const isConfirmingDelete = confirmDeleteId === wk.id;
            const isDuplicating = busyId === `dup-${wk.id}`;
            const isDeleting = busyId === `del-${wk.id}`;

            return (
              <article key={wk.id} className="bf-hero rounded-[1.6rem] p-5 sm:p-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleFavorite(wk)}
                        aria-label={
                          wk.isFavorite ? 'Aus Favoriten entfernen' : 'Als Favorit markieren'
                        }
                        aria-pressed={wk.isFavorite}
                        className="h-8 w-8 rounded-xl bf-tactile border flex items-center justify-center cursor-pointer"
                        style={{
                          background: wk.isFavorite
                            ? 'var(--phase-work-soft)'
                            : 'var(--surface-subtle)',
                          borderColor: wk.isFavorite
                            ? 'var(--phase-work-from)'
                            : 'var(--hairline)',
                          color: wk.isFavorite
                            ? 'var(--phase-work-from)'
                            : 'var(--text-muted)',
                        }}
                      >
                        <Star size={14} fill={wk.isFavorite ? 'currentColor' : 'none'} />
                      </button>

                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold"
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
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold"
                          style={{
                            background: 'var(--phase-switch-soft)',
                            color: 'var(--phase-switch-from)',
                          }}
                        >
                          <Zap size={12} fill="currentColor" />
                          Kracher
                        </span>
                      )}

                      {!wk.isPreset && (
                        <span
                          className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
                          style={{
                            background: 'var(--phase-rest-soft)',
                            color: 'var(--phase-rest-from)',
                          }}
                        >
                          Eigenes
                        </span>
                      )}

                      <span className="font-mono-num text-xs text-[var(--text-secondary)] inline-flex items-center gap-1">
                        <Clock size={13} />
                        {workoutDurationMinutes(wk) + (includeWarmup && !calm ? 3 : 0)} Min
                      </span>
                      <span className="font-mono-num text-xs text-[var(--text-muted)] inline-flex items-center gap-1">
                        <Layers size={13} />
                        {wk.blocks.length} {wk.blocks.length === 1 ? 'Block' : 'Blöcke'}
                      </span>
                    </div>

                    <h3 className="font-display text-3xl font-bold tracking-wide">{wk.title}</h3>
                    {wk.description && (
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                        {wk.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : wk.id)}
                      className="h-12 px-4 rounded-xl bf-card bf-tactile text-xs sm:text-sm font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{expanded ? 'Ausblenden' : 'Vorschau'}</span>
                      {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onStartWorkout(wk.title, workoutToTimelineBlocks(wk), wk.id)
                      }
                      className="h-12 px-5 rounded-xl text-white text-sm font-semibold bf-tactile flex items-center gap-2 cursor-pointer"
                      style={{
                        background: `linear-gradient(135deg, ${accentFrom}, ${accentTo})`,
                      }}
                    >
                      <Play size={16} fill="currentColor" />
                      Starten
                    </button>
                  </div>
                </div>

                {/* Workout Management Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--hairline)]">
                  {!wk.isPreset ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onEditWorkout(wk)}
                        className="h-9 px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] bf-tactile text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil size={13} />
                        Bearbeiten
                      </button>
                      <button
                        type="button"
                        disabled={isDuplicating}
                        onClick={() => void handleDuplicate(wk)}
                        className="h-9 px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] bf-tactile text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <Copy size={13} />
                        {isDuplicating ? 'Kopiert…' : 'Duplizieren'}
                      </button>

                      {isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleConfirmDelete(wk.id)}
                            className="h-9 px-3 rounded-xl text-xs font-semibold bf-tactile border inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                            style={{
                              background: 'var(--phase-switch-soft)',
                              borderColor: 'var(--phase-switch-from)',
                              color: 'var(--phase-switch-from)',
                            }}
                          >
                            <Trash2 size={13} />
                            {isDeleting ? 'Löscht…' : 'Sicher?'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-9 px-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] bf-tactile text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                          >
                            Abbrechen
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(wk.id)}
                          className="h-9 px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] bf-tactile text-xs font-medium inline-flex items-center gap-1.5 text-[var(--text-secondary)] cursor-pointer"
                        >
                          <Trash2 size={13} />
                          Löschen
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={isDuplicating}
                      onClick={() => void handleDuplicate(wk)}
                      className="h-9 px-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] bf-tactile text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Copy size={13} />
                      {isDuplicating ? 'Kopiert…' : 'Kopieren & anpassen'}
                    </button>
                  )}
                </div>

                {expanded && (
                  <div className="pt-3 border-t border-[var(--hairline)] space-y-3.5">
                    {wk.blocks.map((blk, bIdx) => (
                      <div
                        key={blk.id}
                        className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--hairline)] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-[11px] font-semibold px-2 py-0.5 rounded-md bf-card text-[var(--text-secondary)]">
                              Block {bIdx + 1}
                            </span>
                            <span className="font-semibold text-sm">{blk.title}</span>
                          </div>
                          <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                            {formatBlockSummary(blk)}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {blk.exercises.map((ex, eIdx) => {
                            const repNote = blk.exerciseNotes?.[ex.id];
                            const showWeights =
                              ex.category === 'kettlebell' || ex.category === 'warmup';
                            return (
                              <button
                                key={`${blk.id}-${ex.id}-${eIdx}`}
                                type="button"
                                onClick={() => onInspectExercise(ex)}
                                className="bf-card bf-tactile rounded-xl p-3 text-left flex items-center justify-between gap-2.5 cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono-num text-xs text-[var(--text-muted)]">
                                      {String(eIdx + 1).padStart(2, '0')}
                                    </span>
                                    <span className="font-medium text-sm truncate">
                                      {ex.nameDe}
                                    </span>
                                  </div>
                                  <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                                    {repNote ? `${repNote} · ` : ''}
                                    {ex.shortCue}
                                  </p>
                                </div>

                                {showWeights && (
                                  <div className="text-right shrink-0 space-y-0.5">
                                    {activeProfiles.map((prof) => {
                                      const w = getWeight(prof.id, ex.id);
                                      return (
                                        <div
                                          key={prof.id}
                                          className="font-mono-num text-[11px] text-[var(--text-secondary)]"
                                        >
                                          {activeProfiles.length > 1
                                            ? `${prof.displayName}: `
                                            : ''}
                                          <span className="text-[var(--text-primary)] font-semibold">
                                            {formatWeightLabel(w.kg, w.isDoubleKb)}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
