import { Activity, Film, Pause, Play, Wind } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  KINEMATIC_EXERCISES,
  getActivePhaseIndex,
  hasKinematicMotion,
} from './kinematicPoses';
import { KinematicSvgStage } from './KinematicSvgStage';
import { STOP_MOTION_MANIFEST } from './stopMotionManifest';
import type { BreathCue, MotionMode, MotionPhaseMeta } from './types';

const MODE_STORAGE_KEY = 'bellflow_motion_proto_mode';

export const MOTION_PROTOTYPE_IDS: readonly string[] = Array.from(
  new Set([
    ...Object.keys(STOP_MOTION_MANIFEST),
    ...Object.keys(KINEMATIC_EXERCISES),
  ]),
);

export function hasMotionPrototype(exerciseId: string): boolean {
  return Boolean(STOP_MOTION_MANIFEST[exerciseId] || hasKinematicMotion(exerciseId));
}

function readPersistedMode(): MotionMode {
  try {
    if (typeof window === 'undefined') return 'stopmotion';
    const raw = window.localStorage.getItem(MODE_STORAGE_KEY);
    if (raw === 'kinematic' || raw === 'stopmotion') return raw;
  } catch {
    // Ignore storage access restrictions
  }
  return 'stopmotion';
}

function writePersistedMode(mode: MotionMode): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage access restrictions
  }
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
  accentTone: 'work' | 'stretch';
}

