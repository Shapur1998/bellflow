import type {
  AudioMode,
  CreateExerciseInput,
  ExerciseDto,
  ProfileDto,
  TimelineBlockInput,
} from '@bellflow/core';
import { BookOpen, Home, ListChecks, Moon, Settings, Sun } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { LoginScreen } from './features/auth/LoginScreen';
import { SettingsSheet } from './features/auth/SettingsSheet';
import { CatalogView } from './features/catalog/CatalogView';
import { ExerciseDetailSheet } from './features/catalog/ExerciseDetailSheet';
import { ExerciseEditorModal } from './features/catalog/ExerciseEditorModal';
import { WorkoutPlayer, type ActiveAudience } from './features/player/WorkoutPlayer';
import { WohnzimmerHub } from './features/workouts/WohnzimmerHub';
import { WorkoutsView } from './features/workouts/WorkoutsView';
import { BrandMark } from './shared/BrandMark';
import { api, ApiError, type BootstrapPayload } from './shared/api';
import { applyThemeToDocument, resolveTheme, type ResolvedTheme } from './shared/theme';

const AUDIENCE_STORAGE_KEY = 'bellflow_device_audience';
const THEME_STORAGE_KEY = 'bellflow_device_theme';

type AppTab = 'start' | 'catalog' | 'workouts';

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

function loadStoredTheme(): ResolvedTheme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return resolveTheme('system');
}

export function App() {
  const [authState, setAuthState] = useState<'loading' | 'unauthenticated' | 'authenticated'>(
    'loading',
  );
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [audience, setAudience] = useState<ActiveAudience>(loadStoredAudience);
  const [theme, setTheme] = useState<ResolvedTheme>(loadStoredTheme);
  const [activeTab, setActiveTab] = useState<AppTab>('start');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inspectedExerciseId, setInspectedExerciseId] = useState<string | null>(null);
  const [editorState, setEditorState] = useState<{ open: boolean; initial: ExerciseDto | null }>({
    open: false,
    initial: null,
  });
  const [activeSession, setActiveSession] = useState<{
    sessionId: number;
    title: string;
    blocks: TimelineBlockInput[];
  } | null>(null);

  const launchSession = useCallback((title: string, blocks: TimelineBlockInput[]) => {
    setActiveSession((prev) => ({
      sessionId: (prev?.sessionId ?? 0) + 1,
      title,
      blocks,
    }));
  }, []);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const loadBootstrap = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      if (!status.authenticated) {
        setAuthState('unauthenticated');
        setData(null);
        return;
      }
      const payload = await api.getBootstrap();
      setData(payload);
      setAuthState('authenticated');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthState('unauthenticated');
        setData(null);
      } else {
        setAuthState('unauthenticated');
      }
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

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
    setData((prev) =>
      prev
        ? {
            ...prev,
            profiles: prev.profiles.map((p) =>
              p.id === activeProfile.id ? { ...p, audioMode: nextMode } : p,
            ),
          }
        : prev,
    );
    void api.updateProfile(activeProfile.id, { audioMode: nextMode }).catch(() => {});
  };

  const handleUpdateWeight = async (
    profileId: string,
    exerciseId: string,
    defaultWeightKg: number | null,
    isDoubleKb: boolean,
  ) => {
    try {
      const updated = await api.updateWeight(profileId, exerciseId, defaultWeightKg, isDoubleKb);
      setData((prev) => {
        if (!prev) return prev;
        const exists = prev.weights.some(
          (w) => w.profileId === profileId && w.exerciseId === exerciseId,
        );
        const nextWeights = exists
          ? prev.weights.map((w) =>
              w.profileId === profileId && w.exerciseId === exerciseId ? updated : w,
            )
          : [...prev.weights, updated];
        return { ...prev, weights: nextWeights };
      });
    } catch {
      // Keep current UI state safely if briefly offline
    }
  };

  const syncExerciseIntoState = (saved: ExerciseDto) => {
    setData((prev) => {
      if (!prev) return prev;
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
      // Reload bootstrap or merge newly initialized default weights cleanly
      syncExerciseIntoState(created);
      const refreshed = await api.getBootstrap().catch(() => null);
      if (refreshed) {
        setData(refreshed);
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
    setData((prev) =>
      prev
        ? {
            ...prev,
            exercises: prev.exercises.filter((e) => e.id !== exerciseId),
            weights: prev.weights.filter((w) => w.exerciseId !== exerciseId),
          }
        : prev,
    );
    setInspectedExerciseId(null);
  };

  const handleStartCooldownStretch = () => {
    if (!data) return;
    const stretchExercises = data.exercises.filter(
      (e) => e.category === 'stretching' || e.category === 'yoga',
    );
    const chosen = stretchExercises.slice(0, 3);
    if (chosen.length === 0) return;
    launchSession('5 Min Spontan-Stretch', [
      {
        id: 'spontaneous-stretch',
        title: 'Cooldown Dehnen',
        blockType: 'hold',
        rounds: 1,
        workSec: 45,
        restSec: 10,
        roundRestSec: 0,
        switchSec: 6,
        unilateralMode: 'sequential_sides',
        exercises: chosen.map((e) => ({
          id: e.id,
          nameDe: e.nameDe,
          shortCue: e.shortCue,
          category: e.category,
          isUnilateral: e.isUnilateral,
          primaryMuscles: e.primaryMuscles,
        })),
      },
    ]);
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
        title={activeSession.title}
        blocks={activeSession.blocks}
        audience={audience}
        profiles={data.profiles}
        weights={data.weights}
        audioMode={activeAudioMode}
        onAudioModeChange={handleAudioModeChange}
        onUpdateWeight={handleUpdateWeight}
        onStartCooldownStretch={handleStartCooldownStretch}
        onExit={() => setActiveSession(null)}
        allExercises={data.exercises}
      />
    );
  }

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
    { id: 'start', label: 'Start', icon: Home },
    { id: 'catalog', label: 'Katalog', icon: BookOpen },
    { id: 'workouts', label: 'Workouts', icon: ListChecks },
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
              exerciseCount={data.exercises.length}
              audience={audience}
              onAudienceChange={handleAudienceChange}
              onStartWorkout={(title, blocks) => launchSession(title, blocks)}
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
              onStartWorkout={(title, blocks) => launchSession(title, blocks)}
              onInspectExercise={(ex) => setInspectedExerciseId(ex.id)}
            />
          )}
        </main>
      </div>

      {/* Single-Hand Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bf-nav-bar safe-bottom-nav pt-1.5"
      >
        <div className="max-w-md mx-auto grid grid-cols-3 gap-1.5">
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

      {/* Exercise Detail Sheet (Anatomical SVG Muscle Map, Personal Weights & Guide) */}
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
          onQuickPractice={(title, blocks) => launchSession(title, blocks)}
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

      {/* Household Settings Sheet */}
      {settingsOpen && (
        <SettingsSheet
          profiles={data.profiles}
          onClose={() => setSettingsOpen(false)}
          onProfileUpdated={(updated) => {
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    profiles: prev.profiles.map((p) => (p.id === updated.id ? updated : p)),
                  }
                : prev,
            );
            if (audience.mode === 'solo' && audience.profileId === updated.id) {
              setTheme(resolveTheme(updated.themePreference));
            }
          }}
          onLoggedOut={() => {
            setSettingsOpen(false);
            setActiveSession(null);
            setInspectedExerciseId(null);
            setEditorState({ open: false, initial: null });
            setActiveTab('start');
            setData(null);
            setAuthState('unauthenticated');
          }}
        />
      )}
    </div>
  );
}
