import {
  CATEGORY_LABELS_DE,
  DIFFICULTY_LABELS_DE,
  KETTLEBELL_WEIGHT_STEPS,
  MUSCLE_LABELS_DE,
  formatWeightLabel,
  type ExerciseDto,
  type ExerciseWeightDto,
  type ProfileDto,
  type TimelineBlockInput,
} from '@bellflow/core';
import {
  AlertCircle,
  Check,
  Dumbbell,
  ExternalLink,
  Film,
  Link2,
  Pencil,
  Play,
  Sparkles,
  Trash2,
  User,
  Wind,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ExerciseMotionStage, hasMotionPrototype } from '../motion/ExerciseMotionStage';
import { AnatomicalMuscleMap } from './AnatomicalMuscleMap';

interface ExerciseDetailSheetProps {
  exercise: ExerciseDto;
  profiles: ProfileDto[];
  weights: ExerciseWeightDto[];
  initialProfileId?: string;
  onUpdateWeight: (
    profileId: string,
    exerciseId: string,
    defaultWeightKg: number | null,
    isDoubleKb: boolean,
  ) => Promise<void>;
  onUpdateMediaUrl: (exerciseId: string, mediaUrl: string | null) => Promise<void>;
  onEditCustom?: (exercise: ExerciseDto) => void;
  onDeleteCustom?: (exerciseId: string) => Promise<void>;
  onQuickPractice: (title: string, blocks: TimelineBlockInput[]) => void;
  onClose: () => void;
}

