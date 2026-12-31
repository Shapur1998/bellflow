import {
  CATEGORY_LABELS_DE,
  MUSCLE_LABELS_DE,
  createWorkoutInputSchema,
  createWorkoutTimeline,
  formatClockMs,
  type BlockType,
  type CreateWorkoutInput,
  type ExerciseCategory,
  type ExerciseDto,
  type TimelineBlockInput,
  type UnilateralMode,
  type WorkoutDto,
} from '@bellflow/core';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Layers,
  Minus,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

export interface WorkoutBuilderModalProps {
  initial: WorkoutDto | null;
  exercises: ExerciseDto[];
  onSave: (input: CreateWorkoutInput, existingId?: string) => Promise<void>;
  onClose: () => void;
}

interface DraftExerciseEntry {
  uid: string;
  exerciseId: string;
  notes: string;
}

interface DraftBlock {
  uid: string;
  title: string;
  blockType: BlockType;
  rounds: number;
  workSec: number;
  restSec: number;
  roundRestSec: number;
  switchSec: number;
  unilateralMode: UnilateralMode;
  exercises: DraftExerciseEntry[];
}

type PickerCategory = 'all' | ExerciseCategory;

const PICKER_CATEGORIES: Array<{ id: PickerCategory; label: string }> = [
  { id: 'all', label: 'Alle' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'warmup', label: 'Warm-up' },
  { id: 'stretching', label: 'Dehnen' },
  { id: 'yoga', label: 'Yoga' },
];

const BLOCK_TYPE_OPTIONS: Array<{ id: 'interval' | 'emom' | 'hold'; label: string }> = [
  { id: 'interval', label: 'Intervall' },
  { id: 'emom', label: 'EMOM' },
  { id: 'hold', label: 'Halten / Dehnen' },
];

