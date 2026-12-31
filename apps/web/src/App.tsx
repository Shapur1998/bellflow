import type {
  AudioMode,
  CreateExerciseInput,
  CreateWorkoutInput,
  CreateWorkoutLogInput,
  ExerciseDto,
  MatchedCooldownResult,
  PartnerStyle,
  ProfileDto,
  TimelineBlockInput,
  UpdateWorkoutLogInput,
  WorkoutDto,
  WorkoutLogDto,
} from '@bellflow/core';
import {
  Activity,
  BookOpen,
  CloudOff,
  Home,
  ListChecks,
  Moon,
  RefreshCw,
  Settings,
  Sun,
} from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LoginScreen } from './features/auth/LoginScreen';
import { SettingsSheet } from './features/auth/SettingsSheet';
import { CatalogView } from './features/catalog/CatalogView';
import { ExerciseDetailSheet } from './features/catalog/ExerciseDetailSheet';
import { ExerciseEditorModal } from './features/catalog/ExerciseEditorModal';
import { HistoryView } from './features/history/HistoryView';
import { WorkoutPlayer, type ActiveAudience } from './features/player/WorkoutPlayer';
import { WohnzimmerHub } from './features/workouts/WohnzimmerHub';
import { WorkoutsView } from './features/workouts/WorkoutsView';
import { BrandMark } from './shared/BrandMark';
import { api, ApiError, type BootstrapPayload } from './shared/api';
import {
  clearOfflineStore,
  discardLogFromOutbox,
  enqueueOutboxMutation,
  flushOutbox,
  getOutboxCount,
  isNetworkError,
  loadBootstrapSnapshot,
  saveBootstrapSnapshot,
} from './shared/offlineStore';

const WorkoutBuilderModal = lazy(() =>
  import('./features/workouts/WorkoutBuilderModal').then((m) => ({
    default: m.WorkoutBuilderModal,
  })),
);
import { applyThemeToDocument, resolveTheme, type ResolvedTheme } from './shared/theme';

const AUDIENCE_STORAGE_KEY = 'bellflow_device_audience';
const PARTNER_STYLE_STORAGE_KEY = 'bellflow_device_partner_style';
const THEME_STORAGE_KEY = 'bellflow_device_theme';
const INCLUDE_WARMUP_STORAGE_KEY = 'bellflow_device_include_warmup';

type AppTab = 'start' | 'catalog' | 'workouts' | 'history';

function loadStoredIncludeWarmup(): boolean {
  try {
    return localStorage.getItem(INCLUDE_WARMUP_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function loadStoredAudience(): ActiveAudience {
  try {
    const raw = localStorage.getItem(AUDIENCE_STORAGE_KEY);
    if (!raw) return { mode: 'partner' };
    const parsed = JSON.parse(raw) as ActiveAudience;
    if (parsed.mode === 'partner') return parsed;
    if (parsed.mode === 'solo' && typeof parsed.profileId === 'string') return parsed;
  } catch {
    // ignore
  }
  return { mode: 'partner' };
}

function loadStoredPartnerStyle(): PartnerStyle {
  try {
    const saved = localStorage.getItem(PARTNER_STYLE_STORAGE_KEY);
    if (saved === 'simultaneous' || saved === 'ygig') return saved;
  } catch {
    // ignore
  }
  return 'simultaneous';
}

function loadStoredTheme(): ResolvedTheme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return resolveTheme('system');
}

function sortWorkoutsFavoritesFirst(list: WorkoutDto[]): WorkoutDto[] {
  return [...list].sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite));
}

function buildLocalLogDto(input: CreateWorkoutLogInput, profiles: ProfileDto[]): WorkoutLogDto {
  const profileMap = new Map(profiles.map((p) => [p.id, p.displayName]));
  return {
    id: input.id ?? `local-${Date.now()}`,
    workoutId: input.workoutId ?? null,
    title: input.title,
    mode: input.mode,
    startedAt: input.startedAt,
    finishedAt: input.finishedAt,
    durationSec: input.durationSec,
    summary: input.summary ?? {
      exerciseIds: [],
      primaryMuscles: [],
      blockCount: 1,
      totalRounds: 1,
    },
    notes: input.notes ?? '',
    participants: input.participants.map((p) => ({
      profileId: p.profileId,
      displayName: profileMap.get(p.profileId) ?? 'Profil',
      weights: p.weights ?? {},
      perceivedEffort: p.perceivedEffort ?? null,
    })),
  };
}

