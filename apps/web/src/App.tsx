import type { AudioMode, ProfileDto, TimelineBlockInput } from '@bellflow/core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { LoginScreen } from './features/auth/LoginScreen';
import { SettingsSheet } from './features/auth/SettingsSheet';
import { WorkoutPlayer, type ActiveAudience } from './features/player/WorkoutPlayer';
import { WohnzimmerHub } from './features/workouts/WohnzimmerHub';
import { api, ApiError, type BootstrapPayload } from './shared/api';
import { applyThemeToDocument, resolveTheme, type ResolvedTheme } from './shared/theme';

const AUDIENCE_STORAGE_KEY = 'bellflow_device_audience';
const THEME_STORAGE_KEY = 'bellflow_device_theme';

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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<{
    title: string;
    blocks: TimelineBlockInput[];
  } | null>(null);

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
  };

  const handleStartCooldownStretch = () => {
    if (!data) return;
    const stretchExercises = data.exercises.filter(
      (e) => e.category === 'stretching' || e.category === 'yoga',
    );
    const chosen = stretchExercises.slice(0, 3);
    if (chosen.length === 0) return;
    setActiveSession({
      title: '5 Min Spontan-Stretch',
      blocks: [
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
      ],
    });
  };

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

  return (
    <>
      <WohnzimmerHub
        profiles={data.profiles}
        workouts={data.workouts}
        audience={audience}
        onAudienceChange={handleAudienceChange}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onOpenSettings={() => setSettingsOpen(true)}
        onStartWorkout={(title, blocks) => setActiveSession({ title, blocks })}
      />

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
            setData(null);
            setAuthState('unauthenticated');
          }}
        />
      )}
    </>
  );
}
