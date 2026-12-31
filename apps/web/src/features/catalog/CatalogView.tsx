import {
  CATEGORY_LABELS_DE,
  MUSCLE_IDS,
  MUSCLE_LABELS_DE,
  formatWeightLabel,
  type ExerciseCategory,
  type ExerciseDto,
  type ExerciseWeightDto,
  type MuscleId,
  type ProfileDto,
} from '@bellflow/core';
import { ChevronRight, Dumbbell, Film, Plus, Search, Sparkles, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { hasMotionPrototype } from '../motion/ExerciseMotionStage';
import type { ActiveAudience } from '../player/WorkoutPlayer';
import { AnatomicalMuscleMap } from './AnatomicalMuscleMap';

interface CatalogViewProps {
  exercises: ExerciseDto[];
  profiles: ProfileDto[];
  weights: ExerciseWeightDto[];
  audience: ActiveAudience;
  onSelectExercise: (exercise: ExerciseDto) => void;
  onOpenCreateExercise: () => void;
}

const CATEGORY_FILTERS: Array<{ id: 'all' | ExerciseCategory; label: string }> = [
  { id: 'all', label: 'Alle' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'warmup', label: 'Warm-up' },
  { id: 'stretching', label: 'Dehnen' },
  { id: 'yoga', label: 'Yoga' },
];

export function CatalogView({
  exercises,
  profiles,
  weights,
  audience,
  onSelectExercise,
  onOpenCreateExercise,
}: CatalogViewProps) {
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleId | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'all' | ExerciseCategory>('all');
  const [onlyMotionProto, setOnlyMotionProto] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const motionProtoCount = useMemo(
    () => exercises.filter((ex) => hasMotionPrototype(ex.id)).length,
    [exercises],
  );

  const activeProfiles = useMemo(() => {
    if (audience.mode === 'partner') return profiles;
    const found = profiles.find((p) => p.id === audience.profileId);
    return found ? [found] : profiles.slice(0, 1);
  }, [audience, profiles]);

  // Compute exercise counts per muscle group (respecting category & motion-prototype filter)
  const muscleCounts = useMemo(() => {
    const counts: Partial<Record<MuscleId, number>> = {};
    for (const m of MUSCLE_IDS) counts[m] = 0;
    for (const ex of exercises) {
      if (selectedCategory !== 'all' && ex.category !== selectedCategory) continue;
      if (onlyMotionProto && !hasMotionPrototype(ex.id)) continue;
      const allMuscles = new Set([...ex.primaryMuscles, ...ex.secondaryMuscles]);
      for (const m of allMuscles) {
        if (m in counts) {
          counts[m as MuscleId] = (counts[m as MuscleId] ?? 0) + 1;
        }
      }
    }
    return counts;
  }, [exercises, selectedCategory, onlyMotionProto]);

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (selectedCategory !== 'all' && ex.category !== selectedCategory) {
        return false;
      }
      if (onlyMotionProto && !hasMotionPrototype(ex.id)) {
        return false;
      }
      if (
        selectedMuscle &&
        !ex.primaryMuscles.includes(selectedMuscle) &&
        !ex.secondaryMuscles.includes(selectedMuscle)
      ) {
        return false;
      }
      if (q) {
        const haystack = [
          ex.nameDe,
          ex.shortCue,
          ex.whyGood,
          ...ex.primaryMuscles.map((m) => MUSCLE_LABELS_DE[m] ?? m),
          ...ex.secondaryMuscles.map((m) => MUSCLE_LABELS_DE[m] ?? m),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }
      return true;
    });
  }, [exercises, selectedCategory, onlyMotionProto, selectedMuscle, searchQuery]);

  const getWeight = (profileId: string, exerciseId: string) => {
    const entry = weights.find((w) => w.profileId === profileId && w.exerciseId === exerciseId);
    return {
      kg: entry?.defaultWeightKg ?? null,
      isDoubleKb: entry?.isDoubleKb ?? false,
    };
  };

  return (
    <div className="space-y-5">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-1">
        <div>
          <p className="micro-label">Kuratierte Bibliothek &amp; Muskelkarte</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-wide mt-0.5">
            Übungskatalog{' '}
            <span className="font-mono-num text-base sm:text-lg font-medium text-[var(--text-muted)]">
              ({filteredExercises.length}/{exercises.length})
            </span>
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenCreateExercise}
          className="h-11 px-4 rounded-xl text-white text-sm font-semibold bf-tactile flex items-center justify-center gap-1.5 cursor-pointer self-start sm:self-auto"
          style={{
            background: 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))',
          }}
        >
          <Plus size={17} />
          Eigene Übung
        </button>
      </div>

      {/* Main Responsive Split: Left Interactive SVG Muscle Map · Right Search, Filters & Exercise List */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5 items-start">
        {/* Interactive Anatomical SVG Muscle Map Card */}
        <aside className="bf-hero rounded-[1.75rem] p-4 sm:p-5 lg:sticky lg:top-4 space-y-3">
          <AnatomicalMuscleMap
            selectedMuscle={selectedMuscle}
            onSelectMuscle={setSelectedMuscle}
            muscleCounts={muscleCounts}
            compact
          />

          {/* Quick Muscle Filter Chips for 1-Tap Touch Convenience */}
          <div className="pt-2.5 border-t border-[var(--hairline)]">
            <div className="flex flex-wrap gap-1.5">
              {MUSCLE_IDS.map((m) => {
                const active = selectedMuscle === m;
                const count = muscleCounts[m] ?? 0;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSelectedMuscle(active ? null : m)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium bf-tactile border cursor-pointer"
                    style={{
                      background: active
                        ? 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))'
                        : 'var(--surface-subtle)',
                      borderColor: active ? 'transparent' : 'var(--hairline)',
                      color: active ? '#FFFFFF' : 'var(--text-secondary)',
                      opacity: count === 0 && !active ? 0.45 : 1,
                    }}
                  >
                    {MUSCLE_LABELS_DE[m]}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Column: Search, Category Pills & Exercise Cards */}
        <div className="space-y-3.5 min-w-0">
          {/* Search + Category Filter Bar */}
          <div className="bf-card rounded-[1.5rem] p-3.5 sm:p-4 space-y-3">
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Übung, Cue oder Muskelgruppe suchen…"
                className="w-full h-11 pl-10 pr-9 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm focus:outline-none focus:border-[var(--phase-work-from)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Suche leeren"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORY_FILTERS.map((cat) => {
                const active = selectedCategory === cat.id;
                const isCalm = cat.id === 'stretching' || cat.id === 'yoga';
                const accentFrom = isCalm ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)';
                const accentSoft = isCalm ? 'var(--phase-stretch-soft)' : 'var(--phase-work-soft)';
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className="h-9 px-3.5 rounded-xl text-xs font-semibold bf-tactile border cursor-pointer"
                    style={{
                      background: active ? accentSoft : 'var(--surface-subtle)',
                      borderColor: active ? accentFrom : 'var(--hairline)',
                      color: active ? accentFrom : 'var(--text-secondary)',
                    }}
                  >
                    {cat.label}
                  </button>
                );
              })}

              {motionProtoCount > 0 && (
                <button
                  type="button"
                  onClick={() => setOnlyMotionProto((prev) => !prev)}
                  aria-pressed={onlyMotionProto}
                  className="h-9 px-3.5 rounded-xl text-xs font-semibold bf-tactile border inline-flex items-center gap-1.5 cursor-pointer"
                  style={{
                    background: onlyMotionProto
                      ? 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))'
                      : 'var(--phase-work-soft)',
                    borderColor: onlyMotionProto ? 'transparent' : 'var(--phase-work-from)',
                    color: onlyMotionProto ? '#FFFFFF' : 'var(--phase-work-from)',
                  }}
                >
                  <Sparkles size={13} className="shrink-0" />
                  <span>Bewegungs-Prototyp ({motionProtoCount})</span>
                </button>
              )}

              {selectedMuscle && (
                <button
                  type="button"
                  onClick={() => setSelectedMuscle(null)}
                  className="h-9 px-3 rounded-xl text-xs font-semibold bf-tactile inline-flex items-center gap-1.5 border cursor-pointer ml-auto"
                  style={{
                    background: 'var(--phase-work-soft)',
                    borderColor: 'var(--phase-work-from)',
                    color: 'var(--phase-work-from)',
                  }}
                >
                  <span>Muskel: {MUSCLE_LABELS_DE[selectedMuscle]}</span>
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Exercise Cards */}
          {filteredExercises.length === 0 ? (
            <div className="bf-card rounded-[1.5rem] p-8 text-center space-y-2">
              <p className="font-display text-2xl font-bold">Keine passende Übung gefunden</p>
              <p className="text-sm text-[var(--text-secondary)]">
                Löse den Muskel- oder Kategorie-Filter oder lege deine eigene Übung an.
              </p>
              <div className="pt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMuscle(null);
                    setSelectedCategory('all');
                    setOnlyMotionProto(false);
                    setSearchQuery('');
                  }}
                  className="h-10 px-4 rounded-xl bf-card bf-tactile text-xs font-semibold cursor-pointer"
                >
                  Filter zurücksetzen
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredExercises.map((ex) => {
                const isCalm = ex.category === 'stretching' || ex.category === 'yoga';
                const accentFrom = isCalm ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)';
                const accentSoft = isCalm ? 'var(--phase-stretch-soft)' : 'var(--phase-work-soft)';
                const showWeights = ex.category === 'kettlebell' || ex.category === 'warmup';
                const hasMotion = hasMotionPrototype(ex.id);

                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => onSelectExercise(ex)}
                    className="bf-card bf-tactile rounded-[1.35rem] p-4 text-left flex flex-col justify-between gap-3 cursor-pointer group"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                            style={{ background: accentSoft, color: accentFrom }}
                          >
                            {CATEGORY_LABELS_DE[ex.category]}
                          </span>
                          {hasMotion && (
                            <span
                              className="px-2 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 border"
                              style={{
                                background: 'var(--surface-subtle)',
                                borderColor: accentFrom,
                                color: accentFrom,
                              }}
                            >
                              <Film size={10} className="shrink-0" />
                              Bewegung
                            </span>
                          )}
                          {ex.isUnilateral && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono-num bg-[var(--surface-subtle)] text-[var(--text-muted)]">
                              L/R
                            </span>
                          )}
                          {ex.isCustom && (
                            <span
                              className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                              style={{
                                background: 'var(--phase-rest-soft)',
                                color: 'var(--phase-rest-from)',
                              }}
                            >
                              Eigene
                            </span>
                          )}
                        </div>
                        <ChevronRight
                          size={16}
                          className="text-[var(--text-muted)] group-hover:translate-x-0.5 transition-transform shrink-0"
                        />
                      </div>

                      <div>
                        <h3 className="font-display text-2xl font-bold tracking-wide leading-tight">
                          {ex.nameDe}
                        </h3>
                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-snug">
                          {ex.shortCue}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[var(--hairline)]">
                      <div className="flex flex-wrap gap-1">
                        {ex.primaryMuscles.map((m) => {
                          const isFilterMatch = selectedMuscle === m;
                          return (
                            <span
                              key={m}
                              className="px-2 py-0.5 rounded-md text-[11px] font-medium"
                              style={{
                                background: isFilterMatch ? accentSoft : 'var(--surface-subtle)',
                                color: isFilterMatch ? accentFrom : 'var(--text-secondary)',
                              }}
                            >
                              {MUSCLE_LABELS_DE[m] ?? m}
                            </span>
                          );
                        })}
                      </div>

                      {showWeights && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                          <Dumbbell size={13} className="text-[var(--text-muted)] shrink-0" />
                          {activeProfiles.map((prof) => {
                            const w = getWeight(prof.id, ex.id);
                            return (
                              <span key={prof.id} className="font-mono-num">
                                {activeProfiles.length > 1 ? `${prof.displayName}: ` : ''}
                                <strong className="text-[var(--text-primary)] font-semibold">
                                  {formatWeightLabel(w.kg, w.isDoubleKb)}
                                </strong>
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