export function App() {
  const [authState, setAuthState] = useState<'loading' | 'unauthenticated' | 'authenticated'>(
    'loading',
  );
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [audience, setAudience] = useState<ActiveAudience>(loadStoredAudience);
  const [partnerStyle, setPartnerStyle] = useState<PartnerStyle>(loadStoredPartnerStyle);
  const [includeWarmup, setIncludeWarmup] = useState<boolean>(loadStoredIncludeWarmup);
  const [theme, setTheme] = useState<ResolvedTheme>(loadStoredTheme);
  const [activeTab, setActiveTab] = useState<AppTab>('start');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inspectedExerciseId, setInspectedExerciseId] = useState<string | null>(null);
  const [editorState, setEditorState] = useState<{ open: boolean; initial: ExerciseDto | null }>({
    open: false,
    initial: null,
  });
  const [workoutBuilderState, setWorkoutBuilderState] = useState<{
    open: boolean;
    initial: WorkoutDto | null;
  }>({
    open: false,
    initial: null,
  });
  const [activeSession, setActiveSession] = useState<{
    sessionId: number;
    workoutId?: string | null;
    title: string;
    blocks: TimelineBlockInput[];
  } | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [pendingOutboxCount, setPendingOutboxCount] = useState<number>(0);
  const [isSyncingOutbox, setIsSyncingOutbox] = useState<boolean>(false);

  const authStateRef = useRef(authState);
  authStateRef.current = authState;

  const updateDataAndPersist = useCallback(
    (updater: (prev: BootstrapPayload) => BootstrapPayload) => {
      setData((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        void saveBootstrapSnapshot(next);
        return next;
      });
    },
    [],
  );

  const launchSession = useCallback(
    (title: string, blocks: TimelineBlockInput[], workoutId?: string | null) => {
      setActiveSession((prev) => ({
        sessionId: (prev?.sessionId ?? 0) + 1,
        workoutId: workoutId ?? null,
        title,
        blocks,
      }));
    },
    [],
  );

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const syncOutbox = useCallback(async (refreshAfterFlush = true) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOffline(true);
      setPendingOutboxCount(await getOutboxCount());
      return;
    }

    setIsSyncingOutbox(true);
    try {
      const result = await flushOutbox();
      setPendingOutboxCount(result.remaining);
      if (result.authFailed) {
        setAuthState('unauthenticated');
        setData(null);
        setPendingOutboxCount(0);
        void clearOfflineStore();
        return;
      }
      setIsOffline(false);
      if (refreshAfterFlush && result.flushed > 0) {
        const refreshed = await api.getBootstrap().catch(() => null);
        if (refreshed) {
          setData(refreshed);
          void saveBootstrapSnapshot(refreshed);
        }
      }
    } finally {
      setIsSyncingOutbox(false);
    }
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      if (!status.authenticated) {
        setAuthState('unauthenticated');
        setData(null);
        setPendingOutboxCount(0);
        void clearOfflineStore();
        return;
      }

      // Replay any queued offline mutations before pulling fresh server state
      const queuedBefore = await getOutboxCount();
      if (queuedBefore > 0) {
        const flushResult = await flushOutbox();
        setPendingOutboxCount(flushResult.remaining);
        if (flushResult.authFailed) {
          setAuthState('unauthenticated');
          setData(null);
          setPendingOutboxCount(0);
          void clearOfflineStore();
          return;
        }
      }

      const payload = await api.getBootstrap();
      setData(payload);
      setAuthState('authenticated');
      setIsOffline(false);
      void saveBootstrapSnapshot(payload);
      setPendingOutboxCount(await getOutboxCount());
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthState('unauthenticated');
        setData(null);
        setPendingOutboxCount(0);
        void clearOfflineStore();
        return;
      }
      if (isNetworkError(err)) {
        const cached = await loadBootstrapSnapshot();
        if (cached) {
          setData(cached.payload);
          setAuthState('authenticated');
          setIsOffline(true);
          setPendingOutboxCount(await getOutboxCount());
          return;
        }
      }
      setAuthState('unauthenticated');
      setData(null);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  // Listen for online/offline transitions & auto-flush outbox on reconnect
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      if (authStateRef.current === 'authenticated') {
        void syncOutbox(true);
      }
    };
    const handleOffline = () => {
      setIsOffline(true);
    };
    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        navigator.onLine &&
        authStateRef.current === 'authenticated'
      ) {
        void getOutboxCount().then((count) => {
          setPendingOutboxCount(count);
          if (count > 0) {
            void syncOutbox(true);
          }
        });
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [syncOutbox]);

  const handleAudienceChange = (next: ActiveAudience) => {
    setAudience(next);
    try {
      localStorage.setItem(AUDIENCE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    if (next.mode === 'solo' && data) {
      const prof = data.profiles.find((p) => p.id === next.profileId);
      if (prof) {
        setTheme(resolveTheme(prof.themePreference));
      }
    }
  };

  const handlePartnerStyleChange = (next: PartnerStyle) => {
    setPartnerStyle(next);
    try {
      localStorage.setItem(PARTNER_STYLE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const handleIncludeWarmupChange = (next: boolean) => {
    setIncludeWarmup(next);
    try {
      localStorage.setItem(INCLUDE_WARMUP_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const activeProfile: ProfileDto | null = useMemo(() => {
    if (!data || data.profiles.length === 0) return null;
    if (audience.mode === 'solo') {
      return data.profiles.find((p) => p.id === audience.profileId) ?? data.profiles[0]!;
    }
    return data.profiles[0]!;
  }, [data, audience]);

  const activeAudioMode: AudioMode = activeProfile?.audioMode ?? 'tones';

  const handleAudioModeChange = (nextMode: AudioMode) => {
    if (!activeProfile) return;
    updateDataAndPersist((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === activeProfile.id ? { ...p, audioMode: nextMode } : p,
      ),
    }));
    void api.updateProfile(activeProfile.id, { audioMode: nextMode }).catch(() => {});
  };

  const handleUpdateWeight = async (
    profileId: string,
    exerciseId: string,
    defaultWeightKg: number | null,
    isDoubleKb: boolean,
  ) => {
    const optimistic = {
      profileId,
      exerciseId,
      defaultWeightKg,
      isDoubleKb: defaultWeightKg === null ? false : isDoubleKb,
    };

    updateDataAndPersist((prev) => {
      const exists = prev.weights.some(
        (w) => w.profileId === profileId && w.exerciseId === exerciseId,
      );
      const nextWeights = exists
        ? prev.weights.map((w) =>
            w.profileId === profileId && w.exerciseId === exerciseId ? optimistic : w,
          )
        : [...prev.weights, optimistic];
      return { ...prev, weights: nextWeights };
    });

    try {
      const updated = await api.updateWeight(profileId, exerciseId, defaultWeightKg, isDoubleKb);
      updateDataAndPersist((prev) => ({
        ...prev,
        weights: prev.weights.map((w) =>
          w.profileId === profileId && w.exerciseId === exerciseId ? updated : w,
        ),
      }));
      setIsOffline(false);
    } catch (err) {
      if (isNetworkError(err)) {
        setIsOffline(true);
        const count = await enqueueOutboxMutation({
          type: 'put_weight',
          profileId,
          exerciseId,
          defaultWeightKg,
          isDoubleKb: optimistic.isDoubleKb,
        });
        setPendingOutboxCount(count);
      }
    }
  };

  const syncExerciseIntoState = (saved: ExerciseDto) => {
    updateDataAndPersist((prev) => {
      const exists = prev.exercises.some((e) => e.id === saved.id);
      const nextExercises = exists
        ? prev.exercises.map((e) => (e.id === saved.id ? saved : e))
        : [...prev.exercises, saved];
      const nextWorkouts = prev.workouts.map((wk) => ({
        ...wk,
        blocks: wk.blocks.map((blk) => ({
          ...blk,
          exercises: blk.exercises.map((e) => (e.id === saved.id ? saved : e)),
        })),
      }));
      return { ...prev, exercises: nextExercises, workouts: nextWorkouts };
    });
  };

  const handleSaveExercise = async (input: CreateExerciseInput, existingId?: string) => {
    if (existingId) {
      const updated = await api.updateExercise(existingId, input);
      syncExerciseIntoState(updated);
      setInspectedExerciseId(updated.id);
    } else {
      const created = await api.createExercise(input);
      syncExerciseIntoState(created);
      const refreshed = await api.getBootstrap().catch(() => null);
      if (refreshed) {
        setData(refreshed);
        void saveBootstrapSnapshot(refreshed);
      }
      setInspectedExerciseId(created.id);
    }
  };

  const handleUpdateMediaUrl = async (exerciseId: string, mediaUrl: string | null) => {
    const updated = await api.updateExercise(exerciseId, { mediaUrl });
    syncExerciseIntoState(updated);
  };

  const handleDeleteCustomExercise = async (exerciseId: string) => {
    await api.deleteExercise(exerciseId);
    updateDataAndPersist((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((e) => e.id !== exerciseId),
      weights: prev.weights.filter((w) => w.exerciseId !== exerciseId),
    }));
    setInspectedExerciseId(null);
  };

  const handleSaveWorkout = async (input: CreateWorkoutInput, existingId?: string) => {
    if (existingId) {
      const updated = await api.updateWorkout(existingId, input);
      updateDataAndPersist((prev) => ({
        ...prev,
        workouts: sortWorkoutsFavoritesFirst(
          prev.workouts.map((w) => (w.id === updated.id ? updated : w)),
        ),
      }));
    } else {
      const created = await api.createWorkout(input);
      updateDataAndPersist((prev) => ({
        ...prev,
        workouts: sortWorkoutsFavoritesFirst([...prev.workouts, created]),
      }));
    }
  };

  const handleDuplicateWorkout = async (workout: WorkoutDto) => {
    const copy = await api.duplicateWorkout(workout.id);
    updateDataAndPersist((prev) => ({
      ...prev,
      workouts: sortWorkoutsFavoritesFirst([...prev.workouts, copy]),
    }));
    setWorkoutBuilderState({ open: true, initial: copy });
  };

  const handleDeleteWorkout = async (workoutId: string) => {
    await api.deleteWorkout(workoutId);
    updateDataAndPersist((prev) => ({
      ...prev,
      workouts: prev.workouts.filter((w) => w.id !== workoutId),
    }));
  };

  const handleToggleFavorite = async (workout: WorkoutDto) => {
    const nextFav = !workout.isFavorite;
    updateDataAndPersist((prev) => ({
      ...prev,
      workouts: sortWorkoutsFavoritesFirst(
        prev.workouts.map((w) => (w.id === workout.id ? { ...w, isFavorite: nextFav } : w)),
      ),
    }));

    try {
      const updated = await api.updateWorkout(workout.id, { isFavorite: nextFav });
      updateDataAndPersist((prev) => ({
        ...prev,
        workouts: sortWorkoutsFavoritesFirst(
          prev.workouts.map((w) => (w.id === updated.id ? updated : w)),
        ),
      }));
      setIsOffline(false);
    } catch (err) {
      if (isNetworkError(err)) {
        setIsOffline(true);
        const count = await enqueueOutboxMutation({
          type: 'toggle_favorite',
          workoutId: workout.id,
          isFavorite: nextFav,
        });
        setPendingOutboxCount(count);
      }
    }
  };

  const handleSaveLog = async (
    input: CreateWorkoutLogInput,
  ): Promise<{ savedOnline: boolean }> => {
    try {
      const created = await api.createLog(input);
      updateDataAndPersist((prev) => ({
        ...prev,
        recentLogs: [created, ...prev.recentLogs.filter((l) => l.id !== created.id)].slice(0, 120),
      }));
      setIsOffline(false);
      return { savedOnline: true };
    } catch (err) {
      if (isNetworkError(err)) {
        setIsOffline(true);
        const localDto = buildLocalLogDto(input, data?.profiles ?? []);
        updateDataAndPersist((prev) => ({
          ...prev,
          recentLogs: [localDto, ...prev.recentLogs.filter((l) => l.id !== localDto.id)].slice(
            0,
            120,
          ),
        }));
        const count = await enqueueOutboxMutation({ type: 'create_log', input });
        setPendingOutboxCount(count);
        return { savedOnline: false };
      }
      throw err;
    }
  };

  const handleUpdateLog = async (logId: string, patch: UpdateWorkoutLogInput) => {
    updateDataAndPersist((prev) => ({
      ...prev,
      recentLogs: prev.recentLogs.map((log) => {
        if (log.id !== logId) return log;
        const nextParticipants = patch.participants
          ? log.participants.map((existing) => {
              const incoming = patch.participants?.find((p) => p.profileId === existing.profileId);
              if (!incoming) return existing;
              return {
                ...existing,
                weights:
                  incoming.weights && Object.keys(incoming.weights).length > 0
                    ? incoming.weights
                    : existing.weights,
                perceivedEffort:
                  incoming.perceivedEffort !== undefined
                    ? incoming.perceivedEffort
                    : existing.perceivedEffort,
              };
            })
          : log.participants;
        return {
          ...log,
          notes: patch.notes !== undefined ? patch.notes : log.notes,
          participants: nextParticipants,
        };
      }),
    }));

    try {
      const updated = await api.updateLog(logId, patch);
      updateDataAndPersist((prev) => ({
        ...prev,
        recentLogs: prev.recentLogs.map((l) => (l.id === updated.id ? updated : l)),
      }));
      setIsOffline(false);
    } catch (err) {
      if (isNetworkError(err)) {
        setIsOffline(true);
        const count = await enqueueOutboxMutation({ type: 'update_log', logId, patch });
        setPendingOutboxCount(count);
      }
    }
  };

  const handleDeleteLog = async (logId: string) => {
    updateDataAndPersist((prev) => ({
      ...prev,
      recentLogs: prev.recentLogs.filter((l) => l.id !== logId),
    }));

    const { hadPendingCreate, remaining } = await discardLogFromOutbox(logId);
    setPendingOutboxCount(remaining);
    if (hadPendingCreate) {
      // Log only existed in the local offline outbox — no server delete needed
      return;
    }

    try {
      await api.deleteLog(logId);
      setIsOffline(false);
    } catch (err) {
      if (isNetworkError(err)) {
        setIsOffline(true);
        const count = await enqueueOutboxMutation({ type: 'delete_log', logId });
        setPendingOutboxCount(count);
      }
    }
  };

  const handleStartMatchedCooldown = (cooldown: MatchedCooldownResult) => {
    launchSession(cooldown.title, cooldown.blocks, null);
  };

  const inspectedExercise = useMemo(() => {
    if (!data || !inspectedExerciseId) return null;
    return data.exercises.find((e) => e.id === inspectedExerciseId) ?? null;
  }, [data, inspectedExerciseId]);

  if (authState === 'loading') {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center">
        <div className="micro-label animate-pulse">BellFlow wird geladen…</div>
      </div>
    );
  }

  if (authState === 'unauthenticated' || !data) {
    return (
      <LoginScreen
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onSuccess={() => void loadBootstrap()}
      />
    );
  }

  if (activeSession) {
    return (
      <WorkoutPlayer
        key={activeSession.sessionId}
        workoutId={activeSession.workoutId}
        title={activeSession.title}
        blocks={activeSession.blocks}
        audience={audience}
        partnerStyle={partnerStyle}
        onPartnerStyleChange={handlePartnerStyleChange}
        includeWarmup={includeWarmup}
        onIncludeWarmupChange={handleIncludeWarmupChange}
        profiles={data.profiles}
        weights={data.weights}
        audioMode={activeAudioMode}
        onAudioModeChange={handleAudioModeChange}
        onUpdateWeight={handleUpdateWeight}
        onSaveLog={handleSaveLog}
        onUpdateLog={handleUpdateLog}
        onDeleteLog={handleDeleteLog}
        onStartMatchedCooldown={handleStartMatchedCooldown}
        onExit={() => setActiveSession(null)}
        allExercises={data.exercises}
      />
    );
  }

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
    { id: 'start', label: 'Start', icon: Home },
    { id: 'catalog', label: 'Katalog', icon: BookOpen },
    { id: 'workouts', label: 'Workouts', icon: ListChecks },
    { id: 'history', label: 'Verlauf', icon: Activity },
  ];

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

      <div className="relative z-10 max-w-6xl mx-auto space-y-6">
        {/* Shared Header with Desktop/Tablet Navigation */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('start')}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <BrandMark size={42} />
            <div>
              <h1 className="font-display text-3xl font-bold tracking-wide leading-none">
                BELLFLOW
              </h1>
              <p className="micro-label mt-0.5">Kugel &amp; Flow</p>
            </div>
          </button>

          {/* Tablet / Desktop Top Pill Navigation */}
          <nav
            aria-label="Hauptnavigation"
            className="hidden md:flex items-center gap-1 p-1 rounded-2xl bf-card"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className="h-10 px-4 rounded-xl text-sm font-semibold bf-tactile flex items-center gap-2 cursor-pointer"
                  style={{
                    background: active
                      ? 'linear-gradient(135deg, var(--phase-work-from), var(--phase-work-to))'
                      : 'transparent',
                    color: active ? '#FFFFFF' : 'var(--text-secondary)',
                  }}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {/* Subtle Offline / Pending Outbox Pill */}
            {(isOffline || pendingOutboxCount > 0 || isSyncingOutbox) && (
              <button
                type="button"
                onClick={() => void syncOutbox(true)}
                disabled={isOffline || isSyncingOutbox}
                title={
                  isOffline
                    ? 'Offline-Modus — Änderungen werden lokal gespeichert und bei Netz automatisch synchronisiert'
                    : 'Ausstehende Änderungen jetzt synchronisieren'
                }
                className="h-11 px-3 rounded-xl text-xs font-semibold border flex items-center gap-1.5 bf-tactile disabled:cursor-default cursor-pointer"
                style={{
                  background: isOffline ? 'var(--phase-switch-soft)' : 'var(--phase-rest-soft)',
                  borderColor: isOffline ? 'var(--phase-switch-from)' : 'var(--phase-rest-from)',
                  color: isOffline ? 'var(--phase-switch-from)' : 'var(--phase-rest-from)',
                }}
              >
                {isOffline ? (
                  <CloudOff size={15} />
                ) : (
                  <RefreshCw size={14} className={isSyncingOutbox ? 'animate-spin' : ''} />
                )}
                <span className="hidden sm:inline">
                  {isOffline
                    ? pendingOutboxCount > 0
                      ? `Offline · ${pendingOutboxCount}`
                      : 'Offline'
                    : isSyncingOutbox
                      ? 'Synct…'
                      : `Sync (${pendingOutboxCount})`}
                </span>
                {pendingOutboxCount > 0 && (
                  <span className="sm:hidden font-mono-num">{pendingOutboxCount}</span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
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
              onClick={() => setSettingsOpen(true)}
              aria-label="Einstellungen öffnen"
              className="h-11 w-11 rounded-xl bf-card bf-tactile flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Settings size={18} />
            </button>
          </div>
        </header>

        {/* Active Tab View */}
        <main>
          {activeTab === 'start' && (
            <WohnzimmerHub
              profiles={data.profiles}
              workouts={data.workouts}
              recentLogs={data.recentLogs ?? []}
              exerciseCount={data.exercises.length}
              audience={audience}
              partnerStyle={partnerStyle}
              includeWarmup={includeWarmup}
              onAudienceChange={handleAudienceChange}
              onPartnerStyleChange={handlePartnerStyleChange}
              onIncludeWarmupChange={handleIncludeWarmupChange}
              onStartWorkout={(title, blocks, workoutId) => launchSession(title, blocks, workoutId)}
              onDeleteLog={handleDeleteLog}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'catalog' && (
            <CatalogView
              exercises={data.exercises}
              profiles={data.profiles}
              weights={data.weights}
              audience={audience}
              onSelectExercise={(ex) => setInspectedExerciseId(ex.id)}
              onOpenCreateExercise={() => setEditorState({ open: true, initial: null })}
            />
          )}

          {activeTab === 'workouts' && (
            <WorkoutsView
              workouts={data.workouts}
              profiles={data.profiles}
              weights={data.weights}
              audience={audience}
              includeWarmup={includeWarmup}
              onIncludeWarmupChange={handleIncludeWarmupChange}
              onStartWorkout={(title, blocks, workoutId) => launchSession(title, blocks, workoutId)}
              onInspectExercise={(ex) => setInspectedExerciseId(ex.id)}
              onOpenCreateWorkout={() => setWorkoutBuilderState({ open: true, initial: null })}
              onEditWorkout={(wk) => setWorkoutBuilderState({ open: true, initial: wk })}
              onDuplicateWorkout={handleDuplicateWorkout}
              onDeleteWorkout={handleDeleteWorkout}
              onToggleFavorite={handleToggleFavorite}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              profiles={data.profiles}
              exercises={data.exercises}
              workouts={data.workouts}
              logs={data.recentLogs ?? []}
              audience={audience}
              onAudienceChange={handleAudienceChange}
              onStartWorkout={(title, blocks, workoutId) => launchSession(title, blocks, workoutId)}
              onUpdateLog={handleUpdateLog}
              onDeleteLog={handleDeleteLog}
            />
          )}
        </main>
      </div>

      {/* Single-Hand Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bf-nav-bar safe-bottom-nav pt-1.5"
      >
        <div className="max-w-md mx-auto grid grid-cols-4 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="h-12 rounded-xl bf-tactile flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                style={{
                  background: active ? 'var(--phase-work-soft)' : 'transparent',
                  color: active ? 'var(--phase-work-from)' : 'var(--text-secondary)',
                }}
              >
                <Icon size={19} />
                <span className="text-[11px] font-semibold tracking-wide">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Exercise Detail Sheet (Stop-Motion, Anatomical SVG Muscle Map, Personal Weights & Guide) */}
      {inspectedExercise && (
        <ExerciseDetailSheet
          key={inspectedExercise.id}
          exercise={inspectedExercise}
          profiles={data.profiles}
          weights={data.weights}
          initialProfileId={
            audience.mode === 'solo' ? audience.profileId : data.profiles[0]?.id
          }
          onUpdateWeight={handleUpdateWeight}
          onUpdateMediaUrl={handleUpdateMediaUrl}
          onEditCustom={(ex) => {
            setInspectedExerciseId(null);
            setEditorState({ open: true, initial: ex });
          }}
          onDeleteCustom={handleDeleteCustomExercise}
          onQuickPractice={(title, blocks) => launchSession(title, blocks, null)}
          onClose={() => setInspectedExerciseId(null)}
        />
      )}

      {/* Create / Edit Custom Exercise Modal */}
      {editorState.open && (
        <ExerciseEditorModal
          initial={editorState.initial}
          onSave={handleSaveExercise}
          onClose={() => setEditorState({ open: false, initial: null })}
        />
      )}

      {/* Create / Edit Multi-Block Workout Builder Modal (lazy-loaded) */}
      {workoutBuilderState.open && (
        <Suspense fallback={null}>
          <WorkoutBuilderModal
            initial={workoutBuilderState.initial}
            exercises={data.exercises}
            onSave={handleSaveWorkout}
            onClose={() => setWorkoutBuilderState({ open: false, initial: null })}
          />
        </Suspense>
      )}

      {/* Household Settings Sheet */}
      {settingsOpen && (
        <SettingsSheet
          profiles={data.profiles}
          onClose={() => setSettingsOpen(false)}
          onProfileUpdated={(updated) => {
            updateDataAndPersist((prev) => ({
              ...prev,
              profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)),
            }));
            if (audience.mode === 'solo' && audience.profileId === updated.id) {
              setTheme(resolveTheme(updated.themePreference));
            }
          }}
          onLoggedOut={() => {
            setSettingsOpen(false);
            setActiveSession(null);
            setInspectedExerciseId(null);
            setEditorState({ open: false, initial: null });
            setWorkoutBuilderState({ open: false, initial: null });
            setActiveTab('start');
            setData(null);
            setPendingOutboxCount(0);
            setAuthState('unauthenticated');
            void clearOfflineStore();
          }}
        />
      )}
    </div>
  );
}