export function ExerciseDetailSheet({
  exercise,
  profiles,
  weights,
  initialProfileId,
  onUpdateWeight,
  onUpdateMediaUrl,
  onEditCustom,
  onDeleteCustom,
  onQuickPractice,
  onClose,
}: ExerciseDetailSheetProps) {
  const [selectedProfileId, setSelectedProfileId] = useState(
    initialProfileId && profiles.some((p) => p.id === initialProfileId)
      ? initialProfileId
      : profiles[0]?.id ?? 'profile-a',
  );
  const [editingLink, setEditingLink] = useState(false);
  const [linkInput, setLinkInput] = useState(exercise.mediaUrl ?? '');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [savingLink, setSavingLink] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const hasMotion = hasMotionPrototype(exercise.id);
  const [visualTab, setVisualTab] = useState<'motion' | 'muscles'>('motion');

  useEffect(() => {
    setVisualTab('motion');
  }, [exercise.id]);

  const isStretchOrYoga = exercise.category === 'stretching' || exercise.category === 'yoga';
  const accentFrom = isStretchOrYoga ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)';
  const accentTo = isStretchOrYoga ? 'var(--phase-stretch-to)' : 'var(--phase-work-to)';
  const accentSoft = isStretchOrYoga ? 'var(--phase-stretch-soft)' : 'var(--phase-work-soft)';

  const getWeight = (profileId: string) => {
    const entry = weights.find(
      (w) => w.profileId === profileId && w.exerciseId === exercise.id,
    );
    return {
      kg: entry?.defaultWeightKg ?? null,
      isDoubleKb: entry?.isDoubleKb ?? false,
    };
  };

  const activeWeight = getWeight(selectedProfileId);

  const handleSaveLink = async () => {
    setLinkError(null);
    const trimmed = linkInput.trim();
    if (trimmed && !trimmed.startsWith('https://')) {
      setLinkError('Link muss mit https:// beginnen.');
      return;
    }
    setSavingLink(true);
    try {
      await onUpdateMediaUrl(exercise.id, trimmed ? trimmed : null);
      setEditingLink(false);
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.');
    } finally {
      setSavingLink(false);
    }
  };

  const handleQuickStart = () => {
    onClose();
    onQuickPractice(exercise.nameDe, [
      {
        id: `quick-${exercise.id}`,
        title: isStretchOrYoga ? 'Fokus-Dehnung' : 'Fokus-Intervall',
        blockType: isStretchOrYoga ? 'hold' : 'interval',
        rounds: isStretchOrYoga ? 1 : exercise.isUnilateral ? 4 : 3,
        workSec: isStretchOrYoga ? 45 : 40,
        restSec: isStretchOrYoga ? 10 : 20,
        roundRestSec: 0,
        switchSec: 6,
        unilateralMode: isStretchOrYoga ? 'sequential_sides' : 'alternate_rounds',
        exercises: [
          {
            id: exercise.id,
            nameDe: exercise.nameDe,
            shortCue: exercise.shortCue,
            category: exercise.category,
            isUnilateral: exercise.isUnilateral,
            primaryMuscles: exercise.primaryMuscles,
          },
        ],
      },
    ]);
  };

  const playerCueBanner = (
    <div
      className="rounded-2xl p-4 border"
      style={{
        background: accentSoft,
        borderColor: 'var(--hairline)',
      }}
    >
      <p className="micro-label mb-0.5" style={{ color: accentFrom }}>
        Player-Cue (3-Meter-Merkhilfe)
      </p>
      <p className="text-base sm:text-lg font-semibold leading-snug">{exercise.shortCue}</p>
    </div>
  );

  const infoAndVideoCards = (
    <>
      <div className="bf-card rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <Sparkles size={15} style={{ color: accentFrom }} />
          <span className="micro-label">Warum ist die Übung gut?</span>
        </div>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          {exercise.whyGood}
        </p>

        <div className="pt-2 border-t border-[var(--hairline)] space-y-2">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] block mb-1">
              Primärmuskeln
            </span>
            <div className="flex flex-wrap gap-1.5">
              {exercise.primaryMuscles.map((m) => (
                <span
                  key={m}
                  className="px-2.5 py-0.5 rounded-full text-xs font-semibold"
                  style={{ background: accentSoft, color: accentFrom }}
                >
                  {MUSCLE_LABELS_DE[m] ?? m}
                </span>
              ))}
            </div>
          </div>
          {exercise.secondaryMuscles.length > 0 && (
            <div>
              <span className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] block mb-1">
                Sekundär
              </span>
              <div className="flex flex-wrap gap-1.5">
                {exercise.secondaryMuscles.map((m) => (
                  <span
                    key={m}
                    className="px-2.5 py-0.5 rounded-full text-xs bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                  >
                    {MUSCLE_LABELS_DE[m] ?? m}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* External Video Link */}
      <div className="bf-card rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="micro-label flex items-center gap-1.5">
            <Link2 size={14} />
            Externes Technik-Video
          </span>
          {!editingLink && (
            <button
              type="button"
              onClick={() => {
                setLinkInput(exercise.mediaUrl ?? '');
                setLinkError(null);
                setEditingLink(true);
              }}
              className="text-xs font-medium text-[var(--phase-work-from)] hover:underline cursor-pointer"
            >
              {exercise.mediaUrl ? 'Ändern' : '+ Link hinzufügen'}
            </button>
          )}
        </div>

        {editingLink ? (
          <div className="space-y-2">
            <input
              type="url"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full h-10 px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-xs focus:outline-none focus:border-[var(--phase-work-from)]"
            />
            {linkError && (
              <p className="text-xs" style={{ color: 'var(--phase-switch-from)' }}>
                {linkError}
              </p>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={savingLink}
                onClick={() => void handleSaveLink()}
                className="h-9 px-3.5 rounded-lg text-white text-xs font-semibold bf-tactile flex items-center gap-1.5 cursor-pointer"
                style={{
                  background: `linear-gradient(135deg, ${accentFrom}, ${accentTo})`,
                }}
              >
                <Check size={14} />
                Speichern
              </button>
              <button
                type="button"
                onClick={() => setEditingLink(false)}
                className="h-9 px-3 rounded-lg bf-card text-xs cursor-pointer"
              >
                Abbrechen
              </button>
            </div>
          </div>
        ) : exercise.mediaUrl && exercise.mediaUrl.startsWith('https://') ? (
          <a
            href={exercise.mediaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--phase-rest-from)] hover:underline break-all"
          >
            <ExternalLink size={15} className="shrink-0" />
            <span>Technik-Video in neuem Tab öffnen</span>
          </a>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">
            Noch kein externer Video-Link hinterlegt.
          </p>
        )}
      </div>
    </>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className={`w-full ${hasMotion ? 'max-w-4xl' : 'max-w-3xl'} max-h-[92dvh] overflow-y-auto bf-hero rounded-t-[1.75rem] sm:rounded-[1.75rem] p-5 sm:p-7 space-y-5`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--hairline)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              <span
                className="px-2.5 py-0.5 rounded-full text-xs font-semibold"
                style={{ background: accentSoft, color: accentFrom }}
              >
                {CATEGORY_LABELS_DE[exercise.category]}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                {DIFFICULTY_LABELS_DE[exercise.difficulty]}
              </span>
              {exercise.isUnilateral && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono-num font-medium bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                  Links / Rechts
                </span>
              )}
              {exercise.isCustom && (
                <span
                  className="px-2.5 py-0.5 rounded-full text-xs font-semibold"
                  style={{ background: 'var(--phase-rest-soft)', color: 'var(--phase-rest-from)' }}
                >
                  Eigene Übung
                </span>
              )}
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-wide leading-tight">
              {exercise.nameDe}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {exercise.isCustom && onEditCustom && (
              <button
                type="button"
                onClick={() => onEditCustom(exercise)}
                aria-label="Übung bearbeiten"
                className="h-10 w-10 rounded-xl bf-card bf-tactile flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Pencil size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Schließen"
              className="h-10 w-10 rounded-xl bf-card bf-tactile flex items-center justify-center cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Top Overview: Motion Prototype Showcase (for 5 prototype exercises) OR Classic Muscle Map Layout */}
        {hasMotion ? (
          <div className="grid grid-cols-1 md:grid-cols-[1.2fr_0.8fr] gap-4 items-start">
            {/* Left Primary Visual Column: Immediate Motion Stage on Mobile & Tablet + 1-Tap Muscle Map Tab */}
            <div className="space-y-2.5 min-w-0">
              <div
                role="tablist"
                aria-label="Übungsansicht wählen"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={visualTab === 'motion'}
                  onClick={() => setVisualTab('motion')}
                  className="h-10 px-3 rounded-lg text-xs font-semibold bf-tactile flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    background: visualTab === 'motion' ? accentSoft : 'transparent',
                    color: visualTab === 'motion' ? accentFrom : 'var(--text-secondary)',
                    border:
                      visualTab === 'motion'
                        ? `1px solid ${accentFrom}`
                        : '1px solid transparent',
                  }}
                >
                  <Film size={14} />
                  <span>Bewegung (A/B)</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={visualTab === 'muscles'}
                  onClick={() => setVisualTab('muscles')}
                  className="h-10 px-3 rounded-lg text-xs font-semibold bf-tactile flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    background: visualTab === 'muscles' ? accentSoft : 'transparent',
                    color: visualTab === 'muscles' ? accentFrom : 'var(--text-secondary)',
                    border:
                      visualTab === 'muscles'
                        ? `1px solid ${accentFrom}`
                        : '1px solid transparent',
                  }}
                >
                  <User size={14} />
                  <span>Muskelkarte</span>
                </button>
              </div>

              {visualTab === 'motion' ? (
                <ExerciseMotionStage
                  exerciseId={exercise.id}
                  accentTone={isStretchOrYoga ? 'stretch' : 'work'}
                />
              ) : (
                <div className="bf-card rounded-2xl p-4">
                  <AnatomicalMuscleMap
                    primaryMuscles={exercise.primaryMuscles}
                    secondaryMuscles={exercise.secondaryMuscles}
                    accentTone={isStretchOrYoga ? 'stretch' : 'work'}
                    compact
                  />
                </div>
              )}
            </div>

            {/* Right Info Column: Player Cue + Why Good & Muscle Tags + External Video */}
            <div className="space-y-4 min-w-0">
              {playerCueBanner}
              {infoAndVideoCards}
            </div>
          </div>
        ) : (
          <>
            {/* 5-Word Player Cue Banner */}
            {playerCueBanner}

            {/* 2-Column Overview: Anatomical SVG Muscle Map + Why Good & Muscle Tags */}
            <div className="grid grid-cols-1 md:grid-cols-[1.05fr_0.95fr] gap-4 items-start">
              <div className="bf-card rounded-2xl p-4">
                <AnatomicalMuscleMap
                  primaryMuscles={exercise.primaryMuscles}
                  secondaryMuscles={exercise.secondaryMuscles}
                  accentTone={isStretchOrYoga ? 'stretch' : 'work'}
                  compact
                />
              </div>

              <div className="space-y-4">{infoAndVideoCards}</div>
            </div>
          </>
        )}

        {/* Personal Kettlebell Weight Picker per Profile (4-32 kg + Bodyweight + 2x Toggle) */}
        <section className="bf-card rounded-2xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <p className="micro-label flex items-center gap-1.5">
                <Dumbbell size={14} />
                Persönliches Gewicht pro Profil
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Wird im Live-Player automatisch angezeigt (4–32 kg · Körpergewicht · 2×).
              </p>
            </div>

            <div className="flex gap-1.5">
              {profiles.map((prof) => {
                const w = getWeight(prof.id);
                const selected = selectedProfileId === prof.id;
                return (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() => setSelectedProfileId(prof.id)}
                    className="h-10 px-3 rounded-xl text-xs font-semibold bf-tactile border flex items-center gap-2 cursor-pointer"
                    style={{
                      background: selected ? 'var(--phase-work-soft)' : 'var(--surface-subtle)',
                      borderColor: selected ? 'var(--phase-work-from)' : 'var(--hairline)',
                      color: selected ? 'var(--phase-work-from)' : 'var(--text-primary)',
                    }}
                  >
                    <span>{prof.displayName}</span>
                    <span className="font-mono-num opacity-85">
                      {formatWeightLabel(w.kg, w.isDoubleKb)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--hairline)]">
            <span className="text-xs text-[var(--text-secondary)]">Doppel-Kettlebell (2×)</span>
            <button
              type="button"
              onClick={() =>
                void onUpdateWeight(
                  selectedProfileId,
                  exercise.id,
                  activeWeight.kg ?? 12,
                  !activeWeight.isDoubleKb,
                )
              }
              className="h-9 px-3.5 rounded-xl font-mono-num text-xs font-semibold bf-tactile border cursor-pointer"
              style={{
                background: activeWeight.isDoubleKb
                  ? 'var(--phase-work-soft)'
                  : 'var(--surface-subtle)',
                borderColor: activeWeight.isDoubleKb
                  ? 'var(--phase-work-from)'
                  : 'var(--hairline)',
                color: activeWeight.isDoubleKb ? 'var(--phase-work-from)' : 'var(--text-primary)',
              }}
            >
              {activeWeight.isDoubleKb ? '2× aktiv' : '1× Kugel'}
            </button>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
            <button
              type="button"
              onClick={() => void onUpdateWeight(selectedProfileId, exercise.id, null, false)}
              className="col-span-2 h-10 rounded-xl text-xs font-medium bf-tactile border cursor-pointer"
              style={{
                background:
                  activeWeight.kg === null ? 'var(--phase-stretch-soft)' : 'var(--surface-subtle)',
                borderColor:
                  activeWeight.kg === null ? 'var(--phase-stretch-from)' : 'var(--hairline)',
                color:
                  activeWeight.kg === null ? 'var(--phase-stretch-from)' : 'var(--text-primary)',
              }}
            >
              Körpergewicht
            </button>
            {KETTLEBELL_WEIGHT_STEPS.map((kg) => {
              const selected = activeWeight.kg === kg;
              return (
                <button
                  key={kg}
                  type="button"
                  onClick={() =>
                    void onUpdateWeight(selectedProfileId, exercise.id, kg, activeWeight.isDoubleKb)
                  }
                  className="h-10 rounded-xl font-mono-num text-xs font-semibold bf-tactile border cursor-pointer"
                  style={{
                    background: selected
                      ? 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))'
                      : 'var(--surface-subtle)',
                    borderColor: selected ? 'transparent' : 'var(--hairline)',
                    color: selected ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {activeWeight.isDoubleKb ? `2×${kg}` : `${kg} kg`}
                </button>
              );
            })}
          </div>
        </section>

        {/* Structured Instructions */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bf-card rounded-2xl p-4 sm:p-5 space-y-2.5">
            <span className="micro-label block">Schritt-für-Schritt</span>
            <ol className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed list-decimal list-inside">
              {exercise.instructions.steps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="space-y-3.5">
            {exercise.instructions.breathing && (
              <div className="bf-card rounded-2xl p-4 space-y-1.5">
                <span className="micro-label flex items-center gap-1.5">
                  <Wind size={14} style={{ color: 'var(--phase-stretch-from)' }} />
                  Atmung
                </span>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {exercise.instructions.breathing}
                </p>
              </div>
            )}

            {exercise.instructions.commonMistakes.length > 0 && (
              <div className="bf-card rounded-2xl p-4 space-y-1.5">
                <span className="micro-label flex items-center gap-1.5">
                  <AlertCircle size={14} style={{ color: 'var(--phase-switch-from)' }} />
                  Häufige Fehler vermeiden
                </span>
                <ul className="space-y-1 text-sm text-[var(--text-secondary)] list-disc list-inside">
                  {exercise.instructions.commonMistakes.map((mistake, idx) => (
                    <li key={idx}>{mistake}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* Bottom Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-[var(--hairline)]">
          <button
            type="button"
            onClick={handleQuickStart}
            className="h-12 px-5 rounded-xl text-white font-semibold text-sm bf-tactile flex items-center justify-center gap-2 cursor-pointer"
            style={{
              background: `linear-gradient(135deg, ${accentFrom}, ${accentTo})`,
            }}
          >
            <Play size={16} fill="currentColor" />
            Übung direkt im Timer testen
          </button>

          {exercise.isCustom && onDeleteCustom && (
            <div>
              {confirmDelete ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[var(--text-secondary)]">Wirklich löschen?</span>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={async () => {
                      setDeleting(true);
                      setDeleteError(null);
                      try {
                        await onDeleteCustom(exercise.id);
                        onClose();
                      } catch (err) {
                        setDeleteError(
                          err instanceof Error ? err.message : 'Löschen fehlgeschlagen.',
                        );
                        setDeleting(false);
                      }
                    }}
                    className="h-10 px-3.5 rounded-xl text-xs font-semibold text-white bg-red-600 bf-tactile cursor-pointer disabled:opacity-50"
                  >
                    {deleting ? 'Löscht…' : 'Ja, löschen'}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => {
                      setConfirmDelete(false);
                      setDeleteError(null);
                    }}
                    className="h-10 px-3 rounded-xl bf-card text-xs cursor-pointer"
                  >
                    Abbrechen
                  </button>
                  {deleteError && (
                    <span className="text-xs" style={{ color: 'var(--phase-switch-from)' }}>
                      {deleteError}
                    </span>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="h-11 px-4 rounded-xl bf-card bf-tactile text-xs font-medium text-[var(--text-secondary)] hover:text-red-500 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 size={14} />
                  Eigene Übung löschen
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
