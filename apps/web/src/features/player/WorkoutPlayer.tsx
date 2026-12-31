import {
  CATEGORY_LABELS_DE,
  DIFFICULTY_LABELS_DE,
  KETTLEBELL_WEIGHT_STEPS,
  MUSCLE_LABELS_DE,
  createTimerState,
  createWorkoutTimeline,
  detectTimerEvents,
  formatClockMs,
  formatWeightLabel,
  generateMatchedCooldown,
  generateMatchedWarmup,
  getTimerSnapshotAt,
  hasWarmupBlock,
  isCalmSessionBlocks,
  jumpToSegmentState,
  pauseTimerState,
  resetTimerState,
  startTimerState,
  type AudioMode,
  type CreateWorkoutLogInput,
  type ExerciseDto,
  type ExerciseWeightDto,
  type LoggedWeightEntry,
  type MatchedCooldownResult,
  type PartnerStyle,
  type ProfileDto,
  type TimelineBlockInput,
  type TimerClockState,
  type TimerPhaseKind,
  type TimerSnapshot,
  type UpdateWorkoutLogInput,
  type WorkoutLogParticipantInput,
} from '@bellflow/core';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CloudOff,
  Dumbbell,
  ExternalLink,
  Eye,
  Flame,
  MessageSquare,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  SunMedium,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ExerciseMotionStage, hasStopMotion } from '../motion/ExerciseMotionStage';
import {
  getFirstMotionFrameSrc,
  LivePlayerMotionStage,
} from '../motion/LivePlayerMotionStage';
import { audioEngine } from './audio';
import { useScreenWakeLock } from './wakeLock';

export type ActiveAudience =
  | { mode: 'solo'; profileId: string }
  | { mode: 'partner' };

export interface WorkoutPlayerProps {
  workoutId?: string | null;
  title: string;
  blocks: TimelineBlockInput[];
  audience: ActiveAudience;
  partnerStyle: PartnerStyle;
  onPartnerStyleChange?: (next: PartnerStyle) => void;
  includeWarmup?: boolean;
  onIncludeWarmupChange?: (next: boolean) => void;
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
  onSaveLog: (input: CreateWorkoutLogInput) => Promise<{ savedOnline: boolean }>;
  onUpdateLog: (logId: string, patch: UpdateWorkoutLogInput) => Promise<void>;
  onDeleteLog: (logId: string) => Promise<void>;
  onStartMatchedCooldown?: (cooldown: MatchedCooldownResult) => void;
  onExit: () => void;
  allExercises: ExerciseDto[];
}

type LogSaveState = 'idle' | 'saving' | 'saved_online' | 'saved_offline' | 'discarded' | 'error';

const RPE_OPTIONS = [
  { value: 1, label: 'Locker' },
  { value: 2, label: 'Leicht' },
  { value: 3, label: 'Mittel' },
  { value: 4, label: 'Hart' },
  { value: 5, label: 'Max' },
] as const;

function createClientUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const part = () =>
    Math.floor((1 + Math.random()) * 0x10000)
      .toString(16)
      .slice(1);
  return `${part()}${part()}-${part()}-4${part().slice(1)}-a${part().slice(1)}-${part()}${part()}${part()}`;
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
  workoutId = null,
  title,
  blocks,
  audience,
  partnerStyle,
  onPartnerStyleChange,
  includeWarmup = false,
  onIncludeWarmupChange,
  profiles,
  weights,
  audioMode,
  onAudioModeChange,
  onUpdateWeight,
  onSaveLog,
  onUpdateLog,
  onDeleteLog,
  onStartMatchedCooldown,
  onExit,
  allExercises,
}: WorkoutPlayerProps) {
  const rawUid = useId();
  const cleanUid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const ringGradId = `bf-ring-${cleanUid}`;
  const ringGlowId = `bf-ring-glow-${cleanUid}`;

  const activeProfiles = useMemo(() => {
    if (audience.mode === 'partner') return profiles;
    const found = profiles.find((p) => p.id === audience.profileId);
    return found ? [found] : profiles.slice(0, 1);
  }, [audience, profiles]);

  const isYgigActive =
    audience.mode === 'partner' && partnerStyle === 'ygig' && activeProfiles.length >= 2;

  const ygigPartners = useMemo(
    () =>
      isYgigActive
        ? activeProfiles.slice(0, 2).map((p) => ({ id: p.id, name: p.displayName }))
        : null,
    [isYgigActive, activeProfiles],
  );

  const matchedWarmup = useMemo(() => {
    if (
      blocks.length === 0 ||
      isCalmSessionBlocks(blocks) ||
      hasWarmupBlock(blocks) ||
      !blocks.some((b) => b.exercises.length > 0)
    ) {
      return null;
    }
    return generateMatchedWarmup(blocks, allExercises);
  }, [blocks, allExercises]);

  const effectiveBlocks = useMemo(
    () => (includeWarmup && matchedWarmup ? [matchedWarmup.block, ...blocks] : blocks),
    [includeWarmup, matchedWarmup, blocks],
  );

  const timeline = useMemo(
    () =>
      createWorkoutTimeline(effectiveBlocks, {
        prepSec: 5,
        blockTransitionSec: 12,
        partnerYgig: ygigPartners ? { enabled: true, partners: ygigPartners } : undefined,
      }),
    [effectiveBlocks, ygigPartners],
  );

  const [clockState, setClockState] = useState<TimerClockState>(() => createTimerState());
  const [nowMs, setNowMs] = useState<number>(() => performance.now());
  const [flashKey, setFlashKey] = useState(0);
  const [editingWeight, setEditingWeight] = useState<{
    profileId: string;
    profileName: string;
    exerciseId: string;
    exerciseName: string;
  } | null>(null);
  const [peekExerciseId, setPeekExerciseId] = useState<string | null>(null);
  const [peekPausedTimer, setPeekPausedTimer] = useState(false);

  // Auto-log & Completion feedback state
  const [logState, setLogState] = useState<LogSaveState>('idle');
  const [rpeByProfile, setRpeByProfile] = useState<Record<string, number | null>>({});
  const [sessionNotes, setSessionNotes] = useState('');
  const [notesSavedHint, setNotesSavedHint] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);

  const prevSnapshotRef = useRef<TimerSnapshot | null>(null);
  const lastAnnouncedSegRef = useRef<number>(-1);
  const sessionStartedAtRef = useRef<number | null>(null);
  const sessionLogIdRef = useRef<string>(createClientUuid());
  const savedForLogIdRef = useRef<string | null>(null);
  const lastSavedNotesRef = useRef<string>('');
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const snapshot = useMemo(
    () => getTimerSnapshotAt(clockState, timeline, nowMs),
    [clockState, timeline, nowMs],
  );

  const effectiveStatus = snapshot.status;
  const wakeLockState = useScreenWakeLock(
    effectiveStatus === 'running',
    effectiveStatus === 'paused',
  );

  const resetSessionTracking = useCallback(() => {
    sessionLogIdRef.current = createClientUuid();
    sessionStartedAtRef.current = null;
    savedForLogIdRef.current = null;
    lastSavedNotesRef.current = '';
    setLogState('idle');
    setRpeByProfile({});
    setSessionNotes('');
    setNotesSavedHint(false);
    setIsDiscarding(false);
  }, []);

  // Reset cleanly when timeline changes (e.g., attaching matched cooldown or flipping YGIG)
  useEffect(() => {
    audioEngine.cancelSpeech();
    setClockState(resetTimerState());
    setNowMs(performance.now());
    setPeekExerciseId(null);
    setPeekPausedTimer(false);
    prevSnapshotRef.current = null;
    lastAnnouncedSegRef.current = -1;
    resetSessionTracking();
  }, [timeline, resetSessionTracking]);

  // Cancel any active speech synthesis when leaving the player
  useEffect(() => {
    return () => {
      audioEngine.cancelSpeech();
    };
  }, []);

  const startTimer = useCallback(() => {
    audioEngine.unlock();
    const now = performance.now();
    const wasFinished =
      clockState.status === 'finished' ||
      getTimerSnapshotAt(clockState, timeline, now).status === 'finished';
    if (wasFinished) {
      prevSnapshotRef.current = null;
      lastAnnouncedSegRef.current = -1;
      resetSessionTracking();
      sessionStartedAtRef.current = Date.now();
    } else if (sessionStartedAtRef.current === null) {
      sessionStartedAtRef.current = Date.now();
    }
    setClockState((prev) =>
      startTimerState(
        wasFinished
          ? { status: 'finished', accumulatedMs: timeline.totalDurationMs, startedAtMs: null }
          : prev,
        timeline,
        now,
      ),
    );
    setNowMs(now);
  }, [clockState, timeline, resetSessionTracking]);

  const pauseTimer = useCallback(() => {
    const now = performance.now();
    audioEngine.cancelSpeech();
    setClockState((prev) => pauseTimerState(prev, timeline, now));
    setNowMs(now);
  }, [timeline]);

  const restartTimer = useCallback(() => {
    const now = performance.now();
    audioEngine.cancelSpeech();
    prevSnapshotRef.current = null;
    lastAnnouncedSegRef.current = -1;
    resetSessionTracking();
    setClockState(resetTimerState());
    setNowMs(now);
  }, [resetSessionTracking]);

  const togglePlayPause = useCallback(() => {
    if (effectiveStatus === 'running') {
      pauseTimer();
    } else {
      startTimer();
    }
  }, [effectiveStatus, pauseTimer, startTimer]);

  const peekExercise = useMemo(
    () => (peekExerciseId ? allExercises.find((e) => e.id === peekExerciseId) ?? null : null),
    [allExercises, peekExerciseId],
  );

  const openExercisePeek = useCallback(
    (exerciseId: string) => {
      if (!allExercises.some((e) => e.id === exerciseId)) return;
      if (effectiveStatus === 'running') {
        pauseTimer();
        setPeekPausedTimer(true);
      } else {
        setPeekPausedTimer(false);
      }
      setPeekExerciseId(exerciseId);
    },
    [allExercises, effectiveStatus, pauseTimer],
  );

  const closeExercisePeek = useCallback(() => {
    const shouldResume = peekPausedTimer;
    setPeekExerciseId(null);
    setPeekPausedTimer(false);
    if (shouldResume) {
      startTimer();
    }
  }, [peekPausedTimer, startTimer]);

  const jumpToSegment = useCallback(
    (targetIdx: number) => {
      const now = performance.now();
      audioEngine.cancelSpeech();
      const clampedIdx = Math.max(0, Math.min(targetIdx, timeline.segments.length - 1));
      lastAnnouncedSegRef.current = clampedIdx - 1;
      prevSnapshotRef.current = null;
      setClockState((prev) => jumpToSegmentState(prev, timeline, clampedIdx, now));
      setNowMs(now);
    },
    [timeline],
  );

  // Drift-free rAF loop + immediate visibility sync
  useEffect(() => {
    if (clockState.status !== 'running') return;

    let rafId = 0;
    const tickFrame = () => {
      const now = performance.now();
      const nextSnap = getTimerSnapshotAt(clockState, timeline, now);
      setNowMs(now);
      if (nextSnap.status === 'finished') {
        setClockState({
          status: 'finished',
          accumulatedMs: timeline.totalDurationMs,
          startedAtMs: null,
        });
        return;
      }
      rafId = window.requestAnimationFrame(tickFrame);
    };

    rafId = window.requestAnimationFrame(tickFrame);

    const onVis = () => {
      if (document.visibilityState === 'visible') {
        const now = performance.now();
        setNowMs(now);
        const nextSnap = getTimerSnapshotAt(clockState, timeline, now);
        if (nextSnap.status === 'finished') {
          setClockState({
            status: 'finished',
            accumulatedMs: timeline.totalDurationMs,
            startedAtMs: null,
          });
        }
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [clockState, timeline]);

  // Deterministic audio, TTS & visual flash event dispatcher
  useEffect(() => {
    const events = detectTimerEvents(
      prevSnapshotRef.current,
      snapshot,
      lastAnnouncedSegRef.current,
    );
    prevSnapshotRef.current = snapshot;

    if (events.finishedNow) {
      audioEngine.playFinish(audioMode);
      setFlashKey((k) => k + 1);
      return;
    }

    if (events.phaseChanged && snapshot.segment) {
      const seg = snapshot.segment;
      lastAnnouncedSegRef.current = seg.index;
      setFlashKey((k) => k + 1);

      let voiceLine: string | undefined;
      if (seg.kind === 'switch') {
        voiceLine = 'Seitenwechsel';
      } else if (seg.kind === 'work' || seg.kind === 'stretch') {
        const sideSuffix =
          seg.side === 'left' ? ', links' : seg.side === 'right' ? ', rechts' : '';
        if (seg.activePartnerName && seg.exercise) {
          voiceLine = `${seg.activePartnerName} ist dran: ${seg.exercise.nameDe}${sideSuffix}`;
        } else if (seg.activePartnerName) {
          voiceLine = `${seg.activePartnerName} ist dran: ${seg.label}`;
        } else {
          voiceLine = seg.exercise ? `${seg.exercise.nameDe}${sideSuffix}` : seg.label;
        }
      } else if (seg.kind === 'rest' || seg.kind === 'round_rest') {
        if (seg.label === 'Partner-Wechsel' && seg.activePartnerName) {
          voiceLine = `Partner-Wechsel. Gleich dran: ${seg.activePartnerName}`;
        } else {
          const prefix = seg.label === 'Block-Wechsel' ? 'Block-Wechsel' : 'Pause';
          voiceLine =
            seg.nextLabel && seg.nextLabel !== 'Geschafft'
              ? `${prefix}. Als Nächstes: ${seg.nextLabel}`
              : prefix;
        }
      } else if (seg.kind === 'prep') {
        voiceLine =
          seg.nextLabel && seg.nextLabel !== 'Geschafft'
            ? `Bereit machen: ${seg.nextLabel}`
            : 'Bereit machen';
      }

      audioEngine.playPhaseCue(seg.kind, audioMode, voiceLine);
    }

    if (events.countdownTick !== null) {
      audioEngine.playTick(events.countdownTick === 1, audioMode);
    }
  }, [snapshot, audioMode]);

  // Ergonomic keyboard shortcuts on Tablet/Desktop (Space = Play/Pause, Arrows = Skip, Esc = Close sheets)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (peekExerciseId) {
        if (e.code === 'Escape') {
          e.preventDefault();
          closeExercisePeek();
        }
        return;
      }
      if (editingWeight) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setEditingWeight(null);
        }
        return;
      }
      if (effectiveStatus === 'finished') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        jumpToSegment((snapshot.segmentIndex ?? 0) + 1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        jumpToSegment((snapshot.segmentIndex ?? 0) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    peekExerciseId,
    closeExercisePeek,
    editingWeight,
    effectiveStatus,
    togglePlayPause,
    jumpToSegment,
    snapshot.segmentIndex,
  ]);

  const getWeight = useCallback(
    (profileId: string, exerciseId: string) => {
      const entry = weights.find((w) => w.profileId === profileId && w.exerciseId === exerciseId);
      return {
        kg: entry?.defaultWeightKg ?? null,
        isDoubleKb: entry?.isDoubleKb ?? false,
      };
    },
    [weights],
  );

  // Session summary metadata (exercise IDs, primary muscles, total rounds) for auto-logging
  const sessionSummary = useMemo(() => {
    const exerciseIdSet = new Set<string>();
    const muscleSet = new Set<string>();
    let totalRounds = 0;

    for (const blk of effectiveBlocks) {
      totalRounds += Math.max(0, Math.round(blk.rounds));
      for (const ex of blk.exercises) {
        exerciseIdSet.add(ex.id);
        for (const m of ex.primaryMuscles) {
          muscleSet.add(m);
        }
      }
    }

    return {
      exerciseIds: Array.from(exerciseIdSet).slice(0, 60),
      primaryMuscles: Array.from(muscleSet).slice(0, 20),
      totalRounds: Math.min(200, totalRounds),
    };
  }, [effectiveBlocks]);

  const buildParticipantsPayload = useCallback(
    (
      effortMap: Record<string, number | null>,
      weightOverride?: {
        profileId: string;
        exerciseId: string;
        kg: number | null;
        isDoubleKb: boolean;
      },
    ): WorkoutLogParticipantInput[] => {
      return activeProfiles.slice(0, 4).map((prof) => {
        const weightsMap: Record<string, LoggedWeightEntry> = {};
        for (const exId of sessionSummary.exerciseIds) {
          if (
            weightOverride &&
            weightOverride.profileId === prof.id &&
            weightOverride.exerciseId === exId
          ) {
            weightsMap[exId] = {
              kg:
                weightOverride.kg !== null && weightOverride.kg >= 2 && weightOverride.kg <= 64
                  ? weightOverride.kg
                  : null,
              isDoubleKb: weightOverride.isDoubleKb,
            };
          } else {
            const w = getWeight(prof.id, exId);
            weightsMap[exId] = {
              kg: w.kg !== null && w.kg >= 2 && w.kg <= 64 ? w.kg : null,
              isDoubleKb: w.isDoubleKb,
            };
          }
        }
        return {
          profileId: prof.id,
          weights: weightsMap,
          perceivedEffort: effortMap[prof.id] ?? null,
        };
      });
    },
    [activeProfiles, sessionSummary.exerciseIds, getWeight],
  );

  // Auto-save workout log on transition to 'finished'
  useEffect(() => {
    if (effectiveStatus !== 'finished' || logState !== 'idle') return;
    if (activeProfiles.length === 0) return;

    const logId = sessionLogIdRef.current;
    if (savedForLogIdRef.current === logId) return;
    savedForLogIdRef.current = logId;

    const finishedAt = Date.now();
    const durationSec = Math.max(1, Math.min(86400, Math.round(timeline.totalDurationMs / 1000)));
    const startedAt = Math.max(
      0,
      Math.round(sessionStartedAtRef.current ?? finishedAt - timeline.totalDurationMs),
    );

    const payload: CreateWorkoutLogInput = {
      id: logId,
      workoutId: workoutId ?? null,
      title: title.trim().slice(0, 120) || 'Training',
      mode: audience.mode,
      startedAt,
      finishedAt,
      durationSec,
      summary: {
        exerciseIds: sessionSummary.exerciseIds,
        primaryMuscles: sessionSummary.primaryMuscles,
        blockCount: Math.min(30, effectiveBlocks.length),
        totalRounds: sessionSummary.totalRounds,
        partnerStyle: audience.mode === 'partner' ? partnerStyle : undefined,
      },
      notes: '',
      participants: buildParticipantsPayload({}),
    };

    setLogState('saving');
    void onSaveLog(payload)
      .then((res) => {
        if (!mountedRef.current || sessionLogIdRef.current !== logId) return;
        setLogState(res.savedOnline ? 'saved_online' : 'saved_offline');
      })
      .catch(() => {
        if (!mountedRef.current || sessionLogIdRef.current !== logId) return;
        setLogState('error');
      });
  }, [
    effectiveStatus,
    logState,
    activeProfiles.length,
    timeline.totalDurationMs,
    workoutId,
    title,
    audience.mode,
    sessionSummary,
    effectiveBlocks.length,
    partnerStyle,
    buildParticipantsPayload,
    onSaveLog,
  ]);

  const canEditSavedLog = logState === 'saved_online' || logState === 'saved_offline';

  const handleSelectRpe = (profileId: string, value: number) => {
    const nextValue = rpeByProfile[profileId] === value ? null : value;
    const nextMap = { ...rpeByProfile, [profileId]: nextValue };
    setRpeByProfile(nextMap);

    if (canEditSavedLog) {
      void onUpdateLog(sessionLogIdRef.current, {
        participants: buildParticipantsPayload(nextMap),
      }).catch(() => {});
    }
  };

  const handleSaveNotes = useCallback(() => {
    if (!canEditSavedLog) return;
    const trimmed = sessionNotes.trim().slice(0, 400);
    if (trimmed === lastSavedNotesRef.current) return;
    lastSavedNotesRef.current = trimmed;
    const logId = sessionLogIdRef.current;
    void onUpdateLog(logId, { notes: trimmed })
      .then(() => {
        if (!mountedRef.current || sessionLogIdRef.current !== logId) return;
        setNotesSavedHint(true);
      })
      .catch(() => {});
  }, [canEditSavedLog, sessionNotes, onUpdateLog]);

  const handleDiscardLog = async () => {
    if (!canEditSavedLog || isDiscarding) return;
    const logId = sessionLogIdRef.current;
    setIsDiscarding(true);
    try {
      await onDeleteLog(logId);
      if (mountedRef.current && sessionLogIdRef.current === logId) {
        setLogState('discarded');
      }
    } catch {
      // Keep current saved state if delete fails
    } finally {
      if (mountedRef.current && sessionLogIdRef.current === logId) {
        setIsDiscarding(false);
      }
    }
  };

  const handleRetrySaveLog = () => {
    savedForLogIdRef.current = null;
    setLogState('idle');
  };

  // Muscle-matched cooldown recommendation
  const matchedCooldown = useMemo(
    () => generateMatchedCooldown(blocks, allExercises),
    [blocks, allExercises],
  );

  const isAlreadyMatchedCooldown = useMemo(
    () => blocks.length > 0 && blocks.every((b) => b.id === 'matched-cooldown'),
    [blocks],
  );

  // Unique weighted/kettlebell exercises used in this session (for quick +2/-2 kg bump on completion screen)
  const sessionKbExercises = useMemo(() => {
    const seen = new Map<string, { id: string; nameDe: string }>();
    for (const blk of blocks) {
      for (const ex of blk.exercises) {
        const hasWeight =
          ex.category === 'kettlebell' ||
          (ex.category === 'warmup' &&
            activeProfiles.some((p) => getWeight(p.id, ex.id).kg !== null));
        if (hasWeight && !seen.has(ex.id)) {
          seen.set(ex.id, { id: ex.id, nameDe: ex.nameDe });
        }
      }
    }
    return Array.from(seen.values());
  }, [blocks, activeProfiles, getWeight]);

  const bumpWeight = (profileId: string, exerciseId: string, delta: number) => {
    const cur = getWeight(profileId, exerciseId);
    let nextVal: number;
    let nextDouble = cur.isDoubleKb;
    if (cur.kg === null) {
      if (delta <= 0) return;
      nextVal = 4;
      nextDouble = false;
    } else {
      nextVal = Math.max(4, Math.min(32, cur.kg + delta));
      if (nextVal === cur.kg) return;
    }
    void onUpdateWeight(profileId, exerciseId, nextVal, nextDouble).catch(() => {});
    if (canEditSavedLog) {
      void onUpdateLog(sessionLogIdRef.current, {
        participants: buildParticipantsPayload(rpeByProfile, {
          profileId,
          exerciseId,
          kg: nextVal,
          isDoubleKb: nextDouble,
        }),
      }).catch(() => {});
    }
  };

  const currentSeg = snapshot.segment;
  const activeKind: TimerPhaseKind | 'finished' =
    effectiveStatus === 'finished' ? 'finished' : currentSeg?.kind ?? 'prep';
  const visuals = getPhaseVisuals(activeKind);

  const cycleAudioMode = () => {
    const order: AudioMode[] = ['tones', 'tones_and_voice', 'mute'];
    const idx = order.indexOf(audioMode);
    const nextMode = order[(idx + 1) % order.length]!;
    if (nextMode === 'mute') {
      audioEngine.cancelSpeech();
    }
    onAudioModeChange(nextMode);
  };

  // Ring geometry (with room for outer chronometer ticks & glowing leading tip orb)
  const ringSize = 300;
  const ringCenter = ringSize / 2;
  const strokeWidth = 13;
  const radius = 124;
  const circumference = 2 * Math.PI * radius;
  const ringRemainingRatio = effectiveStatus === 'finished' ? 0 : 1 - snapshot.segmentProgress;
  const clampedRatio = Math.max(0, Math.min(1, ringRemainingRatio));
  const dashOffset = circumference * (1 - clampedRatio);
  const tipAngle = 2 * Math.PI * clampedRatio;
  const tipX = ringCenter + radius * Math.cos(tipAngle);
  const tipY = ringCenter + radius * Math.sin(tipAngle);

  const isRunning = effectiveStatus === 'running';
  const isCountdown =
    isRunning && snapshot.segmentRemainingSec > 0 && snapshot.segmentRemainingSec <= 3;
  const isNextImminent =
    isRunning && snapshot.segmentRemainingSec > 0 && snapshot.segmentRemainingSec <= 5;
  const nextThumbSrc = getFirstMotionFrameSrc(currentSeg?.nextExercise?.id);

  const displayExercise =
    currentSeg?.kind === 'rest' || currentSeg?.kind === 'round_rest' || currentSeg?.kind === 'prep'
      ? currentSeg.exercise ?? currentSeg.nextExercise
      : currentSeg?.exercise ?? null;

  const isRestLike =
    currentSeg?.kind === 'rest' || currentSeg?.kind === 'round_rest' || currentSeg?.kind === 'prep';

  const showYgigToggle =
    audience.mode === 'partner' &&
    activeProfiles.length >= 2 &&
    effectiveStatus === 'idle' &&
    Boolean(onPartnerStyleChange);

  const showWarmupToggle =
    effectiveStatus === 'idle' &&
    Boolean(matchedWarmup) &&
    Boolean(onIncludeWarmupChange);

  const activePartnerIdx = currentSeg?.activePartnerIndex ?? null;
  const hasActivePartnerTurn = isYgigActive && activePartnerIdx !== null;

  const renderTransportControls = (compact = false) => (
    <div className={`flex items-center justify-center ${compact ? 'gap-2.5' : 'gap-3.5 sm:gap-4'}`}>
      <button
        type="button"
        onClick={() => jumpToSegment((currentSeg?.index ?? 0) - 1)}
        disabled={!currentSeg || currentSeg.index <= 0}
        aria-label="Vorherige Phase"
        className={`${compact ? 'h-12 w-12' : 'h-14 w-14 sm:h-15 sm:w-15'} rounded-2xl bf-card bf-tactile flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35 cursor-pointer`}
      >
        <SkipBack size={compact ? 19 : 22} />
      </button>

      <button
        type="button"
        onClick={togglePlayPause}
        aria-label={effectiveStatus === 'running' ? 'Pausieren' : 'Starten'}
        className={`${compact ? 'h-12 w-32 text-sm' : 'h-16 w-32 sm:h-17 sm:w-40 text-base'} rounded-2xl text-white font-semibold bf-tactile flex items-center justify-center gap-2 cursor-pointer`}
        style={{
          background: `linear-gradient(135deg, ${visuals.from}, ${visuals.to})`,
          boxShadow: `0 16px 32px -12px ${visuals.from}`,
        }}
      >
        {effectiveStatus === 'running' ? (
          <>
            <Pause size={compact ? 20 : 24} fill="currentColor" />
            <span>Pause</span>
          </>
        ) : (
          <>
            <Play size={compact ? 20 : 24} fill="currentColor" />
            <span>{effectiveStatus === 'paused' ? 'Weiter' : 'Los'}</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={() => jumpToSegment((currentSeg?.index ?? 0) + 1)}
        disabled={!currentSeg || currentSeg.index >= timeline.segments.length - 1}
        aria-label="Nächste Phase"
        className={`${compact ? 'h-12 w-12' : 'h-14 w-14 sm:h-15 sm:w-15'} rounded-2xl bf-card bf-tactile flex items-center justify-center text-[var(--text-primary)] disabled:opacity-35 cursor-pointer`}
      >
        <SkipForward size={compact ? 19 : 22} />
      </button>

      {effectiveStatus !== 'idle' && (
        <button
          type="button"
          onClick={restartTimer}
          aria-label="Timer zurücksetzen"
          title="Von vorn starten"
          className={`${compact ? 'h-12 w-12' : 'h-14 w-14 sm:h-15 sm:w-15'} rounded-2xl bf-card bf-tactile flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer`}
        >
          <RotateCcw size={compact ? 18 : 20} />
        </button>
      )}
    </div>
  );

  // Completion Screen
  if (effectiveStatus === 'finished') {
    const showMatchedCooldownCta =
      Boolean(onStartMatchedCooldown) && Boolean(matchedCooldown) && !isAlreadyMatchedCooldown;

    return (
      <div className="relative min-h-[100dvh] safe-shell flex flex-col items-center overflow-y-auto">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 bf-ambient-glow"
          style={{
            background: `radial-gradient(circle at 50% 35%, ${visuals.glow} 0%, transparent 62%)`,
          }}
        />
        <div className="relative z-10 w-full max-w-xl my-auto bf-hero rounded-[2rem] p-5 sm:p-8 text-center">
          <div
            className="mx-auto mb-3.5 h-15 w-15 rounded-2xl flex items-center justify-center text-white"
            style={{
              background: `linear-gradient(135deg, ${visuals.from}, ${visuals.to})`,
            }}
          >
            <Check size={30} strokeWidth={2.6} />
          </div>
          <p className="micro-label mb-1">Training abgeschlossen</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-wide">{title}</h1>
          <p className="font-mono-num text-sm sm:text-base text-[var(--text-secondary)] mt-1.5">
            Gesamtzeit {formatClockMs(timeline.totalDurationMs)} ·{' '}
            {activeProfiles.map((p) => p.displayName).join(' & ')}
            {isYgigActive ? ' · YGIG' : ''}
          </p>

          {/* Auto-log status pill + subtle Discard action */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {logState === 'saving' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--hairline)] animate-pulse">
                Wird im Verlauf gespeichert…
              </span>
            )}
            {logState === 'saved_online' && (
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border"
                style={{
                  background: 'var(--phase-stretch-soft)',
                  borderColor: 'var(--phase-stretch-from)',
                  color: 'var(--phase-stretch-from)',
                }}
              >
                <Check size={13} strokeWidth={2.6} />
                Im Verlauf gespeichert
              </span>
            )}
            {logState === 'saved_offline' && (
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border"
                style={{
                  background: 'var(--phase-switch-soft)',
                  borderColor: 'var(--phase-switch-from)',
                  color: 'var(--phase-switch-from)',
                }}
              >
                <CloudOff size={13} />
                Offline vorgemerkt · synchronisiert automatisch
              </span>
            )}
            {logState === 'discarded' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[var(--surface-subtle)] text-[var(--text-muted)] border border-[var(--hairline)]">
                <Trash2 size={12} />
                Verworfen
              </span>
            )}
            {logState === 'error' && (
              <>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--hairline)]">
                  Speichern fehlgeschlagen
                </span>
                <button
                  type="button"
                  onClick={handleRetrySaveLog}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2 cursor-pointer"
                >
                  Nochmal versuchen
                </button>
              </>
            )}
            {canEditSavedLog && (
              <button
                type="button"
                onClick={() => void handleDiscardLog()}
                disabled={isDiscarding}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Trash2 size={12} />
                Verwerfen
              </button>
            )}
          </div>

          {/* RPE (1-5) + Optional 1-line Notes (shown unless discarded) */}
          {logState !== 'discarded' && activeProfiles.length > 0 && (
            <div className="mt-5 text-left rounded-2xl bg-[var(--surface-subtle)] p-4 space-y-3.5 border border-[var(--hairline)]">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="micro-label">Anstrengung (RPE)</span>
                  <span className="text-[11px] text-[var(--text-muted)]">1 Locker – 5 Max</span>
                </div>
                <div className="space-y-2.5">
                  {activeProfiles.map((prof) => {
                    const selectedRpe = rpeByProfile[prof.id] ?? null;
                    return (
                      <div key={prof.id} className="space-y-1.5">
                        {activeProfiles.length > 1 && (
                          <span className="text-xs font-medium text-[var(--text-secondary)] block">
                            {prof.displayName}
                          </span>
                        )}
                        <div className="grid grid-cols-5 gap-1.5">
                          {RPE_OPTIONS.map((opt) => {
                            const isSelected = selectedRpe === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={!canEditSavedLog}
                                onClick={() => handleSelectRpe(prof.id, opt.value)}
                                aria-pressed={isSelected}
                                className="py-2 px-1 rounded-xl bf-tactile border flex flex-col items-center justify-center gap-0.5 disabled:opacity-50 cursor-pointer"
                                style={{
                                  background: isSelected
                                    ? 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))'
                                    : 'var(--card-surface)',
                                  borderColor: isSelected ? 'transparent' : 'var(--hairline)',
                                  color: isSelected ? '#FFFFFF' : 'var(--text-primary)',
                                }}
                              >
                                <span className="font-mono-num text-sm font-bold leading-none">
                                  {opt.value}
                                </span>
                                <span
                                  className="text-[10px] font-medium leading-tight truncate max-w-full"
                                  style={{
                                    color: isSelected
                                      ? 'rgba(255, 255, 255, 0.92)'
                                      : 'var(--text-secondary)',
                                  }}
                                >
                                  {opt.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 1-line Session Note */}
              <div className="pt-2.5 border-t border-[var(--hairline)] space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor={`${rawUid}-notes`} className="micro-label">
                    Notiz
                  </label>
                  {notesSavedHint && (
                    <span
                      className="text-[11px] font-medium"
                      style={{ color: 'var(--phase-stretch-from)' }}
                    >
                      Gespeichert
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id={`${rawUid}-notes`}
                    type="text"
                    maxLength={400}
                    value={sessionNotes}
                    onChange={(e) => {
                      setSessionNotes(e.target.value);
                      if (notesSavedHint) setNotesSavedHint(false);
                    }}
                    onBlur={handleSaveNotes}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSaveNotes();
                        e.currentTarget.blur();
                      }
                    }}
                    placeholder="Kurze Notiz (z. B. 16 kg fühlte sich leicht an)..."
                    className="flex-1 min-w-0 h-10 px-3 rounded-xl bf-card text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--phase-stretch-from)]"
                  />
                  {sessionNotes.trim() !== lastSavedNotesRef.current && canEditSavedLog && (
                    <button
                      type="button"
                      onClick={handleSaveNotes}
                      className="h-10 px-3 rounded-xl bf-card bf-tactile text-xs font-semibold shrink-0 cursor-pointer"
                      style={{ color: 'var(--phase-stretch-from)' }}
                    >
                      Speichern
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Quick +2 kg / -2 kg standard weight bump */}
          {sessionKbExercises.length > 0 && (
            <div className="mt-4 text-left rounded-2xl bg-[var(--surface-subtle)] p-4 space-y-3 border border-[var(--hairline)]">
              <div className="flex items-center justify-between">
                <span className="micro-label">Standardgewichte anpassen</span>
                <span className="text-[11px] text-[var(--text-muted)]">Speichert sofort</span>
              </div>
              <div className="space-y-2.5">
                {sessionKbExercises.slice(0, 6).map((ex) => (
                  <div
                    key={ex.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 last:pb-0 border-b last:border-b-0 border-[var(--hairline)]"
                  >
                    <span className="text-sm font-medium truncate">{ex.nameDe}</span>
                    <div className="flex flex-wrap gap-2">
                      {activeProfiles.map((prof) => {
                        const w = getWeight(prof.id, ex.id);
                        return (
                          <div
                            key={prof.id}
                            className="inline-flex items-center gap-1.5 rounded-xl bf-card px-2 py-1"
                          >
                            {activeProfiles.length > 1 && (
                              <span className="text-[11px] text-[var(--text-muted)] pr-0.5">
                                {prof.displayName}
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={w.kg === null || w.kg <= 4}
                              onClick={() => bumpWeight(prof.id, ex.id, -2)}
                              aria-label={`${prof.displayName} ${ex.nameDe} 2 kg leichter`}
                              className="h-7 w-7 rounded-lg bg-[var(--surface-subtle)] bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
                            >
                              <Minus size={13} />
                            </button>
                            <span className="font-mono-num text-xs font-semibold min-w-[54px] text-center">
                              {formatWeightLabel(w.kg, w.isDoubleKb)}
                            </span>
                            <button
                              type="button"
                              disabled={w.kg !== null && w.kg >= 32}
                              onClick={() => bumpWeight(prof.id, ex.id, 2)}
                              aria-label={`${prof.displayName} ${ex.nameDe} 2 kg schwerer`}
                              className="h-7 w-7 rounded-lg bg-[var(--surface-subtle)] bf-tactile flex items-center justify-center disabled:opacity-35 cursor-pointer"
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 space-y-3">
            {showMatchedCooldownCta && matchedCooldown && onStartMatchedCooldown && (
              <button
                type="button"
                onClick={() => onStartMatchedCooldown(matchedCooldown)}
                className="w-full min-h-16 px-4 py-3 rounded-2xl text-white bf-tactile flex flex-col items-center justify-center gap-1 cursor-pointer"
                style={{
                  background:
                    'linear-gradient(135deg, var(--phase-stretch-from), var(--phase-stretch-to))',
                  boxShadow: '0 16px 32px -14px var(--phase-stretch-from)',
                }}
              >
                <span className="font-semibold text-base flex items-center justify-center gap-2">
                  <Sparkles size={18} className="shrink-0" />
                  <span>
                    + {matchedCooldown.estimatedMinutes} Min {matchedCooldown.title}
                  </span>
                </span>
                {matchedCooldown.exercises.length > 0 && (
                  <span className="text-xs text-white/85 font-normal leading-snug line-clamp-1 max-w-full">
                    {matchedCooldown.exercises.map((e) => e.nameDe).join(' · ')}
                  </span>
                )}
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
      {/* Living dual-orb ambient phase light field */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bf-ambient-glow overflow-hidden"
      >
        <div
          className="bf-ambient-orb-a absolute -top-24 -left-24 w-[62vw] h-[62vw] max-w-[780px] max-h-[780px] rounded-full blur-3xl"
          style={{
            background: `radial-gradient(circle, ${visuals.glow} 0%, transparent 68%)`,
            opacity: isRunning ? 1 : 0.72,
          }}
        />
        <div
          className="bf-ambient-orb-b absolute -bottom-28 -right-24 w-[58vw] h-[58vw] max-w-[740px] max-h-[740px] rounded-full blur-3xl"
          style={{
            background: `radial-gradient(circle, ${visuals.glow} 0%, transparent 70%)`,
            opacity: isRunning ? 0.95 : 0.65,
          }}
        />
      </div>

      {/* Visual pulse overlay on phase transition */}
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
        <header className="player-header flex items-center justify-between gap-2 min-w-0 w-full">
          <button
            type="button"
            onClick={() => {
              audioEngine.cancelSpeech();
              onExit();
            }}
            className="h-11 px-3 sm:px-3.5 rounded-xl bf-card bf-tactile flex items-center gap-2 text-sm font-medium min-w-0 cursor-pointer"
          >
            <ArrowLeft size={17} className="shrink-0" />
            <span
              className={`truncate ${
                showYgigToggle && showWarmupToggle
                  ? 'max-w-[74px] sm:max-w-[210px]'
                  : showYgigToggle
                    ? 'max-w-[100px] sm:max-w-[240px]'
                    : showWarmupToggle
                      ? 'max-w-[115px] sm:max-w-[260px]'
                      : 'max-w-[140px] sm:max-w-[280px]'
              }`}
            >
              {title}
            </span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Optional 3-Min Muscle-Matched Warm-up Toggle before starting */}
            {showWarmupToggle && onIncludeWarmupChange && (
              <button
                type="button"
                role="switch"
                aria-checked={includeWarmup}
                onClick={() => onIncludeWarmupChange(!includeWarmup)}
                title="3-Minuten-Mobilisation vor diesem Workout ein- oder ausschalten"
                className="h-11 px-2.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-semibold border bf-tactile flex items-center gap-1.5 cursor-pointer"
                style={{
                  background: includeWarmup ? 'var(--phase-stretch-soft)' : 'var(--surface-subtle)',
                  borderColor: includeWarmup ? 'var(--phase-stretch-from)' : 'var(--hairline)',
                  color: includeWarmup ? 'var(--phase-stretch-from)' : 'var(--text-secondary)',
                }}
              >
                <Flame size={14} />
                <span className="hidden sm:inline">Warm-up</span>
                <span className="sm:hidden">+3m</span>
              </button>
            )}

            {/* Partner Style Quick Toggle (Idle) or Subtle YGIG Badge (Running/Paused) */}
            {showYgigToggle && onPartnerStyleChange ? (
              <div
                role="group"
                aria-label="Partner-Modus wählen"
                className="flex items-center gap-0.5 h-11 p-1 rounded-xl bf-card overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => onPartnerStyleChange('simultaneous')}
                  aria-pressed={partnerStyle === 'simultaneous'}
                  style={{
                    height: '100%',
                    background:
                      partnerStyle === 'simultaneous'
                        ? `linear-gradient(135deg, ${visuals.from}, ${visuals.to})`
                        : 'transparent',
                    color: partnerStyle === 'simultaneous' ? '#FFFFFF' : 'var(--text-secondary)',
                  }}
                  className="px-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold bf-tactile flex items-center justify-center cursor-pointer"
                >
                  Gleichzeitig
                </button>
                <button
                  type="button"
                  onClick={() => onPartnerStyleChange('ygig')}
                  aria-pressed={partnerStyle === 'ygig'}
                  style={{
                    height: '100%',
                    background:
                      partnerStyle === 'ygig'
                        ? `linear-gradient(135deg, ${visuals.from}, ${visuals.to})`
                        : 'transparent',
                    color: partnerStyle === 'ygig' ? '#FFFFFF' : 'var(--text-secondary)',
                  }}
                  className="px-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold bf-tactile flex items-center justify-center cursor-pointer"
                >
                  YGIG
                </button>
              </div>
            ) : isYgigActive ? (
              <div
                title="You Go, I Go — Partner wechseln sich ab"
                className="flex items-center gap-1.5 h-10 px-2.5 sm:px-3 rounded-xl text-xs font-semibold tracking-wider uppercase border"
                style={{
                  background: visuals.soft,
                  borderColor: visuals.from,
                  color: visuals.from,
                }}
              >
                <Users size={13} />
                <span>YGIG</span>
              </div>
            ) : null}

            {/* Wake Lock badge — always highlighted if blocked by battery saver */}
            {wakeLockState === 'blocked' ? (
              <div
                title="Energiesparmodus blockiert Wake Lock — Display ggf. manuell aktiv halten"
                className="flex items-center gap-1.5 h-10 px-2.5 sm:px-3 rounded-xl text-xs font-medium border"
                style={{
                  background: 'var(--phase-switch-soft)',
                  borderColor: 'var(--phase-switch-from)',
                  color: 'var(--phase-switch-from)',
                }}
              >
                <AlertTriangle size={14} />
                <span className="hidden xs:inline sm:inline">Sparmodus</span>
              </div>
            ) : (
              <div
                title={
                  wakeLockState === 'active'
                    ? 'Display bleibt während des Trainings aktiv'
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
                <span>{wakeLockState === 'active' ? 'Display an' : 'Wake Lock'}</span>
              </div>
            )}

            {/* Audio Mode Cycle */}
            <button
              type="button"
              onClick={cycleAudioMode}
              aria-label="Audio-Modus wechseln"
              className="h-11 px-3 sm:px-3.5 rounded-xl bf-card bf-tactile flex items-center gap-2 text-xs sm:text-sm font-medium cursor-pointer"
            >
              {audioMode === 'mute' ? (
                <VolumeX size={16} />
              ) : audioMode === 'tones_and_voice' ? (
                <MessageSquare size={16} style={{ color: visuals.from }} />
              ) : (
                <Volume2 size={16} style={{ color: visuals.from }} />
              )}
              <span className="hidden sm:inline">
                {audioMode === 'tones'
                  ? 'Töne'
                  : audioMode === 'tones_and_voice'
                    ? 'Töne + Stimme'
                    : 'Stumm'}
              </span>
            </button>
          </div>
        </header>

        {/* Main stage (adapts seamlessly to Pixel Portrait, Pixel Landscape & Galaxy Tab S10 FE!) */}
        <div className="player-stage">
          {/* Left Column: Luminous Hero Ring + Bold Block/Round + Countdown + Tablet Controls */}
          <section
            className={`player-left-col bf-hero bf-phase-glow-card rounded-[1.75rem] p-4 sm:p-6 relative overflow-hidden ${
              isRunning ? 'bf-card-breathing' : ''
            } ${isCountdown ? 'bf-card-countdown' : ''}`}
            style={
              {
                '--glow-from': visuals.from,
                '--glow-to': visuals.to,
                '--glow-soft': visuals.soft,
              } as React.CSSProperties
            }
          >
            {/* Subtle top-edge luminous gradient accent hairline */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
              style={{
                background: `linear-gradient(90deg, transparent 5%, ${visuals.from} 35%, ${visuals.to} 65%, transparent 95%)`,
                opacity: isRunning ? 0.95 : 0.6,
              }}
            />

            {/* Phase Header Pill + Bold High-Contrast Block & Round Badges */}
            <div className="w-full flex items-center justify-between gap-1.5 sm:gap-2 mb-1 min-w-0">
              <span
                className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-sm lg:text-base font-bold tracking-wider uppercase min-w-0 border"
                style={{
                  background: visuals.soft,
                  color: visuals.from,
                  borderColor: visuals.from,
                  boxShadow: isRunning ? `0 0 18px -6px ${visuals.from}` : 'none',
                }}
              >
                <span
                  className={`h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full shrink-0 ${isRunning ? 'bf-live-dot' : ''}`}
                  style={{ background: visuals.from }}
                />
                <span className="truncate">{currentSeg?.label ?? 'Bereit'}</span>
              </span>

              <div
                className="inline-flex items-center gap-1.5 sm:gap-3 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full border shrink-0"
                style={{
                  background: 'var(--surface-subtle-hover)',
                  borderColor: 'var(--hairline-strong)',
                }}
              >
                {currentSeg && currentSeg.totalBlocks > 1 && (
                  <>
                    <span className="inline-flex items-baseline gap-1">
                      <span className="text-[9px] sm:text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                        Block
                      </span>
                      <span className="font-mono-num text-xs sm:text-base lg:text-lg font-extrabold text-[var(--text-primary)]">
                        {currentSeg.blockIndex + 1}
                        <span className="text-[var(--text-muted)] font-semibold">
                          /{currentSeg.totalBlocks}
                        </span>
                      </span>
                    </span>
                    <span className="h-3 sm:h-3.5 w-px bg-[var(--hairline-strong)]" aria-hidden="true" />
                  </>
                )}
                <span className="inline-flex items-baseline gap-1">
                  <span className="text-[9px] sm:text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Runde
                  </span>
                  <span className="font-mono-num text-xs sm:text-base lg:text-lg font-extrabold">
                    <span style={{ color: visuals.from }}>
                      {currentSeg ? String(currentSeg.round).padStart(2, '0') : '01'}
                    </span>
                    <span className="text-[var(--text-muted)] font-semibold">
                      /{currentSeg ? String(currentSeg.totalRounds).padStart(2, '0') : '01'}
                    </span>
                  </span>
                </span>
              </div>
            </div>

            {/* Luminous Chronometer SVG Progress Ring */}
            <div className="relative player-ring-box flex items-center justify-center my-auto">
              {/* Soft breathing halo wave behind ring while running */}
              {isRunning && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-2 rounded-full border-2 ${
                    isCountdown ? 'bf-ring-ripple-fast' : 'bf-ring-ripple'
                  }`}
                  style={{
                    borderColor: visuals.from,
                    boxShadow: `0 0 36px -4px ${visuals.from}`,
                  }}
                />
              )}

              {/* Subtle soft radial ambient core inside ring */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-6 rounded-full"
                style={{
                  background: `radial-gradient(circle, ${visuals.soft} 0%, transparent 72%)`,
                  opacity: isRunning ? 0.95 : 0.55,
                }}
              />

              <svg
                viewBox={`0 0 ${ringSize} ${ringSize}`}
                className="w-full h-full -rotate-90 overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={ringGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={visuals.from} />
                    <stop offset="100%" stopColor={visuals.to} />
                  </linearGradient>
                  <filter id={ringGlowId} x="-25%" y="-25%" width="150%" height="150%">
                    <feDropShadow
                      dx="0"
                      dy="0"
                      stdDeviation={isCountdown ? '5.5' : '3.5'}
                      floodColor={visuals.from}
                      floodOpacity={isRunning ? '0.68' : '0.38'}
                    />
                  </filter>
                </defs>

                {/* Subtle outer studio dial tick ring */}
                <circle
                  cx={ringCenter}
                  cy={ringCenter}
                  r={radius + 14}
                  fill="none"
                  stroke="var(--hairline-strong)"
                  strokeWidth={2}
                  strokeDasharray="2 12.45"
                  opacity={isRunning ? 0.85 : 0.45}
                />

                {/* Base track */}
                <circle
                  cx={ringCenter}
                  cy={ringCenter}
                  r={radius}
                  fill="none"
                  stroke="var(--ring-track)"
                  strokeWidth={strokeWidth}
                />

                {/* Active luminous gradient arc */}
                <circle
                  cx={ringCenter}
                  cy={ringCenter}
                  r={radius}
                  fill="none"
                  stroke={`url(#${ringGradId})`}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  filter={`url(#${ringGlowId})`}
                  style={{ transition: 'stroke 420ms ease' }}
                />

                {/* Glowing live orb riding the exact moving tip of the progress arc */}
                {clampedRatio > 0.01 && (
                  <g>
                    <circle
                      cx={tipX}
                      cy={tipY}
                      r={isCountdown ? 12.5 : 10.5}
                      fill={visuals.to}
                      opacity={isRunning ? 0.36 : 0.22}
                    />
                    <circle
                      cx={tipX}
                      cy={tipY}
                      r={6.5}
                      fill="#FFFFFF"
                      stroke={visuals.from}
                      strokeWidth={3.2}
                    />
                  </g>
                )}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                <div
                  key={isCountdown ? `pop-${snapshot.segmentRemainingSec}` : 'steady'}
                  className={`font-display font-bold tracking-tight player-countdown-digits ${
                    isCountdown ? 'bf-digit-pop' : ''
                  }`}
                  style={
                    isCountdown
                      ? {
                          color: visuals.from,
                          textShadow: `0 0 28px ${visuals.glow}`,
                        }
                      : undefined
                  }
                >
                  {snapshot.segmentRemainingSec < 60
                    ? String(snapshot.segmentRemainingSec).padStart(2, '0')
                    : formatClockMs(snapshot.segmentRemainingMs)}
                </div>
                <div className="font-mono-num text-xs sm:text-sm lg:text-base font-semibold text-[var(--text-secondary)] mt-1 px-2.5 py-0.5 rounded-full bg-[var(--surface-subtle)]">
                  Rest {formatClockMs(snapshot.totalRemainingMs)}
                </div>
              </div>
            </div>

            {/* Overall Workout Progress Shimmer Bar + Tablet Controls */}
            <div className="w-full space-y-3 mt-1">
              <div className="w-full h-2 rounded-full bg-[var(--ring-track)] overflow-hidden relative">
                <div
                  className={`h-full rounded-full relative overflow-hidden ${
                    isRunning ? 'bf-progress-shimmer' : ''
                  }`}
                  style={{
                    width: `${Math.round(snapshot.overallProgress * 1000) / 10}%`,
                    background: `linear-gradient(90deg, ${visuals.from}, ${visuals.to})`,
                    boxShadow: `0 0 12px ${visuals.from}`,
                  }}
                />
              </div>
              <div className="player-tablet-controls flex-col items-center gap-2 pt-1">
                {renderTransportControls(false)}
                <p className="bf-keyboard-hint text-[11px] text-[var(--text-muted)] tracking-wide">
                  Leertaste: Start/Pause · ← / →: Phase wechseln · Übung antippen: Technik
                </p>
              </div>
            </div>
          </section>

          {/* Right Column: Compact Exercise Header + Live Stop-Motion Stage + Glowing Next Preview */}
          <section className="player-right-col min-w-0">
            {/* Active Exercise Header Card */}
            {displayExercise ? (
              <div className="player-exercise-card bf-card rounded-[1.5rem] p-3.5 sm:p-4 lg:p-5 w-full max-w-full min-w-0 overflow-hidden">
                <button
                  type="button"
                  onClick={() => openExercisePeek(displayExercise.id)}
                  aria-label={`${displayExercise.nameDe} — Technik und Bewegung kurz ansehen`}
                  className="w-full text-left cursor-pointer group block"
                >
                  <div className="flex items-center justify-between gap-2 mb-1 min-w-0 w-full">
                    {currentSeg?.activePartnerName ? (
                      <span
                        className="inline-flex items-center gap-1.5 px-3 py-0.5 sm:py-1 rounded-full text-xs sm:text-sm lg:text-base font-bold tracking-wide truncate min-w-0 max-w-full"
                        style={
                          currentSeg.kind === 'work' || currentSeg.kind === 'stretch'
                            ? {
                                background: `linear-gradient(135deg, ${visuals.from}, ${visuals.to})`,
                                color: '#FFFFFF',
                                boxShadow: `0 6px 16px -6px ${visuals.from}`,
                              }
                            : {
                                background: visuals.soft,
                                color: visuals.from,
                                border: `1.5px solid ${visuals.from}`,
                              }
                        }
                      >
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{
                            background:
                              currentSeg.kind === 'work' || currentSeg.kind === 'stretch'
                                ? '#FFFFFF'
                                : visuals.from,
                          }}
                        />
                        <span className="truncate">
                          {currentSeg.kind === 'work' || currentSeg.kind === 'stretch'
                            ? `Jetzt dran: ${currentSeg.activePartnerName}`
                            : `Gleich dran: ${currentSeg.activePartnerName}`}
                        </span>
                      </span>
                    ) : (
                      <p className="micro-label truncate min-w-0 flex-1">
                        {isRestLike ? 'Gleich geht’s weiter mit' : currentSeg?.blockTitle ?? 'Übung'}
                      </p>
                    )}

                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 transition-colors"
                      style={{
                        background: 'var(--surface-subtle)',
                        borderColor: 'var(--hairline)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <Eye size={12} />
                      <span>Technik</span>
                    </span>
                  </div>

                  <h2 className="player-exercise-title font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-wide leading-tight truncate">
                    {displayExercise.nameDe}
                  </h2>
                  <p className="player-exercise-cue text-sm sm:text-base lg:text-lg text-[var(--text-secondary)] mt-0.5 leading-snug">
                    {displayExercise.shortCue}
                  </p>
                </button>

                {/* Target reps + Muscle tags + compact optional inline weight pills */}
                {(currentSeg?.targetReps ||
                  displayExercise.primaryMuscles.length > 0 ||
                  displayExercise.category === 'kettlebell' ||
                  displayExercise.category === 'warmup') && (
                  <div
                    className={`${
                      currentSeg?.targetReps ? '' : 'player-muscle-tags '
                    }flex flex-wrap items-center gap-1.5 mt-2`}
                  >
                    {currentSeg?.targetReps && (
                      <span
                        className="font-mono-num text-xs font-semibold px-2.5 py-0.5 rounded-full max-w-full truncate"
                        style={{ background: visuals.soft, color: visuals.from }}
                      >
                        {currentSeg.targetReps}
                      </span>
                    )}
                    {displayExercise.primaryMuscles.map((m) => (
                      <span
                        key={m}
                        className="player-muscle-tags px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--hairline)]"
                      >
                        {MUSCLE_LABELS_DE[m] ?? m}
                      </span>
                    ))}
                    {(displayExercise.category === 'kettlebell' ||
                      displayExercise.category === 'warmup') &&
                      activeProfiles.map((prof, idx) => {
                        const w = getWeight(prof.id, displayExercise.id);
                        if (displayExercise.category === 'warmup' && w.kg === null) return null;
                        const isPartnerActive = hasActivePartnerTurn && idx === activePartnerIdx;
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
                            aria-label={`Gewicht für ${prof.displayName} anpassen`}
                            className="player-muscle-tags inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono-num font-semibold border bf-tactile cursor-pointer"
                            style={
                              isPartnerActive
                                ? {
                                    background: visuals.soft,
                                    borderColor: visuals.from,
                                    color: visuals.from,
                                  }
                                : {
                                    background: 'var(--surface-subtle)',
                                    borderColor: 'var(--hairline)',
                                    color: 'var(--text-secondary)',
                                  }
                            }
                          >
                            <Dumbbell size={11} className="shrink-0" />
                            <span>
                              {activeProfiles.length > 1 ? `${prof.displayName} ` : ''}
                              {formatWeightLabel(w.kg, w.isDoubleKb)}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>
            ) : (
              <div className="player-exercise-card bf-card rounded-[1.5rem] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 mb-1 min-w-0">
                  <p className="micro-label truncate">
                    {isRestLike ? 'Gleich geht’s weiter mit' : currentSeg?.blockTitle ?? 'Übung'}
                  </p>
                  {currentSeg?.targetReps && (
                    <span
                      className="font-mono-num text-xs font-semibold px-2.5 py-0.5 rounded-full shrink-0"
                      style={{ background: visuals.soft, color: visuals.from }}
                    >
                      {currentSeg.targetReps}
                    </span>
                  )}
                </div>

                <h2 className="player-exercise-title font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-wide leading-tight truncate">
                  {currentSeg?.blockTitle ?? title}
                </h2>
              </div>
            )}

            {/* Live Stop-Motion Stage filling the center space of the right column */}
            <LivePlayerMotionStage
              exerciseId={displayExercise?.id ?? null}
              exerciseName={displayExercise?.nameDe ?? currentSeg?.blockTitle ?? title}
              fallbackCue={displayExercise?.shortCue ?? 'Bleib im Rhythmus — starke Haltung!'}
              phaseFrom={visuals.from}
              phaseTo={visuals.to}
              phaseSoft={visuals.soft}
              isTimerRunning={isRunning}
              isCountdown={isCountdown}
              isRestOrPrep={isRestLike}
              isPausedOverlayOpen={Boolean(peekExerciseId || editingWeight)}
              onInspect={displayExercise ? () => openExercisePeek(displayExercise.id) : undefined}
            />

            {/* Prominent Glowing "ALS NÄCHSTES" Preview Card */}
            {currentSeg?.nextExercise ? (
              <button
                type="button"
                onClick={() => openExercisePeek(currentSeg.nextExercise!.id)}
                aria-label={`Als Nächstes: ${currentSeg.nextExercise.nameDe} — Technik kurz ansehen`}
                className={`player-next-card bf-next-glow bf-tactile rounded-2xl px-4 py-3 w-full max-w-full min-w-0 text-left flex items-center justify-between gap-3 cursor-pointer overflow-hidden relative ${
                  isNextImminent ? 'bf-next-ready' : ''
                }`}
                style={
                  {
                    '--glow-from': visuals.from,
                    '--glow-to': visuals.to,
                    '--glow-soft': visuals.soft,
                  } as React.CSSProperties
                }
              >
                {/* Luminous left vertical edge accent */}
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-1.5 rounded-r-full"
                  style={{
                    background: `linear-gradient(180deg, ${visuals.from}, ${visuals.to})`,
                    boxShadow: `0 0 12px ${visuals.from}`,
                  }}
                />

                <div className="flex items-center gap-3 min-w-0 pl-1.5">
                  {nextThumbSrc && (
                    <div
                      className="h-11 w-11 sm:h-12 sm:w-12 rounded-xl overflow-hidden border shrink-0 flex items-center justify-center p-0.5"
                      style={{
                        background: '#F4EFE8',
                        borderColor: 'var(--hairline-strong)',
                      }}
                    >
                      <img
                        src={nextThumbSrc}
                        alt=""
                        aria-hidden="true"
                        className="w-full h-full object-contain select-none"
                        draggable={false}
                      />
                    </div>
                  )}
                  <div className="min-w-0">
                    <span
                      className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-extrabold uppercase tracking-widest"
                      style={{ color: visuals.from }}
                    >
                      <ArrowRight size={12} strokeWidth={2.75} />
                      Als Nächstes
                    </span>
                    <span className="font-display text-xl sm:text-2xl lg:text-3xl font-bold tracking-wide text-[var(--text-primary)] truncate block leading-tight">
                      {currentSeg.nextLabel ?? currentSeg.nextExercise.nameDe}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono-num text-xs sm:text-sm font-bold border"
                    style={{
                      background: 'var(--surface-subtle-hover)',
                      borderColor: 'var(--hairline-strong)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Eye size={13} style={{ color: visuals.from }} />
                    <span>
                      {String(currentSeg.index + 1).padStart(2, '0')}/{timeline.segments.length}
                    </span>
                  </span>
                </div>
              </button>
            ) : (
              <div
                className="player-next-card bf-next-glow rounded-2xl px-4 py-3 flex items-center justify-between gap-3 relative overflow-hidden"
                style={
                  {
                    '--glow-from': visuals.from,
                    '--glow-to': visuals.to,
                    '--glow-soft': visuals.soft,
                  } as React.CSSProperties
                }
              >
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-1.5 rounded-r-full"
                  style={{
                    background: `linear-gradient(180deg, ${visuals.from}, ${visuals.to})`,
                  }}
                />
                <div className="min-w-0 pl-1.5">
                  <span
                    className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-extrabold uppercase tracking-widest"
                    style={{ color: visuals.from }}
                  >
                    <ArrowRight size={12} strokeWidth={2.75} />
                    Als Nächstes
                  </span>
                  <span className="font-display text-xl sm:text-2xl lg:text-3xl font-bold tracking-wide text-[var(--text-primary)] truncate block leading-tight">
                    {currentSeg?.nextLabel ?? 'Geschafft'}
                  </span>
                </div>
                <span
                  className="font-mono-num text-xs sm:text-sm font-bold px-2.5 py-1 rounded-full border shrink-0"
                  style={{
                    background: 'var(--surface-subtle-hover)',
                    borderColor: 'var(--hairline-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {currentSeg
                    ? `${String(currentSeg.index + 1).padStart(2, '0')}/${timeline.segments.length}`
                    : ''}
                </span>
              </div>
            )}

            {/* Phone Landscape Controls (in Right Column so Left Ring stays spacious!) */}
            <div className="player-landscape-controls justify-start pt-0.5">
              {renderTransportControls(true)}
            </div>
          </section>
        </div>

        {/* Bottom Ergonomic Controls for Portrait Phone */}
        <footer className="player-portrait-controls justify-center pt-1">
          {renderTransportControls(false)}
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
                    <span className="text-sm text-[var(--text-secondary)]">
                      Doppel-Kettlebell (2×)
                    </span>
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
                        color: current.isDoubleKb
                          ? 'var(--phase-work-from)'
                          : 'var(--text-primary)',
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
                          current.kg === null
                            ? 'var(--phase-stretch-soft)'
                            : 'var(--surface-subtle)',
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
                            background: selected
                              ? 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))'
                              : 'var(--surface-subtle)',
                            borderColor: selected ? 'transparent' : 'var(--hairline)',
                            color: selected ? '#FFFFFF' : 'var(--text-primary)',
                          }}
                        >
                          {current.isDoubleKb ? `2×${kg}` : `${kg}`}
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

      {/* Quick In-Player Exercise Peek Sheet (Auto-pauses running timer, resumes on close) */}
      {peekExercise && (() => {
        const isStretchPeek =
          peekExercise.category === 'stretching' || peekExercise.category === 'yoga';
        const peekAccentFrom = isStretchPeek
          ? 'var(--phase-stretch-from)'
          : 'var(--phase-work-from)';
        const peekAccentTo = isStretchPeek
          ? 'var(--phase-stretch-to)'
          : 'var(--phase-work-to)';
        const peekAccentSoft = isStretchPeek
          ? 'var(--phase-stretch-soft)'
          : 'var(--phase-work-soft)';
        let safeVideoUrl: string | null = null;
        if (peekExercise.mediaUrl) {
          try {
            const parsed = new URL(peekExercise.mediaUrl);
            if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
              safeVideoUrl = parsed.toString();
            }
          } catch {
            safeVideoUrl = null;
          }
        }

        return (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
            onClick={closeExercisePeek}
            role="dialog"
            aria-modal="true"
            aria-label={`Technik-Kurzansicht: ${peekExercise.nameDe}`}
          >
            <div
              className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bf-hero rounded-[1.75rem] p-5 sm:p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                      style={{ background: peekAccentSoft, color: peekAccentFrom }}
                    >
                      {CATEGORY_LABELS_DE[peekExercise.category]}
                    </span>
                    <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--hairline)]">
                      {DIFFICULTY_LABELS_DE[peekExercise.difficulty]}
                    </span>
                    {peekExercise.isUnilateral && (
                      <span
                        className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
                        style={{
                          background: 'var(--phase-switch-soft)',
                          color: 'var(--phase-switch-from)',
                        }}
                      >
                        L/R Einseitig
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-wide leading-tight">
                    {peekExercise.nameDe}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={closeExercisePeek}
                  className="h-10 w-10 rounded-xl bf-card bf-tactile flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="Schließen"
                >
                  <X size={18} />
                </button>
              </div>

              {peekPausedTimer && (
                <div
                  className="rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center gap-2 border"
                  style={{
                    background: 'var(--phase-rest-soft)',
                    borderColor: 'var(--phase-rest-from)',
                    color: 'var(--phase-rest-from)',
                  }}
                >
                  <Pause size={13} fill="currentColor" />
                  <span>Timer pausiert — läuft beim Schließen direkt weiter.</span>
                </div>
              )}

              {hasStopMotion(peekExercise.id) && (
                <ExerciseMotionStage
                  exerciseId={peekExercise.id}
                  accentTone={isStretchPeek ? 'stretch' : 'work'}
                />
              )}

              <div
                className="rounded-2xl px-4 py-3 border text-sm font-medium leading-snug"
                style={{
                  background: peekAccentSoft,
                  borderColor: peekAccentFrom,
                  color: 'var(--text-primary)',
                }}
              >
                {peekExercise.shortCue}
              </div>

              {peekExercise.instructions.steps.length > 0 && (
                <div className="space-y-2">
                  <p className="micro-label">Ausführung</p>
                  <ol className="space-y-2">
                    {peekExercise.instructions.steps.map((step, idx) => (
                      <li
                        key={`${peekExercise.id}-step-${idx}`}
                        className="flex items-start gap-2.5 text-sm text-[var(--text-primary)] leading-relaxed"
                      >
                        <span
                          className="font-mono-num text-[11px] font-bold h-5 w-5 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                          style={{ background: peekAccentSoft, color: peekAccentFrom }}
                        >
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {peekExercise.instructions.breathing && (
                <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--hairline)] px-4 py-3 flex items-start gap-2.5">
                  <Wind
                    size={16}
                    className="shrink-0 mt-0.5"
                    style={{ color: 'var(--phase-stretch-from)' }}
                  />
                  <div className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                    <span className="font-semibold text-[var(--text-primary)]">Atmung: </span>
                    {peekExercise.instructions.breathing}
                  </div>
                </div>
              )}

              {peekExercise.instructions.commonMistakes.length > 0 && (
                <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--hairline)] px-4 py-3 space-y-1.5">
                  <p className="micro-label flex items-center gap-1.5">
                    <AlertTriangle size={12} style={{ color: 'var(--phase-switch-from)' }} />
                    Darauf achten
                  </p>
                  <ul className="space-y-1 text-xs sm:text-sm text-[var(--text-secondary)]">
                    {peekExercise.instructions.commonMistakes.map((mistake, idx) => (
                      <li key={`${peekExercise.id}-mistake-${idx}`}>• {mistake}</li>
                    ))}
                  </ul>
                </div>
              )}

              {safeVideoUrl && (
                <a
                  href={safeVideoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-11 rounded-xl bf-card bf-tactile px-4 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 text-[var(--text-primary)]"
                >
                  <ExternalLink size={15} />
                  Technik-Video öffnen
                </a>
              )}

              <button
                type="button"
                onClick={closeExercisePeek}
                className="w-full h-12 rounded-2xl text-white font-semibold text-sm bf-tactile flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  background: `linear-gradient(135deg, ${peekAccentFrom}, ${peekAccentTo})`,
                }}
              >
                {peekPausedTimer ? (
                  <>
                    <Play size={16} fill="currentColor" />
                    Weiter trainieren
                  </>
                ) : (
                  'Schließen'
                )}
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
