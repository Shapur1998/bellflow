import { Pause, Play, Wind } from 'lucide-react';
import { useEffect, useState } from 'react';
import { STOP_MOTION_MANIFEST } from './stopMotionManifest';
import type { BreathCue } from './types';

export function hasStopMotion(exerciseId: string): boolean {
  const spec = STOP_MOTION_MANIFEST[exerciseId];
  return Boolean(spec && spec.frames.length > 0);
}

function prefersReducedMotion(): boolean {
  try {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

const BREATH_META: Record<
  BreathCue,
  { labelDe: string; bg: string; fg: string; border: string }
> = {
  in: {
    labelDe: 'Einatmen',
    bg: 'var(--phase-stretch-soft)',
    fg: 'var(--phase-stretch-from)',
    border: 'var(--phase-stretch-from)',
  },
  out: {
    labelDe: 'Ausatmen',
    bg: 'var(--phase-work-soft)',
    fg: 'var(--phase-work-from)',
    border: 'var(--phase-work-from)',
  },
  hold: {
    labelDe: 'Halten',
    bg: 'var(--phase-rest-soft)',
    fg: 'var(--phase-rest-from)',
    border: 'var(--phase-rest-from)',
  },
};

export interface ExerciseMotionStageProps {
  exerciseId: string;
  accentTone?: 'work' | 'stretch';
}

export function ExerciseMotionStage({
  exerciseId,
  accentTone,
}: ExerciseMotionStageProps) {
  const stopSpec = STOP_MOTION_MANIFEST[exerciseId] ?? null;
  const frames = stopSpec?.frames ?? [];

  const [isPlaying, setIsPlaying] = useState<boolean>(() => !prefersReducedMotion());
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [activePhase, setActivePhase] = useState<number>(0);

  // Reset phase cleanly when switching to a different exercise
  useEffect(() => {
    setActivePhase(0);
    setIsPlaying(!prefersReducedMotion());
  }, [exerciseId]);

  // Preload all 4 WebP frames eagerly so stop-motion frame transitions never flicker
  useEffect(() => {
    if (!stopSpec || typeof Image === 'undefined') return;
    const preloaded = stopSpec.frames.map((frame) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = frame.src;
      return img;
    });
    return () => {
      preloaded.length = 0;
    };
  }, [stopSpec]);

  // Stop-motion discrete phase playback timer
  useEffect(() => {
    if (!isPlaying || frames.length === 0) return;
    const currentMeta = frames[activePhase] ?? frames[0];
    const baseMs = currentMeta?.durationMs ?? 1050;
    const delayMs = Math.max(250, Math.round(baseMs / speed));

    const timerId = window.setTimeout(() => {
      setActivePhase((prev) => (prev + 1) % frames.length);
    }, delayMs);

    return () => window.clearTimeout(timerId);
  }, [isPlaying, activePhase, speed, frames]);

  if (!stopSpec || frames.length === 0) return null;

  const currentPhaseIndex = activePhase < frames.length ? activePhase : 0;
  const currentPhase = frames[currentPhaseIndex];
  if (!currentPhase) return null;

  const isStretch = (accentTone ?? stopSpec.accentTone) === 'stretch';
  const accentFrom = isStretch ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)';
  const accentTo = isStretch ? 'var(--phase-stretch-to)' : 'var(--phase-work-to)';
  const accentSoft = isStretch ? 'var(--phase-stretch-soft)' : 'var(--phase-work-soft)';
  const breathInfo = BREATH_META[currentPhase.breath];

  const handleJumpPhase = (index: number) => {
    setActivePhase(index);
    setIsPlaying(false);
  };

  return (
    <div className="bf-card rounded-2xl p-3.5 sm:p-4 space-y-3">
      {/* Clean Header: Title + Subtle Phase Pill */}
      <div className="flex items-center justify-between gap-2">
        <span className="micro-label">Bewegungsablauf</span>
        <span
          className="px-2.5 py-0.5 rounded-full font-mono-num text-[11px] font-semibold border"
          style={{
            background: 'var(--surface-subtle)',
            borderColor: 'var(--hairline)',
            color: 'var(--text-secondary)',
          }}
        >
          Phase {currentPhaseIndex + 1}/{frames.length}
        </span>
      </div>

      {/* Rounded 4:3 Studio Frame (all 4 WebP frames mounted for zero-flicker swap) */}
      <div
        className="relative w-full aspect-[4/3] max-h-[280px] rounded-2xl overflow-hidden border"
        style={{
          background: '#F4EFE8',
          borderColor: 'var(--hairline)',
        }}
      >
        <div className="relative w-full h-full">
          {frames.map((frame, idx) => {
            const visible = idx === currentPhaseIndex;
            return (
              <img
                key={frame.src}
                src={frame.src}
                alt={`${frame.labelDe} – ${frame.cueDe}`}
                loading="eager"
                decoding="async"
                draggable={false}
                className="absolute inset-0 w-full h-full object-contain p-1.5 select-none transition-opacity duration-150"
                style={{
                  opacity: visible ? 1 : 0,
                  pointerEvents: visible ? 'auto' : 'none',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Live Synced Phase Micro-Cue + German Breathing Badge */}
      <div
        className="rounded-xl px-3.5 py-2.5 border space-y-1"
        style={{
          background: accentSoft,
          borderColor: 'var(--hairline)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold tracking-wide" style={{ color: accentFrom }}>
            {currentPhaseIndex + 1}. {currentPhase.labelDe}
          </span>
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
            style={{
              background: breathInfo.bg,
              color: breathInfo.fg,
              borderColor: breathInfo.border,
            }}
          >
            <Wind size={12} className="shrink-0" />
            {breathInfo.labelDe}
          </span>
        </div>
        <p className="text-xs sm:text-sm font-medium leading-snug text-[var(--text-primary)]">
          {currentPhase.cueDe}
        </p>
      </div>

      {/* Tactile Play/Pause + Speed Controls (44px touch targets) */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsPlaying((prev) => !prev)}
          aria-label={isPlaying ? 'Animation pausieren' : 'Animation abspielen'}
          className="h-11 px-4 rounded-xl text-xs sm:text-sm font-semibold bf-tactile flex items-center justify-center gap-2 cursor-pointer flex-1"
          style={{
            background: isPlaying
              ? 'var(--surface-subtle)'
              : `linear-gradient(135deg, ${accentFrom}, ${accentTo})`,
            color: isPlaying ? 'var(--text-primary)' : '#FFFFFF',
            border: isPlaying ? '1px solid var(--hairline-strong)' : '1px solid transparent',
          }}
        >
          {isPlaying ? (
            <>
              <Pause size={15} />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play size={15} fill="currentColor" />
              <span>Abspielen</span>
            </>
          )}
        </button>

        {/* Speed Selector: 0,5× vs 1× (44px tactile targets) */}
        <div
          role="group"
          aria-label="Geschwindigkeit"
          className="flex items-center rounded-xl overflow-hidden bg-[var(--surface-subtle)] border border-[var(--hairline)] shrink-0"
        >
          <button
            type="button"
            onClick={() => setSpeed(0.5)}
            aria-pressed={speed === 0.5}
            className="h-11 min-w-[50px] px-3 font-mono-num text-xs font-semibold bf-tactile cursor-pointer"
            style={{
              background: speed === 0.5 ? accentSoft : 'transparent',
              color: speed === 0.5 ? accentFrom : 'var(--text-secondary)',
            }}
          >
            0,5×
          </button>
          <button
            type="button"
            onClick={() => setSpeed(1)}
            aria-pressed={speed === 1}
            className="h-11 min-w-[46px] px-3 font-mono-num text-xs font-semibold bf-tactile border-l border-[var(--hairline)] cursor-pointer"
            style={{
              background: speed === 1 ? accentSoft : 'transparent',
              color: speed === 1 ? accentFrom : 'var(--text-secondary)',
            }}
          >
            1×
          </button>
        </div>
      </div>

      {/* 4 Clickable Phase Stepper Pills (Sweaty-finger friendly min 44px targets) */}
      <div className="grid grid-cols-2 gap-1.5">
        {frames.map((phase, idx) => {
          const active = idx === currentPhaseIndex;
          return (
            <button
              key={phase.index}
              type="button"
              onClick={() => handleJumpPhase(idx)}
              aria-pressed={active}
              className="min-h-[44px] px-2.5 py-1.5 rounded-xl text-left bf-tactile border flex items-center gap-1.5 cursor-pointer"
              style={{
                background: active ? accentSoft : 'var(--surface-subtle)',
                borderColor: active ? accentFrom : 'var(--hairline)',
                color: active ? accentFrom : 'var(--text-secondary)',
              }}
            >
              <span
                className="w-5 h-5 rounded-full font-mono-num text-[11px] font-bold flex items-center justify-center shrink-0"
                style={{
                  background: active ? accentFrom : 'var(--surface-subtle-hover)',
                  color: active ? '#FFFFFF' : 'var(--text-muted)',
                }}
              >
                {idx + 1}
              </span>
              <span className="text-[11px] font-semibold leading-tight line-clamp-2">
                {phase.labelDe}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