let uidCounter = 1;
function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${uidCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

function createDefaultBlock(index: number): DraftBlock {
  return {
    uid: nextUid('blk'),
    title: index === 0 ? 'Hauptblock' : `Block ${index + 1}`,
    blockType: 'interval',
    rounds: 4,
    workSec: 40,
    restSec: 20,
    roundRestSec: 45,
    switchSec: 6,
    unilateralMode: 'sequential_sides',
    exercises: [],
  };
}

function initialToDraftBlocks(initial: WorkoutDto | null): DraftBlock[] {
  if (!initial || initial.blocks.length === 0) {
    return [createDefaultBlock(0)];
  }
  return initial.blocks.map((blk) => ({
    uid: nextUid('blk'),
    title: blk.title,
    blockType: blk.blockType,
    rounds: blk.rounds,
    workSec: blk.workSec,
    restSec: blk.restSec,
    roundRestSec: blk.roundRestSec,
    switchSec: blk.switchSec,
    unilateralMode: blk.unilateralMode,
    exercises: blk.exercises.map((ex) => ({
      uid: nextUid('ex'),
      exerciseId: ex.id,
      notes: blk.exerciseNotes?.[ex.id] ?? '',
    })),
  }));
}

interface NumericStepperProps {
  label: string;
  value: number;
  unit?: string;
  min: number;
  max: number;
  step: number;
  disabled?: boolean;
  onChange: (next: number) => void;
}

function NumericStepper({
  label,
  value,
  unit = '',
  min,
  max,
  step,
  disabled = false,
  onChange,
}: NumericStepperProps) {
  return (
    <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] p-2.5 text-center">
      <div className="micro-label text-[10px] mb-1.5 truncate">{label}</div>
      <div className="flex items-center justify-center gap-1.5">
        <button
          type="button"
          disabled={disabled || value <= min}
          onClick={() => onChange(Math.max(min, value - step))}
          aria-label={`${label} verringern`}
          className="h-8 w-8 rounded-lg bf-card bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
        >
          <Minus size={14} />
        </button>
        <span className="font-mono-num text-sm font-semibold min-w-[3.1rem]">
          {disabled ? '—' : `${value}${unit}`}
        </span>
        <button
          type="button"
          disabled={disabled || value >= max}
          onClick={() => onChange(Math.min(max, value + step))}
          aria-label={`${label} erhöhen`}
          className="h-8 w-8 rounded-lg bf-card bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}

export function WorkoutBuilderModal({
  initial,
  exercises,
  onSave,
  onClose,
}: WorkoutBuilderModalProps) {
  const isEditing = Boolean(initial);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [isFavorite, setIsFavorite] = useState(initial?.isFavorite ?? false);
  const [blocks, setBlocks] = useState<DraftBlock[]>(() => initialToDraftBlocks(initial));

  const [openPickerUid, setOpenPickerUid] = useState<string | null>(null);
  const [pickerCategory, setPickerCategory] = useState<PickerCategory>('all');
  const [pickerQuery, setPickerQuery] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, ExerciseDto>();
    for (const ex of exercises) {
      map.set(ex.id, ex);
    }
    return map;
  }, [exercises]);

  const liveTimeline = useMemo(() => {
    const timelineBlocks: TimelineBlockInput[] = blocks.map((blk) => ({
      id: blk.uid,
      title: blk.title || 'Block',
      blockType: blk.blockType,
      rounds: blk.rounds,
      workSec: blk.workSec,
      restSec: blk.blockType === 'emom' ? 0 : blk.restSec,
      roundRestSec: blk.roundRestSec,
      switchSec: blk.switchSec,
      unilateralMode: blk.unilateralMode,
      exercises: blk.exercises
        .map((entry) => {
          const ex = exerciseMap.get(entry.exerciseId);
          if (!ex) return null;
          return {
            id: ex.id,
            nameDe: ex.nameDe,
            shortCue: ex.shortCue,
            category: ex.category,
            isUnilateral: ex.isUnilateral,
            primaryMuscles: ex.primaryMuscles,
            targetReps: entry.notes.trim() || null,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null),
    }));

    return createWorkoutTimeline(timelineBlocks, {
      prepSec: 5,
      blockTransitionSec: 12,
    });
  }, [blocks, exerciseMap]);

  const liveMinutes = Math.max(1, Math.round(liveTimeline.totalDurationMs / 60_000));

  const filteredPickerExercises = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (pickerCategory !== 'all' && ex.category !== pickerCategory) {
        return false;
      }
      if (!q) return true;
      const muscleText = ex.primaryMuscles
        .map((m) => MUSCLE_LABELS_DE[m] ?? m)
        .join(' ')
        .toLowerCase();
      return (
        ex.nameDe.toLowerCase().includes(q) ||
        ex.shortCue.toLowerCase().includes(q) ||
        muscleText.includes(q)
      );
    });
  }, [exercises, pickerCategory, pickerQuery]);

  const updateBlock = (uid: string, updater: (blk: DraftBlock) => DraftBlock) => {
    setBlocks((prev) => prev.map((b) => (b.uid === uid ? updater(b) : b)));
  };

  const handleAddBlock = () => {
    if (blocks.length >= 12) return;
    setBlocks((prev) => [...prev, createDefaultBlock(prev.length)]);
  };

  const handleMoveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    setBlocks((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      if (moved) next.splice(target, 0, moved);
      return next;
    });
  };

  const handleDuplicateBlock = (index: number) => {
    if (blocks.length >= 12) return;
    setBlocks((prev) => {
      const src = prev[index];
      if (!src) return prev;
      const copy: DraftBlock = {
        ...src,
        uid: nextUid('blk'),
        title: `${src.title} (Kopie)`.slice(0, 80),
        exercises: src.exercises.map((e) => ({ ...e, uid: nextUid('ex') })),
      };
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  };

  const handleRemoveBlock = (uid: string) => {
    if (blocks.length <= 1) return;
    setBlocks((prev) => prev.filter((b) => b.uid !== uid));
    if (openPickerUid === uid) setOpenPickerUid(null);
  };

  const handleBlockTypeChange = (uid: string, nextType: 'interval' | 'emom' | 'hold') => {
    updateBlock(uid, (blk) => {
      if (blk.blockType === nextType) return blk;
      if (nextType === 'emom') {
        return {
          ...blk,
          blockType: 'emom',
          workSec: 60,
          restSec: 0,
        };
      }
      if (nextType === 'hold') {
        return {
          ...blk,
          blockType: 'hold',
          workSec: blk.blockType === 'emom' ? 45 : blk.workSec,
          restSec: blk.restSec === 0 ? 10 : blk.restSec,
          switchSec: blk.switchSec === 0 ? 6 : blk.switchSec,
          unilateralMode: 'sequential_sides',
        };
      }
      return {
        ...blk,
        blockType: 'interval',
        workSec: blk.blockType === 'emom' ? 40 : blk.workSec,
        restSec: blk.restSec === 0 ? 20 : blk.restSec,
      };
    });
  };

  const handleAddExerciseToBlock = (blockUid: string, exerciseId: string) => {
    updateBlock(blockUid, (blk) => {
      if (blk.exercises.length >= 30) return blk;
      return {
        ...blk,
        exercises: [...blk.exercises, { uid: nextUid('ex'), exerciseId, notes: '' }],
      };
    });
  };

  const handleMoveExercise = (blockUid: string, exIndex: number, direction: -1 | 1) => {
    updateBlock(blockUid, (blk) => {
      const target = exIndex + direction;
      if (target < 0 || target >= blk.exercises.length) return blk;
      const next = [...blk.exercises];
      const [moved] = next.splice(exIndex, 1);
      if (moved) next.splice(target, 0, moved);
      return { ...blk, exercises: next };
    });
  };

  const handleRemoveExercise = (blockUid: string, exUid: string) => {
    updateBlock(blockUid, (blk) => ({
      ...blk,
      exercises: blk.exercises.filter((e) => e.uid !== exUid),
    }));
  };

  const handleExerciseNoteChange = (blockUid: string, exUid: string, notes: string) => {
    updateBlock(blockUid, (blk) => ({
      ...blk,
      exercises: blk.exercises.map((e) => (e.uid === exUid ? { ...e, notes } : e)),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 2) {
      setError('Bitte gib einen Workout-Titel mit mindestens 2 Zeichen ein.');
      return;
    }

    if (blocks.length === 0) {
      setError('Ein Workout braucht mindestens einen Block.');
      return;
    }

    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i]!;
      if (blk.title.trim().length < 1) {
        setError(`Block ${i + 1} braucht einen Namen.`);
        return;
      }
      if (blk.workSec < 5) {
        setError(`Block ${i + 1}: Arbeits-/Haltezeit muss mindestens 5 Sekunden betragen.`);
        return;
      }
      if (blk.rounds < 1) {
        setError(`Block ${i + 1}: Mindestens 1 Runde erforderlich.`);
        return;
      }
    }

    const candidate: CreateWorkoutInput = {
      title: title.trim(),
      description: description.trim(),
      isFavorite,
      blocks: blocks.map((blk) => ({
        title: blk.title.trim(),
        blockType: blk.blockType,
        rounds: blk.rounds,
        workSec: blk.workSec,
        restSec: blk.blockType === 'emom' ? 0 : blk.restSec,
        roundRestSec: blk.roundRestSec,
        switchSec: blk.switchSec,
        unilateralMode: blk.unilateralMode,
        exercises: blk.exercises.map((entry) => ({
          exerciseId: entry.exerciseId,
          notes: entry.notes.trim().slice(0, 60),
        })),
      })),
    };

    const parsed = createWorkoutInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Bitte prüfe deine Workout-Eingaben.');
      return;
    }

    setSaving(true);
    try {
      await onSave(parsed.data, initial?.id);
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
        className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto bf-hero rounded-t-[1.75rem] sm:rounded-[1.75rem] p-5 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-5 pb-3.5 border-b border-[var(--hairline)]">
          <div className="min-w-0">
            <p className="micro-label">
              {isEditing ? 'Eigenes Workout bearbeiten' : 'Multi-Block Workout-Builder'}
            </p>
            <h2 className="font-display text-3xl font-bold tracking-wide mt-0.5 truncate">
              {isEditing ? initial?.title : 'Neues Workout bauen'}
            </h2>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono-num text-xs font-semibold"
                style={{
                  background: 'var(--phase-work-soft)',
                  color: 'var(--phase-work-from)',
                }}
              >
                <Clock size={13} />
                {formatClockMs(liveTimeline.totalDurationMs)} · ~{liveMinutes} Min
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono-num text-xs bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
                <Layers size={13} />
                {blocks.length} {blocks.length === 1 ? 'Block' : 'Blöcke'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="h-10 w-10 rounded-xl bf-card bf-tactile flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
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

          {/* Meta: Title, Favorite, Description */}
          <div className="space-y-3.5">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <label className="micro-label block mb-1.5" htmlFor="wk-title">
                  Workout-Titel *
                </label>
                <input
                  id="wk-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="z. B. Feierabend-Kettlebell Mix"
                  maxLength={90}
                  className="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm focus:outline-none focus:border-[var(--phase-work-from)]"
                />
              </div>

              <div className="sm:w-44">
                <span className="micro-label block mb-1.5">Favorit</span>
                <button
                  type="button"
                  onClick={() => setIsFavorite((prev) => !prev)}
                  aria-pressed={isFavorite}
                  className="w-full h-11 px-3.5 rounded-xl text-xs font-semibold bf-tactile border flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    background: isFavorite ? 'var(--phase-work-soft)' : 'var(--surface-subtle)',
                    borderColor: isFavorite ? 'var(--phase-work-from)' : 'var(--hairline)',
                    color: isFavorite ? 'var(--phase-work-from)' : 'var(--text-secondary)',
                  }}
                >
                  <Star size={15} fill={isFavorite ? 'currentColor' : 'none'} />
                  {isFavorite ? 'Favorisiert' : 'Als Favorit'}
                </button>
              </div>
            </div>

            <div>
              <label className="micro-label block mb-1.5" htmlFor="wk-desc">
                Kurzbeschreibung (optional)
              </label>
              <input
                id="wk-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="z. B. Warm-up, knackiger Kraft-Zirkel und entspanntes Dehnen."
                maxLength={320}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm focus:outline-none focus:border-[var(--phase-work-from)]"
              />
            </div>
          </div>

          {/* Blocks */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="micro-label">Trainingsblöcke ({blocks.length}/12)</p>
              <button
                type="button"
                disabled={blocks.length >= 12}
                onClick={handleAddBlock}
                className="h-9 px-3.5 rounded-xl text-xs font-semibold bf-card bf-tactile inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                style={{ color: 'var(--phase-work-from)' }}
              >
                <Plus size={14} />
                Block hinzufügen
              </button>
            </div>

            {blocks.map((blk, bIdx) => {
              const isEmom = blk.blockType === 'emom';
              const isHold = blk.blockType === 'hold';
              const isPickerOpen = openPickerUid === blk.uid;

              // Count occurrences of each exercise inside this block for helpful picker badges
              const countsInBlock = new Map<string, number>();
              for (const entry of blk.exercises) {
                countsInBlock.set(entry.exerciseId, (countsInBlock.get(entry.exerciseId) ?? 0) + 1);
              }

              return (
                <section
                  key={blk.uid}
                  className="bf-card rounded-2xl p-4 sm:p-5 space-y-4"
                >
                  {/* Block Top Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                      <span
                        className="font-mono-num text-[11px] font-bold px-2.5 py-1 rounded-lg shrink-0"
                        style={{
                          background: isHold
                            ? 'var(--phase-stretch-soft)'
                            : 'var(--phase-work-soft)',
                          color: isHold
                            ? 'var(--phase-stretch-from)'
                            : 'var(--phase-work-from)',
                        }}
                      >
                        Block {bIdx + 1}
                      </span>
                      <input
                        type="text"
                        value={blk.title}
                        onChange={(e) =>
                          updateBlock(blk.uid, (curr) => ({ ...curr, title: e.target.value }))
                        }
                        placeholder="Block-Name"
                        maxLength={80}
                        className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] text-sm font-medium focus:outline-none focus:border-[var(--phase-work-from)]"
                      />
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={bIdx === 0}
                        onClick={() => handleMoveBlock(bIdx, -1)}
                        aria-label="Block nach oben"
                        className="h-9 w-9 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronUp size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={bIdx === blocks.length - 1}
                        onClick={() => handleMoveBlock(bIdx, 1)}
                        aria-label="Block nach unten"
                        className="h-9 w-9 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
                      >
                        <ChevronDown size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={blocks.length >= 12}
                        onClick={() => handleDuplicateBlock(bIdx)}
                        aria-label="Block duplizieren"
                        title="Block duplizieren"
                        className="h-9 w-9 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={blocks.length <= 1}
                        onClick={() => handleRemoveBlock(blk.uid)}
                        aria-label="Block entfernen"
                        title="Block entfernen"
                        className="h-9 w-9 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
                        style={{ color: blocks.length > 1 ? 'var(--phase-switch-from)' : undefined }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Block Type Pills + Unilateral Toggle */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="grid grid-cols-3 gap-1.5 flex-1">
                      {BLOCK_TYPE_OPTIONS.map((opt) => {
                        const active =
                          opt.id === 'interval'
                            ? blk.blockType !== 'emom' && blk.blockType !== 'hold'
                            : blk.blockType === opt.id;
                        const accentFrom =
                          opt.id === 'hold'
                            ? 'var(--phase-stretch-from)'
                            : opt.id === 'emom'
                              ? 'var(--phase-rest-from)'
                              : 'var(--phase-work-from)';
                        const accentSoft =
                          opt.id === 'hold'
                            ? 'var(--phase-stretch-soft)'
                            : opt.id === 'emom'
                              ? 'var(--phase-rest-soft)'
                              : 'var(--phase-work-soft)';
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleBlockTypeChange(blk.uid, opt.id)}
                            className="h-9 px-2.5 rounded-xl text-xs font-semibold bf-tactile border cursor-pointer"
                            style={{
                              background: active ? accentSoft : 'var(--surface-subtle)',
                              borderColor: active ? accentFrom : 'var(--hairline)',
                              color: active ? accentFrom : 'var(--text-secondary)',
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-1 bg-[var(--surface-subtle)] border border-[var(--hairline)] rounded-xl p-1 shrink-0">
                      {(
                        [
                          { id: 'sequential_sides', label: 'L/R direkt' },
                          { id: 'alternate_rounds', label: 'L/R abwechselnd' },
                        ] as const
                      ).map((mode) => {
                        const active = blk.unilateralMode === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() =>
                              updateBlock(blk.uid, (curr) => ({
                                ...curr,
                                unilateralMode: mode.id as UnilateralMode,
                              }))
                            }
                            className="h-7 px-2.5 rounded-lg text-[11px] font-semibold bf-tactile cursor-pointer"
                            style={{
                              background: active ? 'var(--card-surface)' : 'transparent',
                              color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                            }}
                          >
                            {mode.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Numeric Steppers */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <NumericStepper
                      label="Runden"
                      value={blk.rounds}
                      min={1}
                      max={60}
                      step={1}
                      onChange={(rounds) =>
                        updateBlock(blk.uid, (curr) => ({ ...curr, rounds }))
                      }
                    />
                    <NumericStepper
                      label={isHold ? 'Halten (s)' : isEmom ? 'Takt (s)' : 'Arbeit (s)'}
                      value={blk.workSec}
                      unit="s"
                      min={5}
                      max={3600}
                      step={5}
                      onChange={(workSec) =>
                        updateBlock(blk.uid, (curr) => ({ ...curr, workSec }))
                      }
                    />
                    <NumericStepper
                      label="Pause (s)"
                      value={blk.restSec}
                      unit="s"
                      min={0}
                      max={600}
                      step={5}
                      disabled={isEmom}
                      onChange={(restSec) =>
                        updateBlock(blk.uid, (curr) => ({ ...curr, restSec }))
                      }
                    />
                    <NumericStepper
                      label="Rundenpause"
                      value={blk.roundRestSec}
                      unit="s"
                      min={0}
                      max={600}
                      step={5}
                      onChange={(roundRestSec) =>
                        updateBlock(blk.uid, (curr) => ({ ...curr, roundRestSec }))
                      }
                    />
                    <NumericStepper
                      label="Seitenwechsel"
                      value={blk.switchSec}
                      unit="s"
                      min={0}
                      max={30}
                      step={1}
                      onChange={(switchSec) =>
                        updateBlock(blk.uid, (curr) => ({ ...curr, switchSec }))
                      }
                    />
                  </div>

                  {/* Exercises inside Block */}
                  <div className="space-y-2.5 pt-2 border-t border-[var(--hairline)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="micro-label">
                        Übungen im Block ({blk.exercises.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (isPickerOpen) {
                            setOpenPickerUid(null);
                          } else {
                            setOpenPickerUid(blk.uid);
                            setPickerQuery('');
                            setPickerCategory(isHold ? 'stretching' : 'all');
                          }
                        }}
                        className="h-8 px-3 rounded-lg text-xs font-semibold bf-tactile border inline-flex items-center gap-1.5 cursor-pointer"
                        style={{
                          background: isPickerOpen
                            ? 'var(--phase-work-soft)'
                            : 'var(--surface-subtle)',
                          borderColor: isPickerOpen
                            ? 'var(--phase-work-from)'
                            : 'var(--hairline)',
                          color: isPickerOpen
                            ? 'var(--phase-work-from)'
                            : 'var(--text-primary)',
                        }}
                      >
                        <Plus size={13} />
                        {isPickerOpen ? 'Auswahl schließen' : 'Übung hinzufügen'}
                      </button>
                    </div>

                    {blk.exercises.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)] rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2.5">
                        Noch keine Übungen im Block — tippe auf „Übung hinzufügen“ (oder lass ihn
                        leer für einen freien Timer-Block).
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {blk.exercises.map((entry, eIdx) => {
                          const ex = exerciseMap.get(entry.exerciseId);
                          return (
                            <div
                              key={entry.uid}
                              className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] p-2.5 flex flex-col sm:flex-row sm:items-center gap-2"
                            >
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                <span className="font-mono-num text-xs text-[var(--text-muted)] w-5 shrink-0">
                                  {String(eIdx + 1).padStart(2, '0')}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-sm font-medium truncate">
                                      {ex?.nameDe ?? entry.exerciseId}
                                    </span>
                                    {ex?.isUnilateral && (
                                      <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--card-surface)] text-[var(--text-secondary)] shrink-0">
                                        L/R
                                      </span>
                                    )}
                                  </div>
                                  {ex && (
                                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                                      {CATEGORY_LABELS_DE[ex.category]} · {ex.shortCue}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <input
                                  type="text"
                                  value={entry.notes}
                                  onChange={(e) =>
                                    handleExerciseNoteChange(blk.uid, entry.uid, e.target.value)
                                  }
                                  placeholder="Ziel z. B. 12× / 8/Seite"
                                  maxLength={60}
                                  className="flex-1 sm:w-36 h-8 px-2.5 rounded-lg bf-card text-xs focus:outline-none focus:border-[var(--phase-work-from)]"
                                />
                                <button
                                  type="button"
                                  disabled={eIdx === 0}
                                  onClick={() => handleMoveExercise(blk.uid, eIdx, -1)}
                                  aria-label="Übung nach oben"
                                  className="h-8 w-8 rounded-lg bf-card bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
                                >
                                  <ChevronUp size={14} />
                                </button>
                                <button
                                  type="button"
                                  disabled={eIdx === blk.exercises.length - 1}
                                  onClick={() => handleMoveExercise(blk.uid, eIdx, 1)}
                                  aria-label="Übung nach unten"
                                  className="h-8 w-8 rounded-lg bf-card bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
                                >
                                  <ChevronDown size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveExercise(blk.uid, entry.uid)}
                                  aria-label="Übung entfernen"
                                  className="h-8 w-8 rounded-lg bf-card bf-tactile flex items-center justify-center cursor-pointer"
                                  style={{ color: 'var(--phase-switch-from)' }}
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Inline Toggleable Exercise Picker */}
                    {isPickerOpen && (
                      <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--hairline-strong)] p-3.5 space-y-3">
                        <div className="flex flex-wrap gap-1.5">
                          {PICKER_CATEGORIES.map((cat) => {
                            const active = pickerCategory === cat.id;
                            const isCalmCat = cat.id === 'stretching' || cat.id === 'yoga';
                            const accentFrom = isCalmCat
                              ? 'var(--phase-stretch-from)'
                              : 'var(--phase-work-from)';
                            const accentSoft = isCalmCat
                              ? 'var(--phase-stretch-soft)'
                              : 'var(--phase-work-soft)';
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => setPickerCategory(cat.id)}
                                className="h-8 px-2.5 rounded-lg text-xs font-semibold bf-tactile border cursor-pointer"
                                style={{
                                  background: active ? accentSoft : 'var(--card-surface)',
                                  borderColor: active ? accentFrom : 'var(--hairline)',
                                  color: active ? accentFrom : 'var(--text-secondary)',
                                }}
                              >
                                {cat.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="relative">
                          <Search
                            size={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                          />
                          <input
                            type="text"
                            value={pickerQuery}
                            onChange={(e) => setPickerQuery(e.target.value)}
                            placeholder="Übung oder Muskel suchen…"
                            className="w-full h-10 pl-9 pr-8 rounded-xl bf-card text-sm focus:outline-none focus:border-[var(--phase-work-from)]"
                          />
                          {pickerQuery && (
                            <button
                              type="button"
                              onClick={() => setPickerQuery('')}
                              aria-label="Suche leeren"
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] cursor-pointer"
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>

                        <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
                          {filteredPickerExercises.length === 0 ? (
                            <p className="text-xs text-[var(--text-muted)] text-center py-4">
                              Keine passenden Übungen gefunden.
                            </p>
                          ) : (
                            filteredPickerExercises.map((ex) => {
                              const count = countsInBlock.get(ex.id) ?? 0;
                              const isCalmEx =
                                ex.category === 'stretching' || ex.category === 'yoga';
                              return (
                                <button
                                  key={ex.id}
                                  type="button"
                                  disabled={blk.exercises.length >= 30}
                                  onClick={() => handleAddExerciseToBlock(blk.uid, ex.id)}
                                  className="w-full bf-card bf-tactile rounded-xl px-3 py-2 text-left flex items-center justify-between gap-2 disabled:opacity-45 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-sm font-medium truncate">
                                        {ex.nameDe}
                                      </span>
                                      <span
                                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0"
                                        style={{
                                          background: isCalmEx
                                            ? 'var(--phase-stretch-soft)'
                                            : 'var(--phase-work-soft)',
                                          color: isCalmEx
                                            ? 'var(--phase-stretch-from)'
                                            : 'var(--phase-work-from)',
                                        }}
                                      >
                                        {CATEGORY_LABELS_DE[ex.category]}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                                      {ex.shortCue}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {count > 0 && (
                                      <span
                                        className="font-mono-num text-[11px] font-semibold px-2 py-0.5 rounded-full"
                                        style={{
                                          background: 'var(--phase-work-soft)',
                                          color: 'var(--phase-work-from)',
                                        }}
                                      >
                                        ×{count}
                                      </span>
                                    )}
                                    <span className="h-7 w-7 rounded-lg bg-[var(--surface-subtle)] flex items-center justify-center text-[var(--phase-work-from)]">
                                      <Plus size={14} />
                                    </span>
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Footer Submit */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--hairline)]">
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
              {saving
                ? 'Speichert…'
                : isEditing
                  ? 'Änderungen speichern'
                  : 'Workout speichern'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
