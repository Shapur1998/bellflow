import type {
  AudioMode,
  CreateExerciseInput,
  CreateWorkoutInput,
  CreateWorkoutLogInput,
  ExerciseDto,
  ExerciseWeightDto,
  ProfileDto,
  ThemePreference,
  UpdateExerciseInput,
  UpdateWorkoutInput,
  UpdateWorkoutLogInput,
  WorkoutDto,
  WorkoutLogDto,
} from '@bellflow/core';

export interface BootstrapPayload {
  profiles: ProfileDto[];
  exercises: ExerciseDto[];
  weights: ExerciseWeightDto[];
  workouts: WorkoutDto[];
  recentLogs: WorkoutLogDto[];
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.method && init.method !== 'GET' && init.method !== 'HEAD') {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'same-origin',
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg =
      typeof data.error === 'string' ? data.error : `Anfrage fehlgeschlagen (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

export const api = {
  getAuthStatus: () => requestJson<{ authenticated: boolean }>('/api/auth/status'),

  login: (username: string, password: string) =>
    requestJson<{ authenticated: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  logout: (allDevices = false) =>
    requestJson<{ authenticated: boolean }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ allDevices }),
    }),

  changePassword: (currentPassword: string, newPassword: string) =>
    requestJson<{ ok: boolean }>('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  getBootstrap: () => requestJson<BootstrapPayload>('/api/bootstrap'),

  updateProfile: (
    id: string,
    patch: {
      displayName?: string;
      themePreference?: ThemePreference;
      audioMode?: AudioMode;
    },
  ) =>
    requestJson<ProfileDto>(`/api/profiles/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  updateWeight: (
    profileId: string,
    exerciseId: string,
    defaultWeightKg: number | null,
    isDoubleKb: boolean,
  ) =>
    requestJson<ExerciseWeightDto>(
      `/api/profiles/${encodeURIComponent(profileId)}/weights/${encodeURIComponent(exerciseId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ defaultWeightKg, isDoubleKb }),
      },
    ),

  createExercise: (input: CreateExerciseInput) =>
    requestJson<ExerciseDto>('/api/exercises', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateExercise: (id: string, patch: UpdateExerciseInput) =>
    requestJson<ExerciseDto>(`/api/exercises/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteExercise: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/api/exercises/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({}),
    }),

  createWorkout: (input: CreateWorkoutInput) =>
    requestJson<WorkoutDto>('/api/workouts', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateWorkout: (id: string, patch: UpdateWorkoutInput) =>
    requestJson<WorkoutDto>(`/api/workouts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteWorkout: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/api/workouts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({}),
    }),

  duplicateWorkout: (id: string) =>
    requestJson<WorkoutDto>(`/api/workouts/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  getLogs: (limit?: number) =>
    requestJson<WorkoutLogDto[]>(
      limit !== undefined ? `/api/logs?limit=${encodeURIComponent(String(limit))}` : '/api/logs',
    ),

  createLog: (input: CreateWorkoutLogInput) =>
    requestJson<WorkoutLogDto>('/api/logs', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateLog: (id: string, patch: UpdateWorkoutLogInput) =>
    requestJson<WorkoutLogDto>(`/api/logs/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteLog: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/api/logs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({}),
    }),
};
