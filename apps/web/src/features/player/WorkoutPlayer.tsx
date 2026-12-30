import {
  KETTLEBELL_WEIGHT_STEPS,
  MUSCLE_LABELS_DE,
  computeTimerSnapshot,
  createWorkoutTimeline,
  formatClockMs,
  formatWeightLabel,
  type AudioMode,
  type ExerciseDto,
  type ExerciseWeightDto,
  type ProfileDto,
  type TimelineBlockInput,
  type TimerPhaseKind,
} from '@bellflow/core';
import {
  ArrowLeft,
  Check,
  Dumbbell,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  SunMedium,
  Volume2,
  VolumeX,
  MessageSquare,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioEngine } from './audio';
import { useScreenWakeLock } from './wakeLock';

export type ActiveAudience =
  | { mode: 'solo'; profileId: string }
  | { mode: 'partner' };

interface WorkoutPlayerProps {
  title: string;
  blocks: TimelineBlockInput[];
  audience: ActiveAudience;
  profiles: ProfileDto[];
  weights: ExerciseWeightDto[];
  audioMode: AudioMode;
  onAudioModeChange: (next: AudioMode) => void;
  onUpdateWeight: (
    profileId: string,
    exerciseId: string,
    defaultWeightKg: number | null,
    isDoubleKb: boolean,
  ) => Promise<void>;
  onStartCooldownStretch?: () => void;
  onExit: () => void;
  allExercises: ExerciseDto[];
}

interface PhaseVisuals {
  from: string;
  to: string;
  glow: string;
  soft: string;
}

function getPhaseVisuals(kind: TimerPhaseKind | 'finished'): PhaseVisuals {
  switch (kind) {
    case 'work':
      return {
        from: 'var(--phase-work-from)',
        to: 'var(--phase-work-to)',
        glow: 'var(--phase-work-glow)',
        soft: 'var(--phase-work-soft)',
      };
    case 'stretch':
    case 'finished':
      return {
        from: 'var(--phase-stretch-from)',
        to: 'var(--phase-stretch-to)',
        glow: 'var(--phase-stretch-glow)',
        soft: 'var(--phase-stretch-soft)',
      };
    case 'switch':
      return {
        from: 'var(--phase-switch-from)',
        to: 'var(--phase-switch-to)',
        glow: 'var(--phase-switch-glow)',
        soft: 'var(--phase-switch-soft)',
      };
    case 'rest':
    case 'round_rest':
      return {
        from: 'var(--phase-rest-from)',
        to: 'var(--phase-rest-to)',
        glow: 'var(--phase-rest-glow)',
        soft: 'var(--phase-rest-soft)',
      };
    case 'prep':
    default:
      return {
        from: 'var(--phase-prep-from)',
        to: 'var(--phase-prep-to)',
        glow: 'var(--phase-prep-glow)',
        soft: 'var(--phase-prep-soft)',
      };
  }
}