export function ExerciseMotionStage({
  exerciseId,
  accentTone,
}: ExerciseMotionStageProps) {
  const stopSpec = STOP_MOTION_MANIFEST[exerciseId] ?? null;
  const kinematicMeta = KINEMATIC_EXERCISES[exerciseId] ?? null;

  const hasStopMotion = Boolean(stopSpec && stopSpec.frames.length > 0);
  const hasKinematic = Boolean(kinematicMeta && kinematicMeta.phases.length > 0);

  const [mode, setMode] = useState<MotionMode>(() => {
    const persisted = readPersistedMode();
    if (persisted === 'stopmotion' && !hasStopMotion && hasKinematic) return 'kinematic';
    if (persisted === 'kinematic' && !hasKinematic && hasStopMotion) return 'stopmotion';
    return persisted;
  });

  const [isPlaying, setIsPlaying] = useState<boolean>(() => !prefersReducedMotion());
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [activePhase, setActivePhase] = useState<number>(0);
  const [progress, setProgress] = useState<number>(0);

  // Refs to drive smooth rAF without restarting loop on every frame render
  const progressRef = useRef(0);
  const speedRef = useRef<0.5 | 1>(speed);
  speedRef.current = speed;

  const resolvedMode: MotionMode =
    mode === 'stopmotion' && !hasStopMotion
      ? 'kinematic'
      : mode === 'kinematic' && !hasKinematic
        ? 'stopmotion'
        : mode;

  const phases: MotionPhaseMeta[] = useMemo(() => {
    if (resolvedMode === 'stopmotion' && stopSpec) return stopSpec.frames;
    if (kinematicMeta) return kinematicMeta.phases;
    return stopSpec?.frames ?? [];
  }, [resolvedMode, stopSpec, kinematicMeta]);

  const phasesRef = useRef<MotionPhaseMeta[]>(phases);
  phasesRef.current = phases;

  // Reset phase cleanly when switching to a different exercise
  useEffect(() => {
    progressRef.current = 0;
    setProgress(0);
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
    if (resolvedMode !== 'stopmotion' || !isPlaying || phases.length === 0) return;
    const currentMeta = phases[activePhase] ?? phases[0];
    const baseMs = currentMeta?.durationMs ?? 1050;
    const delayMs = Math.max(250, Math.round(baseMs / speed));

    const timerId = window.setTimeout(() => {
      setActivePhase((prev) => {
        const next = (prev + 1) % phases.length;
        const nextProgress = next / phases.length;
        progressRef.current = nextProgress;
        setProgress(nextProgress);
        return next;
      });
    }, delayMs);

    return () => window.clearTimeout(timerId);
  }, [resolvedMode, isPlaying, activePhase, speed, phases]);

  // Kinematic smooth 60fps requestAnimationFrame loop
  useEffect(() => {
    if (resolvedMode !== 'kinematic' || !isPlaying) return;

    let rafId = 0;
    let lastTs: number | null = null;

    const tick = (ts: number) => {
      if (lastTs !== null) {
        const dtMs = Math.min(80, Math.max(0, ts - lastTs));
        const currentPhases = phasesRef.current;
        const phaseCount = currentPhases.length || 4;
        const pIdx = getActivePhaseIndex(progressRef.current);
        const phaseDur = currentPhases[pIdx]?.durationMs ?? 1050;
        const deltaProgress = (dtMs * speedRef.current) / (phaseDur * phaseCount);
        const nextProgress = (progressRef.current + deltaProgress) % 1;
        progressRef.current = nextProgress;
        setProgress(nextProgress);
        const nextPhaseIdx = getActivePhaseIndex(nextProgress);
        setActivePhase((prev) => (prev === nextPhaseIdx ? prev : nextPhaseIdx));
      }
      lastTs = ts;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [resolvedMode, isPlaying]);

  if (phases.length === 0) return null;

  const isStretch = accentTone === 'stretch';
  const accentFrom = isStretch ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)';
  const accentTo = isStretch ? 'var(--phase-stretch-to)' : 'var(--phase-work-to)';
  const accentSoft = isStretch ? 'var(--phase-stretch-soft)' : 'var(--phase-work-soft)';

  const currentPhaseIndex =
    resolvedMode === 'kinematic' ? getActivePhaseIndex(progress) : activePhase;
  const currentPhase = phases[currentPhaseIndex] ?? phases[0];
  if (!currentPhase) return null;
  const breathInfo = BREATH_META[currentPhase.breath];

  const handleSelectMode = (nextMode: MotionMode) => {
    setMode(nextMode);
    writePersistedMode(nextMode);
    // Keep phase synced cleanly when toggling between modes
    if (nextMode === 'stopmotion') {
      const idx = getActivePhaseIndex(progressRef.current);
      setActivePhase(idx);
    } else {
      const snapped = activePhase / (phases.length || 4);
      progressRef.current = snapped;
      setProgress(snapped);
    }
  };

  const handleJumpPhase = (index: number) => {
    const snapped = index / (phases.length || 4);
    progressRef.current = snapped;
    setProgress(snapped);
    setActivePhase(index);
    setIsPlaying(false);
  };

  const handleScrub = (rawVal: number) => {
    const nextProgress = Math.max(0, Math.min(0.999, rawVal / 1000));
    progressRef.current = nextProgress;
    setProgress(nextProgress);
    setActivePhase(getActivePhaseIndex(nextProgress));
    setIsPlaying(false);
  };

  return (
    <div className="bf-card rounded-2xl p-3.5 sm:p-4 space-y-3">
      {/* Header: Prototype Badge + A/B Comparison Mode Switcher */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="micro-label">Bewegungsablauf</span>
          <span
            className="px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide uppercase"
            style={{
              background: accentSoft,
              color: accentFrom,
            }}
          >
            Prototyp-Vergleich
          </span>
        </div>

        {/* Segmented A/B Mode Switcher */}
        <div
          role="tablist"
          aria-label="Darstellungsmodus vergleichen"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={resolvedMode === 'stopmotion'}
            disabled={!hasStopMotion}
            onClick={() => handleSelectMode('stopmotion')}
            className="h-10 px-2.5 rounded-lg text-xs font-semibold bf-tactile flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            style={{
              background:
                resolvedMode === 'stopmotion'
                  ? `linear-gradient(135deg, ${accentFrom}, ${accentTo})`
                  : 'transparent',
              color: resolvedMode === 'stopmotion' ? '#FFFFFF' : 'var(--text-secondary)',
              boxShadow:
                resolvedMode === 'stopmotion'
                  ? '0 4px 12px -4px rgba(0, 0, 0, 0.25)'
                  : 'none',
            }}
          >
            <Film size={14} className="shrink-0" />
            <span className="truncate">Stop-Motion (Bilder)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={resolvedMode === 'kinematic'}
            disabled={!hasKinematic}
            onClick={() => handleSelectMode('kinematic')}
            className="h-10 px-2.5 rounded-lg text-xs font-semibold bf-tactile flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            style={{
              background:
                resolvedMode === 'kinematic'
                  ? `linear-gradient(135deg, ${accentFrom}, ${accentTo})`
                  : 'transparent',
              color: resolvedMode === 'kinematic' ? '#FFFFFF' : 'var(--text-secondary)',
              boxShadow:
                resolvedMode === 'kinematic'
                  ? '0 4px 12px -4px rgba(0, 0, 0, 0.25)'
                  : 'none',
            }}
          >
            <Activity size={14} className="shrink-0" />
            <span className="truncate">2D-Vektor (Flüssig)</span>
          </button>
        </div>
      </div>

      {/* Fixed-Aspect Visual Stage (Zero layout jump between modes) */}
      <div
        className="relative w-full aspect-[4/3] max-h-[268px] rounded-2xl overflow-hidden border"
        style={{
          background:
            resolvedMode === 'stopmotion' ? '#F4EFE8' : 'var(--surface-subtle)',
          borderColor: 'var(--hairline)',
        }}
      >
        {/* Top corner metadata badges */}
        <div className="absolute top-2.5 left-2.5 right-2.5 z-10 flex items-center justify-between pointer-events-none">
          <span
            className="px-2 py-0.5 rounded-full font-mono-num text-[11px] font-semibold backdrop-blur-xs"
            style={{
              background:
                resolvedMode === 'stopmotion'
                  ? 'rgba(26, 25, 23, 0.72)'
                  : 'var(--nav-surface)',
              color: resolvedMode === 'stopmotion' ? '#F5F2EC' : 'var(--text-primary)',
              border: '1px solid var(--hairline)',
            }}
          >
            Phase {currentPhaseIndex + 1}/{phases.length}
          </span>

          <span
            className="px-2 py-0.5 rounded-full text-[10px] font-medium backdrop-blur-xs"
            style={{
              background:
                resolvedMode === 'stopmotion'
                  ? 'rgba(26, 25, 23, 0.64)'
                  : 'var(--nav-surface)',
              color: resolvedMode === 'stopmotion' ? '#F5F2EC' : 'var(--text-secondary)',
              border: '1px solid var(--hairline)',
            }}
          >
            {resolvedMode === 'stopmotion' ? '4 WebP-Frames' : '60 fps Vektor'}
          </span>
        </div>

        {/* Stop-Motion Frame Stack (all 4 mounted for zero-flicker swap) */}
        {resolvedMode === 'stopmotion' && stopSpec && (
          <div className="relative w-full h-full">
            {stopSpec.frames.map((frame, idx) => {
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
        )}

        {/* Kinematic Procedural 2D SVG Stage */}
        {resolvedMode === 'kinematic' && (
          <div className="w-full h-full flex items-center justify-center p-1">
            <KinematicSvgStage
              exerciseId={exerciseId}
              progress={progress}
              accentTone={accentTone}
              className="w-full h-full"
            />
          </div>
        )}
      </div>

      {/* Live Synced Breathing + Phase Micro-Cue Strip */}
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

      {/* Continuous Scrubber Slider (Kinematic Mode Only) */}
      {resolvedMode === 'kinematic' && (
        <div className="px-1 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>Stufenlos scrubben</span>
            <span className="font-mono-num">
              {Math.round(progress * 100)}%
            </span>
          </div>
          <div className="h-9 flex items-center">
            <input
              type="range"
              min={0}
              max={999}
              step={1}
              value={Math.min(999, Math.round(progress * 1000))}
              onChange={(e) => handleScrub(Number(e.target.value))}
              aria-label="Bewegungsablauf stufenlos verschieben"
              className="w-full h-2 rounded-full cursor-pointer"
              style={{
                accentColor: accentFrom,
              }}
            />
          </div>
        </div>
      )}

      {/* Tactile Play/Pause + Speed Controls (min 44px touch targets) */}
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

        {/* Speed Selector: 0,5x vs 1x */}
        <div
          role="group"
          aria-label="Geschwindigkeit"
          className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] shrink-0"
        >
          <button
            type="button"
            onClick={() => setSpeed(0.5)}
            aria-pressed={speed === 0.5}
            className="h-9 min-w-[46px] px-2.5 rounded-lg font-mono-num text-xs font-semibold bf-tactile cursor-pointer"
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
            className="h-9 min-w-[44px] px-2.5 rounded-lg font-mono-num text-xs font-semibold bf-tactile cursor-pointer"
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
        {phases.map((phase, idx) => {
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
