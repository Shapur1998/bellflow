import {
  formatClockMs,
  type ProfileDto,
  type TimelineBlockInput,
  type WorkoutDto,
} from '@bellflow/core';
import {
  BookOpen,
  Clock,
  Flame,
  ListChecks,
  Minus,
  Play,
  Plus,
  Sparkles,
  Timer,
  User,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import type { ActiveAudience } from '../player/WorkoutPlayer';
import {
  isCalmWorkout,
  workoutDurationLabel,
  workoutToTimelineBlocks,
} from './workoutUtils';

interface WohnzimmerHubProps {
  profiles: ProfileDto[];
  workouts: WorkoutDto[];
  exerciseCount: number;
  audience: ActiveAudience;
  onAudienceChange: (next: ActiveAudience) => void;
  onStartWorkout: (title: string, blocks: TimelineBlockInput[]) => void;
  onNavigateTab: (tab: 'catalog' | 'workouts') => void;
}

type FreeTimerMode = 'interval' | 'emom' | 'hold';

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

export function WohnzimmerHub({
  profiles,
  workouts,
  exerciseCount,
  audience,
  onAudienceChange,
  onStartWorkout,
  onNavigateTab,
}: WohnzimmerHubProps) {
  const [freeWork, setFreeWork] = useState(40);
  const [freeRest, setFreeRest] = useState(20);
  const [freeRounds, setFreeRounds] = useState(10);
  const [freeMode, setFreeMode] = useState<FreeTimerMode>('interval');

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

  return (
    <div className="space-y-6">
      {/* 1-Tap Audience Switch: Wer trainiert heute? */}
      <section className="bf-hero rounded-[1.75rem] p-4 sm:p-5">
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
          <button
            type="button"
            onClick={() => onNavigateTab('workouts')}
            className="text-xs font-semibold text-[var(--phase-work-from)] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <ListChecks size={14} />
            Alle Details ansehen
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {workouts.map((wk) => {
            const calm = isCalmWorkout(wk);
            const isEmom = wk.blocks.some((b) => b.blockType === 'emom');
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
                  onClick={() => onStartWorkout(wk.title, workoutToTimelineBlocks(wk))}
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
