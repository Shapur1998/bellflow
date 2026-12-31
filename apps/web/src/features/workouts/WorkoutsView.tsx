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
  Flame,
  Layers,
  Play,
  Sparkles,
  Timer,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ActiveAudience } from '../player/WorkoutPlayer';
import {
  formatBlockSummary,
  isCalmWorkout,
  workoutDurationLabel,
  workoutToTimelineBlocks,
} from './workoutUtils';

interface WorkoutsViewProps {
  workouts: WorkoutDto[];
  profiles: ProfileDto[];
  weights: ExerciseWeightDto[];
  audience: ActiveAudience;
  onStartWorkout: (title: string, blocks: TimelineBlockInput[]) => void;
  onInspectExercise: (exercise: ExerciseDto) => void;
}

type WorkoutFilter = 'all' | 'kettlebell' | 'emom' | 'calm';

export function WorkoutsView({
  workouts,
  profiles,
  weights,
  audience,
  onStartWorkout,
  onInspectExercise,
}: WorkoutsViewProps) {
  const [filter, setFilter] = useState<WorkoutFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(workouts[0]?.id ?? null);

  const activeProfiles = useMemo(() => {
    if (audience.mode === 'partner') return profiles;
    const found = profiles.find((p) => p.id === audience.profileId);
    return found ? [found] : profiles.slice(0, 1);
  }, [audience, profiles]);

  const filtered = useMemo(() => {
    return workouts.filter((wk) => {
      if (filter === 'all') return true;
      if (filter === 'calm') return isCalmWorkout(wk);
      if (filter === 'emom') return wk.blocks.some((b) => b.blockType === 'emom');
      return !isCalmWorkout(wk) && !wk.blocks.some((b) => b.blockType === 'emom');
    });
  }, [workouts, filter]);

  const getWeight = (profileId: string, exerciseId: string) => {
    const entry = weights.find((w) => w.profileId === profileId && w.exerciseId === exerciseId);
    return {
      kg: entry?.defaultWeightKg ?? null,
      isDoubleKb: entry?.isDoubleKb ?? false,
    };
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
        <div>
          <p className="micro-label">Vorlagen &amp; Block-Vorschau</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-wide mt-0.5">
            Workouts{' '}
            <span className="font-mono-num text-base sm:text-lg font-medium text-[var(--text-muted)]">
              ({filtered.length})
            </span>
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'Alle' },
              { id: 'kettlebell', label: 'Kettlebell' },
              { id: 'emom', label: 'EMOM' },
              { id: 'calm', label: 'Dehnen & Yoga' },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            const isCalm = item.id === 'calm';
            const accentFrom = isCalm ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)';
            const accentSoft = isCalm ? 'var(--phase-stretch-soft)' : 'var(--phase-work-soft)';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className="h-9 px-3.5 rounded-xl text-xs font-semibold bf-tactile border cursor-pointer"
                style={{
                  background: active ? accentSoft : 'var(--surface-subtle)',
                  borderColor: active ? accentFrom : 'var(--hairline)',
                  color: active ? accentFrom : 'var(--text-secondary)',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        {filtered.map((wk) => {
          const calm = isCalmWorkout(wk);
          const isEmom = wk.blocks.some((b) => b.blockType === 'emom');
          const accentFrom = calm ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)';
          const accentTo = calm ? 'var(--phase-stretch-to)' : 'var(--phase-work-to)';
          const accentSoft = calm ? 'var(--phase-stretch-soft)' : 'var(--phase-work-soft)';
          const expanded = expandedId === wk.id;

          return (
            <article key={wk.id} className="bf-hero rounded-[1.6rem] p-5 sm:p-6 space-y-4">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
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
                    <span className="font-mono-num text-xs text-[var(--text-secondary)] inline-flex items-center gap-1">
                      <Clock size={13} />
                      {workoutDurationLabel(wk)}
                    </span>
                    <span className="font-mono-num text-xs text-[var(--text-muted)] inline-flex items-center gap-1">
                      <Layers size={13} />
                      {wk.blocks.length} {wk.blocks.length === 1 ? 'Block' : 'Blöcke'}
                    </span>
                  </div>

                  <h3 className="font-display text-3xl font-bold tracking-wide">{wk.title}</h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                    {wk.description}
                  </p>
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
                    onClick={() => onStartWorkout(wk.title, workoutToTimelineBlocks(wk))}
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
                                  <span className="font-medium text-sm truncate">{ex.nameDe}</span>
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
                                        {activeProfiles.length > 1 ? `${prof.displayName}: ` : ''}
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

      {/* Clean forward-looking note for Etappe 4 */}
      <div className="bf-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="micro-label">Ausblick Etappe 4</p>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Der visuelle Multi-Block Workout-Builder &amp; eigene Vorlagen folgen in der nächsten
            Etappe — alle kuratierten &amp; eigenen Übungen sowie persönlichen Gewichte sind bereits
            startklar.
          </p>
        </div>
      </div>
    </div>
  );
}