export function WorkoutPlayer({
  title,
  blocks,
  audience,
  profiles,
  weights,
  audioMode,
  onAudioModeChange,
  onUpdateWeight,
  onStartCooldownStretch,
  onExit,
}: WorkoutPlayerProps) {
  const timeline = useMemo(
    () => createWorkoutTimeline(blocks, { prepSec: 5, blockTransitionSec: 12 }),
    [blocks],
  );

  const [status, setStatus] = useState<'idle' | 'running' | 'paused' | 'finished'>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [flashKey, setFlashKey] = useState(0);
  const [editingWeight, setEditingWeight] = useState<{
    profileId: string;
    profileName: string;
    exerciseId: string;
    exerciseName: string;
  } | null>(null);

  // Timestamp refs for 100% drift-free tracking
  const anchorPerfRef = useRef<number>(0);
  const baseElapsedRef = useRef<number>(0);
  const lastFiredSegmentRef = useRef<number>(-1);
  const lastFiredTickRef = useRef<string>('');
  const finishPlayedRef = useRef<boolean>(false);

  const wakeLockState = useScreenWakeLock(status === 'running', status === 'paused');

  const snapshot = useMemo(() => {
    const modeForSnap = status === 'finished' ? 'paused' : status;
    return computeTimerSnapshot(timeline, elapsedMs, modeForSnap);
  }, [timeline, elapsedMs, status]);

  // Reset cleanly when timeline changes (e.g., attaching +5 min stretch!)
  useEffect(() => {
    setStatus('idle');
    setElapsedMs(0);
    baseElapsedRef.current = 0;
    lastFiredSegmentRef.current = -1;
    lastFiredTickRef.current = '';
    finishPlayedRef.current = false;
  }, [timeline]);

  const startTimer = useCallback(() => {
    audioEngine.unlock();
    if (status === 'finished') {
      baseElapsedRef.current = 0;
      setElapsedMs(0);
      lastFiredSegmentRef.current = -1;
      lastFiredTickRef.current = '';
      finishPlayedRef.current = false;
    }
    anchorPerfRef.current = performance.now();
    setStatus('running');
  }, [status]);

  const pauseTimer = useCallback(() => {
    if (status !== 'running') return;
    const nowElapsed = baseElapsedRef.current + (performance.now() - anchorPerfRef.current);
    baseElapsedRef.current = nowElapsed;
    setElapsedMs(nowElapsed);
    setStatus('paused');
  }, [status]);

  const togglePlayPause = useCallback(() => {
    if (status === 'running') {
      pauseTimer();
    } else {
      startTimer();
    }
  }, [status, pauseTimer, startTimer]);

  const jumpToSegment = useCallback(
    (targetIdx: number) => {
      const clampedIdx = Math.max(0, Math.min(targetIdx, timeline.segments.length - 1));
      const targetSeg = timeline.segments[clampedIdx];
      if (!targetSeg) return;
      baseElapsedRef.current = targetSeg.startMs;
      anchorPerfRef.current = performance.now();
      lastFiredSegmentRef.current = clampedIdx - 1;
      lastFiredTickRef.current = '';
      finishPlayedRef.current = false;
      setElapsedMs(targetSeg.startMs);
      if (status === 'finished') {
        setStatus('paused');
      }
    },
    [timeline.segments, status],
  );

  // Drift-free rAF loop
  useEffect(() => {
    if (status !== 'running') return;

    let rafId = 0;
    const tickFrame = () => {
      const nextElapsed = baseElapsedRef.current + (performance.now() - anchorPerfRef.current);
      if (nextElapsed >= timeline.totalDurationMs) {
        baseElapsedRef.current = timeline.totalDurationMs;
        setElapsedMs(timeline.totalDurationMs);
        setStatus('finished');
        return;
      }
      setElapsedMs(nextElapsed);
      rafId = window.requestAnimationFrame(tickFrame);
    };

    rafId = window.requestAnimationFrame(tickFrame);

    // Sync immediately when returning from background tab
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        const synced = baseElapsedRef.current + (performance.now() - anchorPerfRef.current);
        setElapsedMs(Math.min(synced, timeline.totalDurationMs));
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [status, timeline.totalDurationMs]);

  // Audio, TTS & Visual Flash event triggers (fires once per real transition, drops stale cues)
  useEffect(() => {
    if (status === 'finished') {
      if (!finishPlayedRef.current) {
        finishPlayedRef.current = true;
        audioEngine.playFinish(audioMode);
        setFlashKey((k) => k + 1);
      }
      return;
    }

    if (status !== 'running' || !snapshot.segment) return;

    const seg = snapshot.segment;
    if (seg.index !== lastFiredSegmentRef.current) {
      lastFiredSegmentRef.current = seg.index;
      setFlashKey((k) => k + 1);

      let voiceLine: string | undefined;
      if (seg.kind === 'switch') {
        voiceLine = 'Seitenwechsel';
      } else if (seg.kind === 'work' || seg.kind === 'stretch') {
        const sideSuffix =
          seg.side === 'left' ? ', links' : seg.side === 'right' ? ', rechts' : '';
        voiceLine = seg.exercise ? `${seg.exercise.nameDe}${sideSuffix}` : seg.label;
      } else if (seg.kind === 'rest' || seg.kind === 'round_rest') {
        voiceLine = seg.nextExercise
          ? `Pause. Als Nächstes: ${seg.nextExercise.nameDe}`
          : 'Pause';
      }

      audioEngine.playPhaseCue(seg.kind, audioMode, voiceLine);
    }

    // Gentle 3-2-1 countdown ticks (only if segment is >= 4s long)
    if (
      seg.durationMs >= 4000 &&
      snapshot.segmentRemainingSec <= 3 &&
      snapshot.segmentRemainingSec >= 1
    ) {
      const tickId = `${seg.index}:${snapshot.segmentRemainingSec}`;
      if (tickId !== lastFiredTickRef.current) {
        lastFiredTickRef.current = tickId;
        audioEngine.playTick(snapshot.segmentRemainingSec === 1, audioMode);
      }
    }
  }, [status, snapshot, audioMode]);

  const activeProfiles = useMemo(() => {
    if (audience.mode === 'partner') return profiles;
    const found = profiles.find((p) => p.id === audience.profileId);
    return found ? [found] : profiles.slice(0, 1);
  }, [audience, profiles]);

  const getWeight = (profileId: string, exerciseId: string) => {
    const entry = weights.find((w) => w.profileId === profileId && w.exerciseId === exerciseId);
    return {
      kg: entry?.defaultWeightKg ?? null,
      isDoubleKb: entry?.isDoubleKb ?? false,
    };
  };

  const currentSeg = snapshot.segment;
  const activeKind: TimerPhaseKind | 'finished' =
    status === 'finished' ? 'finished' : currentSeg?.kind ?? 'prep';
  const visuals = getPhaseVisuals(activeKind);

  const cycleAudioMode = () => {
    const order: AudioMode[] = ['tones', 'tones_and_voice', 'mute'];
    const idx = order.indexOf(audioMode);
    onAudioModeChange(order[(idx + 1) % order.length]!);
  };

  // Ring geometry
  const ringSize = 280;
  const strokeWidth = 11;
  const radius = (ringSize - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const ringRemainingRatio = status === 'finished' ? 0 : 1 - snapshot.segmentProgress;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, ringRemainingRatio)));

  const displayExercise =
    currentSeg?.kind === 'rest' || currentSeg?.kind === 'round_rest' || currentSeg?.kind === 'prep'
      ? currentSeg.exercise ?? currentSeg.nextExercise
      : currentSeg?.exercise ?? null;

  const isRestLike =
    currentSeg?.kind === 'rest' || currentSeg?.kind === 'round_rest' || currentSeg?.kind === 'prep';

  const transportControls = (
    <div className="flex items-center justify-center gap-3.5 sm:gap-5">
      <button
        type="button"
        onClick={() => jumpToSegment((currentSeg?.index ?? 0) - 1)}
        disabled={!currentSeg || currentSeg.index <= 0}
        aria-label="Vorherige Phase"
        className="h-14 w-14 sm:h-15 sm:w-15 rounded-2xl bf-card bf-tactile flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
      >
        <SkipBack size={22} />
      </button>

      <button
        type="button"
        onClick={togglePlayPause}
        aria-label={status === 'running' ? 'Pausieren' : 'Starten'}
        className="h-16 w-28 sm:h-17 sm:w-36 rounded-2xl text-white font-semibold bf-tactile flex items-center justify-center gap-2 cursor-pointer"
        style={{
          background: `linear-gradient(135deg, ${visuals.from}, ${visuals.to})`,
          boxShadow: `0 16px 32px -12px ${visuals.from}`,
        }}
      >
        {status === 'running' ? (
          <>
            <Pause size={24} fill="currentColor" />
            <span className="text-base">Pause</span>
          </>
        ) : (
          <>
            <Play size={24} fill="currentColor" />
            <span className="text-base">{status === 'paused' ? 'Weiter' : 'Los'}</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => jumpToSegment((currentSeg?.index ?? 0) + 1)}
        disabled={!currentSeg || currentSeg.index >= timeline.segments.length - 1}
        aria-label="Nächste Phase"
        className="h-14 w-14 sm:h-15 sm:w-15 rounded-2xl bf-card bf-tactile flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35 cursor-pointer"
      >
        <SkipForward size={22} />
      </button>
    </div>
  );

  // Completion Screen
  if (status === 'finished') {
    return (
      <div className="relative safe-player-shell flex flex-col items-center justify-center overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bf-ambient-glow"
          style={{
            background: `radial-gradient(circle at 50% 35%, ${visuals.glow} 0%, transparent 62%)`,
          }}
        />
        <div className="relative z-10 w-full max-w-lg bf-hero rounded-[2rem] p-7 sm:p-10 text-center">
          <div
            className="mx-auto mb-5 h-16 w-16 rounded-2xl flex items-center justify-center text-white"
            style={{
              background: `linear-gradient(135deg, ${visuals.from}, ${visuals.to})`,
            }}
          >
            <Check size={32} strokeWidth={2.6} />
          </div>
          <p className="micro-label mb-1">Training abgeschlossen</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-wide">{title}</h1>
          <p className="font-mono-num text-lg text-[var(--text-secondary)] mt-2">
            Gesamtzeit {formatClockMs(timeline.totalDurationMs)} ·{' '}
            {activeProfiles.map((p) => p.displayName).join(' & ')}
          </p>

          <div className="mt-8 space-y-3">
            {onStartCooldownStretch && (
              <button
                type="button"
                onClick={onStartCooldownStretch}
                className="w-full h-14 rounded-2xl font-semibold text-base text-white bf-tactile flex items-center justify-center gap-2.5 cursor-pointer"
                style={{
                  background:
                    'linear-gradient(135deg, var(--phase-stretch-from), var(--phase-stretch-to))',
                  boxShadow: '0 16px 32px -14px var(--phase-stretch-from)',
                }}
              >
                <Sparkles size={19} />
                + 5 Min Hüft- &amp; Rücken-Stretch anhängen
              </button>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={startTimer}
                className="h-13 rounded-2xl bf-card bf-tactile font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw size={16} />
                Nochmal
              </button>
              <button
                type="button"
                onClick={onExit}
                className="h-13 rounded-2xl bf-card bf-tactile font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeft size={16} />
                Zur Übersicht
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative safe-player-shell overflow-hidden">
      {/* Morphing radial ambient phase light */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bf-ambient-glow"
        style={{
          background: `radial-gradient(circle at 38% 36%, ${visuals.glow} 0%, transparent 62%)`,
        }}
      />

      {/* Visual pulse overlay on phase transition (especially helpful in mute mode) */}
      {flashKey > 0 && (
        <div
          key={flashKey}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bf-phase-flash"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${visuals.glow} 0%, transparent 72%)`,
          }}
        />
      )}

      <div className="relative z-10 player-grid">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onExit}
            className="h-11 px-3.5 rounded-xl bf-card bf-tactile flex items-center gap-2 text-sm font-medium cursor-pointer"
          >
            <ArrowLeft size={17} />
            <span className="truncate max-w-[160px] sm:max-w-[260px]">{title}</span>
          </button>

          <div className="flex items-center gap-2">
            {/* Wake Lock badge */}
            <div
              title={
                wakeLockState === 'active'
                  ? 'Display bleibt aktiv'
                  : wakeLockState === 'blocked'
                    ? 'Energiesparmodus blockiert Wake Lock'
                    : 'Wake Lock bereit'
              }
              className="hidden sm:flex items-center gap-1.5 h-10 px-3 rounded-xl bf-card text-xs text-[var(--text-secondary)]"
            >
              <SunMedium
                size={15}
                style={{
                  color: wakeLockState === 'active' ? 'var(--phase-stretch-from)' : undefined,
                }}
              />
              <span>
                {wakeLockState === 'active'
                  ? 'Display an'
                  : wakeLockState === 'blocked'
                    ? 'Sparmodus aktiv'
                    : 'Wake Lock'}
              </span>
            </div>

            {/* Audio Mode Cycle */}
            <button
              type="button"
              onClick={cycleAudioMode}
              aria-label="Audio-Modus wechseln"
              className="h-11 px-3.5 rounded-xl bf-card bf-tactile flex items-center gap-2 text-xs sm:text-sm font-medium cursor-pointer"
            >
              {audioMode === 'mute' ? (
                <VolumeX size={16} />
              ) : audioMode === 'tones_and_voice' ? (
                <MessageSquare size={16} style={{ color: visuals.from }} />
              ) : (
                <Volume2 size={16} style={{ color: visuals.from }} />
              )}
              <span className="hidden xs:inline">
                {audioMode === 'tones'
                  ? 'Töne'
                  : audioMode === 'tones_and_voice'
                    ? 'Töne + Stimme'
                    : 'Stumm'}
              </span>
            </button>
          </div>
        </header>

        {/* Main stage (adapts cleanly to Portrait, Pixel Landscape, and Galaxy Tab S10 FE!) */}
        <div className="player-stage">
          {/* Left Column: Hero Ring + Countdown */}
          <section className="player-left-col bf-hero rounded-[1.75rem] p-4 sm:p-6 relative overflow-hidden">
            {/* Phase Header Pill + Overall Progress */}
            <div className="w-full flex items-center justify-between gap-2 mb-1">
              <span
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold tracking-wider uppercase"
                style={{
                  background: visuals.soft,
                  color: visuals.from,
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: visuals.from }}
                />
                {currentSeg?.label ?? 'Bereit'}
              </span>

              <span className="font-mono-num text-xs sm:text-sm text-[var(--text-secondary)]">
                Runde {currentSeg ? `${String(currentSeg.round).padStart(2, '0')} / ${String(currentSeg.totalRounds).padStart(2, '0')}` : '01 / 01'}
              </span>
            </div>

            {/* SVG Gradient Progress Ring */}
            <div className="relative player-ring-box flex items-center justify-center my-auto">
              <svg
                viewBox={`0 0 ${ringSize} ${ringSize}`}
                className="w-full h-full -rotate-90"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="bf-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={visuals.from} />
                    <stop offset="100%" stopColor={visuals.to} />
                  </linearGradient>
                </defs>
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  stroke="var(--ring-track)"
                  strokeWidth={strokeWidth}
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  stroke="url(#bf-ring-grad)"
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  style={{
                    transition: 'stroke 420ms ease',
                  }}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                <div className="font-display font-bold tracking-tight player-countdown-digits">
                  {snapshot.segmentRemainingSec < 60
                    ? String(snapshot.segmentRemainingSec).padStart(2, '0')
                    : formatClockMs(snapshot.segmentRemainingMs)}
                </div>
                <div className="font-mono-num text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                  Rest {formatClockMs(snapshot.totalRemainingMs)}
                </div>
              </div>
            </div>

            {/* Overall Workout Progress Hairline + Inline Controls on Tablet */}
            <div className="w-full space-y-3 mt-1">
              <div className="w-full h-1.5 rounded-full bg-[var(--ring-track)] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.round(snapshot.overallProgress * 1000) / 10}%`,
                    background: `linear-gradient(90deg, ${visuals.from}, ${visuals.to})`,
                  }}
                />
              </div>
              <div className="player-inline-controls justify-center pt-1">
                {transportControls}
              </div>
            </div>
          </section>

          {/* Right Column: Current Exercise, 5-Word Cue, Partner Weights & Next Preview */}
          <section className="player-right-col min-w-0">
            {/* Active Exercise Card */}
            <div className="bf-card rounded-[1.5rem] p-4 sm:p-6">
              <p className="micro-label mb-1">
                {isRestLike ? 'Gleich geht’s weiter mit' : currentSeg?.blockTitle ?? 'Übung'}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-wide leading-tight truncate">
                {displayExercise ? displayExercise.nameDe : currentSeg?.blockTitle ?? title}
              </h2>
              {displayExercise && (
                <p className="text-sm sm:text-base lg:text-lg text-[var(--text-secondary)] mt-1.5 leading-snug">
                  {displayExercise.shortCue}
                </p>
              )}

              {/* Muscle tags (clean & readable from 3-4 m!) */}
              {displayExercise && displayExercise.primaryMuscles.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {displayExercise.primaryMuscles.map((m) => (
                    <span
                      key={m}
                      className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--hairline)]"
                    >
                      {MUSCLE_LABELS_DE[m] ?? m}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Partner / Solo Weights (big, scannable & tappable to adjust live!) */}
            {displayExercise && displayExercise.category === 'kettlebell' && (
              <div
                className={`grid gap-2.5 ${activeProfiles.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}
              >
                {activeProfiles.map((prof) => {
                  const w = getWeight(prof.id, displayExercise.id);
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() =>
                        setEditingWeight({
                          profileId: prof.id,
                          profileName: prof.displayName,
                          exerciseId: displayExercise.id,
                          exerciseName: displayExercise.nameDe,
                        })
                      }
                      className="bf-card bf-tactile rounded-2xl p-3.5 sm:p-4 text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="micro-label truncate">{prof.displayName}</div>
                        <div className="font-mono-num text-xl sm:text-2xl font-semibold mt-0.5">
                          {formatWeightLabel(w.kg, w.isDoubleKb)}
                        </div>
                      </div>
                      <Dumbbell size={18} className="text-[var(--text-muted)] shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Next Preview */}
            <div className="bf-card rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="micro-label block">Als Nächstes</span>
                <span className="text-sm sm:text-base font-medium truncate block">
                  {currentSeg?.nextLabel ?? 'Geschafft'}
                </span>
              </div>
              <span className="font-mono-num text-xs text-[var(--text-muted)] shrink-0">
                {currentSeg ? `${currentSeg.index + 1}/${timeline.segments.length}` : ''}
              </span>
            </div>
          </section>
        </div>

        {/* Bottom Ergonomic Controls for Portrait Phone */}
        <footer className="player-portrait-controls justify-center pt-1">
          {transportControls}
        </footer>
      </div>

      {/* Quick 1-Tap Weight Adjuster Sheet (4-32 kg + Bodyweight + 2x Toggle) */}
      {editingWeight && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
          onClick={() => setEditingWeight(null)}
        >
          <div
            className="w-full max-w-md bf-hero rounded-[1.75rem] p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <p className="micro-label">{editingWeight.profileName} · Gewicht</p>
                <h3 className="font-display text-2xl font-bold mt-0.5">
                  {editingWeight.exerciseName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingWeight(null)}
                className="h-10 w-10 rounded-xl bf-card flex items-center justify-center cursor-pointer"
                aria-label="Schließen"
              >
                <X size={18} />
              </button>
            </div>

            {(() => {
              const current = getWeight(editingWeight.profileId, editingWeight.exerciseId);
              return (
                <>
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--hairline)]">
                    <span className="text-sm text-[var(--text-secondary)]">Doppel-Kettlebell (2×)</span>
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateWeight(
                          editingWeight.profileId,
                          editingWeight.exerciseId,
                          current.kg ?? 12,
                          !current.isDoubleKb,
                        )
                      }
                      className="h-10 px-4 rounded-xl font-mono-num text-sm font-semibold bf-tactile border cursor-pointer"
                      style={{
                        background: current.isDoubleKb
                          ? 'var(--phase-work-soft)'
                          : 'var(--surface-subtle)',
                        borderColor: current.isDoubleKb
                          ? 'var(--phase-work-from)'
                          : 'var(--hairline)',
                        color: current.isDoubleKb ? 'var(--phase-work-from)' : 'var(--text-primary)',
                      }}
                    >
                      {current.isDoubleKb ? '2× aktiv' : '1× Kugel'}
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void onUpdateWeight(
                          editingWeight.profileId,
                          editingWeight.exerciseId,
                          null,
                          false,
                        );
                        setEditingWeight(null);
                      }}
                      className="col-span-2 h-11 rounded-xl font-medium text-xs bf-tactile border cursor-pointer"
                      style={{
                        background:
                          current.kg === null ? 'var(--phase-stretch-soft)' : 'var(--surface-subtle)',
                        borderColor:
                          current.kg === null ? 'var(--phase-stretch-from)' : 'var(--hairline)',
                      }}
                    >
                      Körpergewicht
                    </button>
                    {KETTLEBELL_WEIGHT_STEPS.map((kg) => {
                      const selected = current.kg === kg;
                      return (
                        <button
                          key={kg}
                          type="button"
                          onClick={() => {
                            void onUpdateWeight(
                              editingWeight.profileId,
                              editingWeight.exerciseId,
                              kg,
                              current.isDoubleKb,
                            );
                            setEditingWeight(null);
                          }}
                          className="h-11 rounded-xl font-mono-num text-sm font-semibold bf-tactile border cursor-pointer"
                          style={{
                            background: selected ? 'var(--phase-work-soft)' : 'var(--surface-subtle)',
                            borderColor: selected ? 'var(--phase-work-from)' : 'var(--hairline)',
                            color: selected ? 'var(--phase-work-from)' : 'var(--text-primary)',
                          }}
                        >
                          {current.isDoubleKb ? `2×${kg}` : `${kg} kg`}
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
