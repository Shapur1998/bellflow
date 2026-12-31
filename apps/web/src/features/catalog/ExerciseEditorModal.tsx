import {
  CATEGORY_LABELS_DE,
  DIFFICULTY_LABELS_DE,
  MUSCLE_IDS,
  MUSCLE_LABELS_DE,
  type CreateExerciseInput,
  type ExerciseCategory,
  type ExerciseDifficulty,
  type ExerciseDto,
  type MuscleId,
} from '@bellflow/core';
import { Check, X } from 'lucide-react';
import { useState } from 'react';

interface ExerciseEditorModalProps {
  initial?: ExerciseDto | null;
  onSave: (input: CreateExerciseInput, existingId?: string) => Promise<void>;
  onClose: () => void;
}

const CATEGORIES: ExerciseCategory[] = ['kettlebell', 'warmup', 'stretching', 'yoga'];
const DIFFICULTIES: ExerciseDifficulty[] = ['easy', 'medium', 'hard'];

export function ExerciseEditorModal({ initial, onSave, onClose }: ExerciseEditorModalProps) {
  const isEditing = Boolean(initial);
  const [nameDe, setNameDe] = useState(initial?.nameDe ?? '');
  const [shortCue, setShortCue] = useState(initial?.shortCue ?? '');
  const [category, setCategory] = useState<ExerciseCategory>(initial?.category ?? 'kettlebell');
  const [difficulty, setDifficulty] = useState<ExerciseDifficulty>(initial?.difficulty ?? 'medium');
  const [isUnilateral, setIsUnilateral] = useState(initial?.isUnilateral ?? false);
  const [primaryMuscles, setPrimaryMuscles] = useState<MuscleId[]>(
    (initial?.primaryMuscles.filter((m): m is MuscleId =>
      (MUSCLE_IDS as readonly string[]).includes(m),
    ) as MuscleId[]) ?? ['glutes'],
  );
  const [secondaryMuscles, setSecondaryMuscles] = useState<MuscleId[]>(
    (initial?.secondaryMuscles.filter((m): m is MuscleId =>
      (MUSCLE_IDS as readonly string[]).includes(m),
    ) as MuscleId[]) ?? [],
  );
  const [whyGood, setWhyGood] = useState(initial?.whyGood ?? '');
  const [stepsText, setStepsText] = useState(initial?.instructions.steps.join('\n') ?? '');
  const [breathing, setBreathing] = useState(initial?.instructions.breathing ?? '');
  const [mistakesText, setMistakesText] = useState(
    initial?.instructions.commonMistakes.join('\n') ?? '',
  );
  const [mediaUrl, setMediaUrl] = useState(initial?.mediaUrl ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const togglePrimary = (m: MuscleId) => {
    setPrimaryMuscles((prev) => {
      if (prev.includes(m)) {
        return prev.filter((x) => x !== m);
      }
      if (prev.length >= 5) return prev;
      // Remove from secondary if promoted to primary
      setSecondaryMuscles((sec) => sec.filter((x) => x !== m));
      return [...prev, m];
    });
  };

  const toggleSecondary = (m: MuscleId) => {
    if (primaryMuscles.includes(m)) return;
    setSecondaryMuscles((prev) => {
      if (prev.includes(m)) return prev.filter((x) => x !== m);
      if (prev.length >= 6) return prev;
      return [...prev, m];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const steps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const commonMistakes = mistakesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (nameDe.trim().length < 2) {
      setError('Bitte gib einen Übungsnamen mit mindestens 2 Zeichen ein.');
      return;
    }
    if (shortCue.trim().length < 3) {
      setError('Bitte gib einen kurzen 5-Wort-Cue für den Live-Player ein.');
      return;
    }
    if (primaryMuscles.length === 0) {
      setError('Bitte wähle mindestens eine Hauptmuskelgruppe.');
      return;
    }
    if (whyGood.trim().length < 3) {
      setError('Bitte ergänze kurz, warum die Übung gut ist.');
      return;
    }
    if (steps.length === 0) {
      setError('Bitte trage mindestens einen Ausführungsschritt ein.');
      return;
    }

    const trimmedUrl = mediaUrl.trim();
    if (trimmedUrl && !trimmedUrl.startsWith('https://')) {
      setError('Der optionale Video-Link muss mit https:// beginnen.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          nameDe: nameDe.trim(),
          shortCue: shortCue.trim(),
          category,
          difficulty,
          isUnilateral,
          primaryMuscles,
          secondaryMuscles: secondaryMuscles.filter((m) => !primaryMuscles.includes(m)),
          whyGood: whyGood.trim(),
          instructions: {
            steps,
            breathing: breathing.trim(),
            commonMistakes,
          },
          mediaUrl: trimmedUrl ? trimmedUrl : null,
        },
        initial?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto bf-hero rounded-t-[1.75rem] sm:rounded-[1.75rem] p-5 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-5 pb-3 border-b border-[var(--hairline)]">
          <div>
            <p className="micro-label">{isEditing ? 'Eigene Übung bearbeiten' : 'Katalog erweitern'}</p>
            <h2 className="font-display text-3xl font-bold tracking-wide mt-0.5">
              {isEditing ? initial?.nameDe : 'Neue Übung anlegen'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="h-10 w-10 rounded-xl bf-card bf-tactile flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              className="rounded-xl px-4 py-3 text-sm border"
              style={{
                background: 'var(--phase-switch-soft)',
                borderColor: 'var(--phase-switch-from)',
                color: 'var(--phase-switch-from)',
              }}
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="micro-label block mb-1.5" htmlFor="ex-name">
                Übungsname *
              </label>
              <input
                id="ex-name"
                type="text"
                value={nameDe}
                onChange={(e) => setNameDe(e.target.value)}
                placeholder="z. B. Kettlebell Windmill"
                maxLength={80}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm focus:outline-none focus:border-[var(--phase-work-from)]"
              />
            </div>

            <div>
              <label className="micro-label block mb-1.5" htmlFor="ex-cue">
                5-Wort-Player-Cue *
              </label>
              <input
                id="ex-cue"
                type="text"
                value={shortCue}
                onChange={(e) => setShortCue(e.target.value)}
                placeholder="z. B. Blick zur Kugel, Hüfte schieben"
                maxLength={90}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm focus:outline-none focus:border-[var(--phase-work-from)]"
              />
            </div>
          </div>

          {/* Category + Difficulty + Unilateral */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <span className="micro-label block mb-1.5">Disziplin</span>
              <div className="grid grid-cols-2 gap-1.5">
                {CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className="h-10 rounded-xl text-xs font-semibold bf-tactile border cursor-pointer"
                      style={{
                        background: active ? 'var(--phase-work-soft)' : 'var(--surface-subtle)',
                        borderColor: active ? 'var(--phase-work-from)' : 'var(--hairline)',
                        color: active ? 'var(--phase-work-from)' : 'var(--text-primary)',
                      }}
                    >
                      {CATEGORY_LABELS_DE[cat]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <span className="micro-label block mb-1.5">Schwierigkeit</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {DIFFICULTIES.map((diff) => {
                    const active = difficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setDifficulty(diff)}
                        className="h-10 rounded-xl text-xs font-semibold bf-tactile border cursor-pointer"
                        style={{
                          background: active ? 'var(--phase-rest-soft)' : 'var(--surface-subtle)',
                          borderColor: active ? 'var(--phase-rest-from)' : 'var(--hairline)',
                          color: active ? 'var(--phase-rest-from)' : 'var(--text-primary)',
                        }}
                      >
                        {DIFFICULTY_LABELS_DE[diff]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] px-3.5 h-10 cursor-pointer">
                <span className="text-xs font-medium">Einseitige Übung (Links / Rechts)</span>
                <input
                  type="checkbox"
                  checked={isUnilateral}
                  onChange={(e) => setIsUnilateral(e.target.checked)}
                  className="h-4 w-4 accent-[var(--phase-work-from)]"
                />
              </label>
            </div>
          </div>

          {/* Primary Muscles */}
          <div>
            <span className="micro-label block mb-1.5">
              Hauptmuskeln * ({primaryMuscles.length}/5)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {MUSCLE_IDS.map((m) => {
                const selected = primaryMuscles.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => togglePrimary(m)}
                    className="px-2.5 py-1 rounded-full text-xs font-medium bf-tactile border cursor-pointer"
                    style={{
                      background: selected
                        ? 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))'
                        : 'var(--surface-subtle)',
                      borderColor: selected ? 'transparent' : 'var(--hairline)',
                      color: selected ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    {MUSCLE_LABELS_DE[m]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Secondary Muscles */}
          <div>
            <span className="micro-label block mb-1.5">
              Sekundäre Muskeln (optional, {secondaryMuscles.length}/6)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {MUSCLE_IDS.filter((m) => !primaryMuscles.includes(m)).map((m) => {
                const selected = secondaryMuscles.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleSecondary(m)}
                    className="px-2.5 py-1 rounded-full text-xs font-medium bf-tactile border cursor-pointer"
                    style={{
                      background: selected ? 'var(--phase-switch-soft)' : 'var(--surface-subtle)',
                      borderColor: selected ? 'var(--phase-switch-from)' : 'var(--hairline)',
                      color: selected ? 'var(--phase-switch-from)' : 'var(--text-secondary)',
                    }}
                  >
                    {MUSCLE_LABELS_DE[m]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="micro-label block mb-1.5" htmlFor="ex-why">
              Warum ist die Übung gut? *
            </label>
            <input
              id="ex-why"
              type="text"
              value={whyGood}
              onChange={(e) => setWhyGood(e.target.value)}
              placeholder="z. B. Stärkt seitlichen Rumpf, Hüfte und Schulterstabilität."
              maxLength={320}
              className="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm focus:outline-none focus:border-[var(--phase-work-from)]"
            />
          </div>

          <div>
            <label className="micro-label block mb-1.5" htmlFor="ex-steps">
              Ausführungsschritte (eine Zeile pro Schritt) *
            </label>
            <textarea
              id="ex-steps"
              rows={3}
              value={stepsText}
              onChange={(e) => setStepsText(e.target.value)}
              placeholder={'Startposition einnehmen.\nKontrolliert bewegen.\nSauber zurückführen.'}
              className="w-full p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm focus:outline-none focus:border-[var(--phase-work-from)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="micro-label block mb-1.5" htmlFor="ex-breath">
                Atmung
              </label>
              <input
                id="ex-breath"
                type="text"
                value={breathing}
                onChange={(e) => setBreathing(e.target.value)}
                placeholder="z. B. Beim Anstrengen ausatmen."
                maxLength={240}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm focus:outline-none focus:border-[var(--phase-work-from)]"
              />
            </div>

            <div>
              <label className="micro-label block mb-1.5" htmlFor="ex-url">
                Optionaler Video-Link (https://)
              </label>
              <input
                id="ex-url"
                type="url"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                maxLength={500}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm focus:outline-none focus:border-[var(--phase-work-from)]"
              />
            </div>
          </div>

          <div>
            <label className="micro-label block mb-1.5" htmlFor="ex-mistakes">
              Häufige Fehler (eine Zeile pro Punkt, optional)
            </label>
            <textarea
              id="ex-mistakes"
              rows={2}
              value={mistakesText}
              onChange={(e) => setMistakesText(e.target.value)}
              placeholder={'Ins Hohlkreuz ausweichen\nSchultern zu den Ohren ziehen'}
              className="w-full p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm focus:outline-none focus:border-[var(--phase-work-from)]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-12 px-5 rounded-xl bf-card bf-tactile text-sm font-medium cursor-pointer"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-12 px-6 rounded-xl text-white text-sm font-semibold bf-tactile flex items-center gap-2 cursor-pointer disabled:opacity-50"
              style={{
                background: 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))',
              }}
            >
              <Check size={16} />
              {saving ? 'Speichert…' : isEditing ? 'Änderungen speichern' : 'Übung anlegen'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
