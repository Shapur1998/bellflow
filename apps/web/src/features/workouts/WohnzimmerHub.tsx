import {
  createWorkoutTimeline,
  formatClockMs,
  type TimelineBlockInput,
  type WorkoutDto,
  type ProfileDto,
} from '@bellflow/core';
import {
  Clock,
  Flame,
  Minus,
  Moon,
  Play,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Timer,
  Users,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { BrandMark } from '../../shared/BrandMark';
import type { ResolvedTheme } from '../../shared/theme';
import type { ActiveAudience } from '../player/WorkoutPlayer';

interface WohnzimmerHubProps {
  profiles: ProfileDto[];
  workouts: WorkoutDto[];
  audience: ActiveAudience;
  onAudienceChange: (next: ActiveAudience) => void;
  theme: ResolvedTheme;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onStartWorkout: (title: string, blocks: TimelineBlockInput[]) => void;
}

const FREE_PRESETS = [
  { label: '40 / 20', workSec: 40, restSec: 20, rounds: 10, blockType: 'interval' as const },
  { label: '30 / 15', workSec: 30, restSec: 15, rounds: 12, blockType: 'interval' as const },
  { label: '45 / 15', workSec: 45, restSec: 15, rounds: 8, blockType: 'interval' as const },
  { label: 'EMOM 10×', workSec: 60, restSec: 0, rounds: 10, blockType: 'emom' as const },
];

function workoutDurationLabel(workout: WorkoutDto): string {
  const tl = createWorkoutTimeline(
    workout.blocks.map((b) => ({
      ...b,
      exercises: b.exercises.map((e) => ({
        id: e.id,
        nameDe: e.nameDe,
        shortCue: e.shortCue,
        category: e.category,
        isUnilateral: e.isUnilateral,
        primaryMuscles: e.primaryMuscles,
      })),
    })),
    { prepSec: 5, blockTransitionSec: 12 },
  );
  return `${Math.max(1, Math.round(tl.totalDurationMs / 60000))} Min`;
}

export function WohnzimmerHub({
  profiles,
  workouts,
  audience,
  onAudienceChange,
  theme,
  onToggleTheme,
  onOpenSettings,
  onStartWorkout,
}: WohnzimmerHubProps) {
  const [freeWork, setFreeWork] = useState(40);
  const [freeRest, setFreeRest] = useState(20);
  const [freeRounds, setFreeRounds] = useState(10);
  const [freeType, setFreeType] = useState<'interval' | 'emom'>('interval');

  const freeTotalMs =
    5000 +
    freeRounds * freeWork * 1000 +
    (freeType === 'interval' ? Math.max(0, freeRounds - 1) * freeRest * 1000 : 0);

  const launchPresetWorkout = (workout: WorkoutDto) => {
    const blocks: TimelineBlockInput[] = workout.blocks.map((b) => ({
      id: b.id,
      title: b.title,
      blockType: b.blockType,
      rounds: b.rounds,
      workSec: b.workSec,
      restSec: b.restSec,
      roundRestSec: b.roundRestSec,
      switchSec: b.switchSec,
      unilateralMode: b.unilateralMode,
      exercises: b.exercises.map((e) => ({
        id: e.id,
        nameDe: e.nameDe,
        shortCue: e.shortCue,
        category: e.category,
        isUnilateral: e.isUnilateral,
        primaryMuscles: e.primaryMuscles,
      })),
    }));
    onStartWorkout(workout.title, blocks);
  };

  const launchFreeTimer = () => {
    onStartWorkout(
      freeType === 'emom'
        ? `Freier EMOM (${freeRounds} Min)`
        : `Freier Timer (${freeWork}/${freeRest})`,
      [
        {
          id: 'free-block',
          title: freeType === 'emom' ? 'EMOM 60s' : `Intervall ${freeWork}s / ${freeRest}s`,
          blockType: freeType === 'emom' ? 'emom' : 'free',
          rounds: freeRounds,
          workSec: freeWork,
          restSec: freeType === 'emom' ? 0 : freeRest,
          roundRestSec: 0,
          switchSec: 0,
          unilateralMode: 'alternate_rounds',
          exercises: [],
        },
      ],
    );
  };

  return (
    <div className="relative min-h-[100dvh] safe-shell overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bf-ambient-glow"
        style={{
          background:
            'radial-gradient(circle at 18% 8%, var(--phase-work-glow) 0%, transparent 45%), radial-gradient(circle at 86% 18%, var(--phase-stretch-glow) 0%, transparent 42%)',
        }}
      />

      <div className="relative z-10 max-w-5xl mx-auto space-y-6 pb-8">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandMark size={42} />
            <div>
              <h1 className="font-display text-3xl font-bold tracking-wide leading-none">
                BELLFLOW
              </h1>
              <p className="micro-label mt-0.5">Kugel &amp; Flow</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Theme umschalten"
              className="h-11 px-3.5 rounded-xl bf-card bf-tactile flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              <span className="hidden sm:inline">
                {theme === 'dark' ? 'Warm Airy' : 'Atelier Dusk'}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Einstellungen öffnen"
              className="h-11 w-11 rounded-xl bf-card bf-tactile flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Settings size={18} />
            </button>
          </div>
        </header>

        {/* 1-Tap Audience Switch: Wer trainiert heute? */}
        <section className="bf-hero rounded-[1.75rem] p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="micro-label">Wer trainiert heute?</p>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">
                Kein Ausloggen nötig — Gewichte &amp; Anzeige passen sich sofort an.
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
        </section>

        {/* Ready-to-launch 1-Click Workouts */}
        <section className="space-y-3">
          <div className="flex items-end justify-between px-1">
            <div>
              <p className="micro-label">Sofort loslegen</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide mt-0.5">
                1-Klick-Workouts
              </h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              Kein Suchen · Direkt im Timer
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {workouts.map((wk) => {
              const firstBlock = wk.blocks[0];
              const isStretch = firstBlock?.blockType === 'hold';
              const accentFrom = isStretch ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)';
              const accentTo = isStretch ? 'var(--phase-stretch-to)' : 'var(--phase-work-to)';
              const accentSoft = isStretch ? 'var(--phase-stretch-soft)' : 'var(--phase-work-soft)';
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
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
                        style={{ background: accentSoft, color: accentFrom }}
                      >
                        {isStretch ? <Sparkles size={13} /> : <Flame size={13} />}
                        {isStretch ? 'Dehnen & Yoga' : firstBlock?.blockType === 'emom' ? 'EMOM' : 'Kettlebell'}
                      </span>
                      <span className="font-mono-num text-xs text-[var(--text-secondary)] inline-flex items-center gap-1">
                        <Clock size={13} />
                        {workoutDurationLabel(wk)}
                      </span>
                    </div>

                    <h3 className="font-display text-2xl font-bold tracking-wide">{wk.title}</h3>
                    <p className="text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                      {wk.description}
                    </p>

                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {previewExercises.map((name) => (
                        <span
                          key={name}
                          className="text-xs px-2.5 py-0.5 rounded-lg bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => launchPresetWorkout(wk)}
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
        </section>

        {/* Free Timer (Zero-Exercise Quick Launch) */}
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
                  freeType === p.blockType &&
                  freeWork === p.workSec &&
                  freeRest === p.restSec &&
                  freeRounds === p.rounds;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setFreeType(p.blockType);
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

          <div className="grid grid-cols-3 gap-2.5 sm:gap-4 mb-4">
            <div className="rounded-2xl bg-[var(--surface-subtle)] p-3 text-center">
              <div className="micro-label mb-2">Arbeit</div>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setFreeWork((v) => Math.max(10, v - 5))}
                  className="h-9 w-9 rounded-lg bf-card bf-tactile flex items-center justify-center cursor-pointer"
                  aria-label="Arbeit verringern"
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
                  aria-label="Arbeit erhöhen"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--surface-subtle)] p-3 text-center">
              <div className="micro-label mb-2">Pause</div>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={freeType === 'emom'}
                  onClick={() => setFreeRest((v) => Math.max(0, v - 5))}
                  className="h-9 w-9 rounded-lg bf-card bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
                  aria-label="Pause verringern"
                >
                  <Minus size={15} />
                </button>
                <span className="font-mono-num text-base sm:text-lg font-semibold w-12">
                  {freeType === 'emom' ? '—' : `${freeRest}s`}
                </span>
                <button
                  type="button"
                  disabled={freeType === 'emom'}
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
              background: 'linear-gradient(135deg, var(--phase-rest-from), var(--phase-rest-to))',
            }}
          >
            <Play size={16} fill="currentColor" />
            Freien Timer starten · {formatClockMs(freeTotalMs)}
          </button>
        </section>

        <footer className="text-center text-xs text-[var(--text-muted)] pt-2">
          BellFlow · Etappe 1 Live-Vorschau · Katalog, SVG-Muskelkarte, Workout-Builder &amp; Verlauf
          folgen in Etappen 2–5
        </footer>
      </div>
    </div>
  );
}
