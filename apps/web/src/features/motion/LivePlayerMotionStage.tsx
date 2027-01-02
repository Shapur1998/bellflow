import { Eye, Sparkles, Wind } from 'lucide-react';
import { useEffect, useState } from 'react';
import { STOP_MOTION_MANIFEST } from './stopMotionManifest';
import type { BreathCue } from './types';

function prefersReducedMotion(): boolean {
  try {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function getFirstMotionFrameSrc(exerciseId?: string | null): string | null {
  if (!exerciseId) return null;
  const spec = STOP_MOTION_MANIFEST[exerciseId];
  return spec?.frames[0]?.src ?? null;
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

export interface LivePlayerMotionStageProps {
  exerciseId: string | null;
  exerciseName: string;
  fallbackCue?: string;
  phaseFrom: string;
  phaseTo: string;
  phaseSoft: string;
  isTimerRunning: boolean;
  isCountdown: boolean;
  isRestOrPrep: boolean;
  isPausedOverlayOpen?: boolean;
  onInspect?: () => void;
}

export function LivePlayerMotionStage({
  exerciseId,
  exerciseName,
  fallbackCue,
  phaseFrom,
  phaseTo,
  phaseSoft,
  isTimerRunning,
  isRestOrPrep,
  isPausedOverlayOpen = false,
  onInspect,
}: LivePlayerMotionStageProps) {
  const stopSpec = exerciseId ? STOP_MOTION_MANIFEST[exerciseId] ?? null : null;
  const frames = stopSpec?.frames ?? [];
  const [activePhase, setActivePhase] = useState(0);

  // Reset to first frame cleanly when switching to a new exercise
  useEffect(() => {
    setActivePhase(0);
  }, [exerciseId]);

  // Eagerly preload all 4 WebP frames so transitions stay silky smooth with zero flicker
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

  // Continuous live Stop-Motion cadence (slightly calmer during prep/rest so setup is easy to read)
  useEffect(() => {
    if (frames.length <= 1 || isPausedOverlayOpen || prefersReducedMotion()) return;
    const currentMeta = frames[activePhase] ?? frames[0];
    const baseMs = currentMeta?.durationMs ?? 1000;
    const speedFactor = isTimerRunning && !isRestOrPrep ? 1.0 : 0.85;
    const delayMs = Math.max(380, Math.round(baseMs / speedFactor));

    const timerId = window.setTimeout(() => {
      setActivePhase((prev) => (prev + 1) % frames.length);
    }, delayMs);

    return () => window.clearTimeout(timerId);
  }, [activePhase, frames, isTimerRunning, isRestOrPrep, isPausedOverlayOpen]);

  // Fallback animated studio card for Free Timer or exercises without Stop-Motion frames yet
  if (!stopSpec || frames.length === 0) {
    const canInspect = typeof onInspect === 'function';
    return (
      <div
        role={canInspect ? 'button' : undefined}
        tabIndex={canInspect ? 0 : undefined}
        onClick={onInspect}
        onKeyDown={
          canInspect
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onInspect();
                }
              }
            : undefined
        }
        aria-label={canInspect ? `${exerciseName} — Anleitung & Schritte ansehen` : exerciseName}
        className={`player-motion-stage bf-phase-glow-card rounded-[1.5rem] p-4 sm:p-5 flex flex-col items-center justify-center text-center gap-3 relative overflow-hidden ${
          canInspect ? 'cursor-pointer bf-tactile' : ''
        }`}
        style={
          {
            '--glow-from': phaseFrom,
            '--glow-to': phaseTo,
            '--glow-soft': phaseSoft,
          } as React.CSSProperties
        }
      >
        <div
          className="h-14 w-14 rounded-2xl flex items-center justify-center"
          style={{
            background: phaseSoft,
            color: phaseFrom,
            boxShadow: `0 0 28px -4px ${phaseFrom}`,
          }}
        >
          <Sparkles size={26} />
        </div>
        <div className="space-y-1.5 max-w-md">
          <div className="font-display text-2xl font-bold tracking-wide">{exerciseName}</div>
          {fallbackCue && (
            <p className="text-sm text-[var(--text-secondary)] leading-snug">{fallbackCue}</p>
          )}
        </div>
        {canInspect && (
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border"
            style={{
              background: phaseSoft,
              borderColor: phaseFrom,
              color: phaseFrom,
            }}
          >
            <Eye size={13} />
            Anleitung & Schritte ansehen
          </span>
        )}
      </div>
    );
  }

  const currentIndex = activePhase < frames.length ? activePhase : 0;
  const currentFrame = frames[currentIndex]!;
  const breathInfo = BREATH_META[currentFrame.breath];
  const interactive = typeof onInspect === 'function';

  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onInspect}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onInspect();
              }
            }
          : undefined
      }
      aria-label={interactive ? `${exerciseName} — Technik-Details öffnen` : exerciseName}
      className={`player-motion-stage bf-phase-glow-card rounded-[1.5rem] relative overflow-hidden flex flex-col min-h-0 ${
        interactive ? 'cursor-pointer bf-tactile' : ''
      }`}
      style={
        {
          '--glow-from': phaseFrom,
          '--glow-to': phaseTo,
          '--glow-soft': phaseSoft,
        } as React.CSSProperties
      }
    >
      {/* Top 4-segment illuminated Stop-Motion progress track */}
      <div className="px-3.5 pt-3 pb-1.5 flex items-center gap-1.5 shrink-0 z-10">
        {frames.map((frame, idx) => {
          const active = idx === currentIndex;
          return (
            <span
              key={frame.index}
              className="h-1.5 flex-1 rounded-full transition-all duration-300"
              style={{
                background: active
                  ? `linear-gradient(90deg, ${phaseFrom}, ${phaseTo})`
                  : 'var(--ring-track)',
                boxShadow: active ? `0 0 10px ${phaseFrom}` : 'none',
                opacity: active ? 1 : 0.65,
              }}
            />
          );
        })}
      </div>

      {/* Main Live Stop-Motion Canvas (warm studio spotlight blends seamlessly with WebP frames) */}
      <div className="player-motion-canvas relative flex-1 min-h-0 mx-3 rounded-2xl overflow-hidden border border-[var(--hairline)]">
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, #FAF6F0 0%, #F4EFE8 68%, #ECE5DA 100%)',
          }}
        />

        {/* Subtle luminous bottom rim inside studio canvas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-12 opacity-45"
          style={{
            background: `linear-gradient(to top, ${phaseSoft}, transparent)`,
          }}
        />

        {/* All 4 WebP frames mounted simultaneously for instant zero-flicker crossfade */}
        {frames.map((frame, idx) => {
          const visible = idx === currentIndex;
          return (
            <img
              key={frame.src}
              src={frame.src}
              alt={`${exerciseName} — ${frame.labelDe}`}
              loading="eager"
              decoding="async"
              draggable={false}
              className="absolute inset-0 w-full h-full object-contain p-1.5 sm:p-2 select-none transition-opacity duration-200"
              style={{
                opacity: visible ? 1 : 0,
                pointerEvents: 'none',
              }}
            />
          );
        })}

        {/* Corner Live Badge + Tap Hint */}
        <div className="pointer-events-none absolute top-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase backdrop-blur-xs"
            style={{
              background: 'rgba(26, 25, 23, 0.72)',
              color: '#FAF7F1',
            }}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${isTimerRunning ? 'bf-live-dot' : ''}`}
              style={{ background: phaseTo }}
            />
            {isRestOrPrep ? 'Vorschau' : 'Bewegung'} · {currentIndex + 1}/{frames.length}
          </span>

          {interactive && (
            <span
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold backdrop-blur-xs"
              style={{
                background: 'rgba(255, 255, 255, 0.85)',
                color: '#1A1917',
              }}
            >
              <Eye size={12} />
              Details
            </span>
          )}
        </div>
      </div>

      {/* Bottom Live Phase Cue + Breathing Indicator (readable from across the living room) */}
      <div className="player-motion-footer px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0 min-w-0">
        <div className="min-w-0 flex items-center gap-2">
          <span
            className="font-mono-num text-xs font-extrabold h-6 w-6 rounded-full flex items-center justify-center shrink-0 text-white"
            style={{
              background: `linear-gradient(135deg, ${phaseFrom}, ${phaseTo})`,
              boxShadow: `0 4px 12px -4px ${phaseFrom}`,
            }}
          >
            {currentIndex + 1}
          </span>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm lg:text-base font-bold text-[var(--text-primary)] truncate leading-tight">
              {currentFrame.labelDe}
            </div>
            <div className="hidden lg:block text-xs text-[var(--text-secondary)] truncate leading-snug">
              {currentFrame.cueDe}
            </div>
          </div>
        </div>

        <span
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-bold border shrink-0"
          style={{
            background: breathInfo.bg,
            color: breathInfo.fg,
            borderColor: breathInfo.border,
          }}
        >
          <Wind size={13} className="shrink-0" />
          <span>{breathInfo.labelDe}</span>
        </span>
      </div>
    </div>
  );
}
