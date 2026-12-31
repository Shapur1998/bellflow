import type { CreateWorkoutLogInput, UpdateWorkoutLogInput } from '@bellflow/core';
import { ApiError, api, type BootstrapPayload } from './api';

const DB_NAME = 'bellflow_offline_v1';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_OUTBOX = 'outbox';
const BOOTSTRAP_KEY = 'bootstrap';

export interface BootstrapSnapshot {
  payload: BootstrapPayload;
  savedAt: number;
}

export type OutboxMutation =
  | {
      type: 'put_weight';
      profileId: string;
      exerciseId: string;
      defaultWeightKg: number | null;
      isDoubleKb: boolean;
    }
  | {
      type: 'create_log';
      input: CreateWorkoutLogInput;
    }
  | {
      type: 'update_log';
      logId: string;
      patch: UpdateWorkoutLogInput;
    }
  | {
      type: 'delete_log';
      logId: string;
    }
  | {
      type: 'toggle_favorite';
      workoutId: string;
      isFavorite: boolean;
    };

interface OutboxRecord {
  id: number;
  createdAt: number;
  mutation: OutboxMutation;
}

// Graceful in-memory fallback when IndexedDB is unavailable or blocked
let memoryBootstrap: BootstrapSnapshot | null = null;
let memoryOutbox: OutboxRecord[] = [];
let memoryNextId = 1;

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
          db.createObjectStore(STORE_OUTBOX, { keyPath: 'id', autoIncrement: true });
        }
      };

      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        db.onclose = () => {
          dbPromise = null;
        };
        resolve(db);
      };

      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };

      req.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function waitForTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

function isCoalesceableMatch(existing: OutboxMutation, incoming: OutboxMutation): boolean {
  if (existing.type === 'put_weight' && incoming.type === 'put_weight') {
    return (
      existing.profileId === incoming.profileId && existing.exerciseId === incoming.exerciseId
    );
  }
  if (existing.type === 'toggle_favorite' && incoming.type === 'toggle_favorite') {
    return existing.workoutId === incoming.workoutId;
  }
  if (existing.type === 'delete_log' && incoming.type === 'delete_log') {
    return existing.logId === incoming.logId;
  }
  return false;
}

export function isNetworkError(err: unknown): boolean {
  if (err instanceof ApiError) {
    return false;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  if (err instanceof TypeError) {
    return true;
  }
  if (typeof DOMException !== 'undefined' && err instanceof DOMException && err.name === 'NetworkError') {
    return true;
  }
  if (
    err instanceof Error &&
    /network|failed to fetch|load failed|offline/i.test(err.message)
  ) {
    return true;
  }
  return false;
}

export async function saveBootstrapSnapshot(payload: BootstrapPayload): Promise<void> {
  const snapshot: BootstrapSnapshot = { payload, savedAt: Date.now() };
  memoryBootstrap = snapshot;

  const db = await openOfflineDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_KV, 'readwrite');
    tx.objectStore(STORE_KV).put(snapshot, BOOTSTRAP_KEY);
    await waitForTransaction(tx);
  } catch {
    // Keep in-memory fallback silently
  }
}

export async function loadBootstrapSnapshot(): Promise<BootstrapSnapshot | null> {
  const db = await openOfflineDb();
  if (!db) {
    return memoryBootstrap;
  }

  try {
    const tx = db.transaction(STORE_KV, 'readonly');
    const result = await idbRequest<BootstrapSnapshot | undefined>(
      tx.objectStore(STORE_KV).get(BOOTSTRAP_KEY),
    );
    await waitForTransaction(tx);
    if (result && result.payload && typeof result.savedAt === 'number') {
      memoryBootstrap = result;
      return result;
    }
    return null;
  } catch {
    return memoryBootstrap;
  }
}

export async function clearOfflineStore(): Promise<void> {
  memoryBootstrap = null;
  memoryOutbox = [];
  memoryNextId = 1;

  const db = await openOfflineDb();
  if (!db) return;

  try {
    const tx = db.transaction([STORE_KV, STORE_OUTBOX], 'readwrite');
    tx.objectStore(STORE_KV).clear();
    tx.objectStore(STORE_OUTBOX).clear();
    await waitForTransaction(tx);
  } catch {
    // Ignore storage clear errors
  }
}

export async function enqueueOutboxMutation(mutation: OutboxMutation): Promise<number> {
  const db = await openOfflineDb();
  if (!db) {
    memoryOutbox = memoryOutbox.filter((rec) => !isCoalesceableMatch(rec.mutation, mutation));
    memoryOutbox.push({
      id: memoryNextId++,
      createdAt: Date.now(),
      mutation,
    });
    return memoryOutbox.length;
  }

  try {
    const tx = db.transaction(STORE_OUTBOX, 'readwrite');
    const store = tx.objectStore(STORE_OUTBOX);
    const existing = await idbRequest<OutboxRecord[]>(store.getAll());
    let keptCount = 0;

    for (const rec of existing) {
      if (isCoalesceableMatch(rec.mutation, mutation)) {
        store.delete(rec.id);
      } else {
        keptCount += 1;
      }
    }

    store.add({
      createdAt: Date.now(),
      mutation,
    });

    await waitForTransaction(tx);
    return keptCount + 1;
  } catch {
    memoryOutbox = memoryOutbox.filter((rec) => !isCoalesceableMatch(rec.mutation, mutation));
    memoryOutbox.push({
      id: memoryNextId++,
      createdAt: Date.now(),
      mutation,
    });
    return memoryOutbox.length;
  }
}

export async function discardLogFromOutbox(
  logId: string,
): Promise<{ hadPendingCreate: boolean; remaining: number }> {
  const matchesLog = (m: OutboxMutation): boolean =>
    (m.type === 'create_log' && m.input.id === logId) ||
    (m.type === 'update_log' && m.logId === logId) ||
    (m.type === 'delete_log' && m.logId === logId);

  let hadPendingCreate = memoryOutbox.some(
    (rec) => rec.mutation.type === 'create_log' && rec.mutation.input.id === logId,
  );
  memoryOutbox = memoryOutbox.filter((rec) => !matchesLog(rec.mutation));

  const db = await openOfflineDb();
  if (!db) {
    return { hadPendingCreate, remaining: memoryOutbox.length };
  }

  try {
    const tx = db.transaction(STORE_OUTBOX, 'readwrite');
    const store = tx.objectStore(STORE_OUTBOX);
    const existing = await idbRequest<OutboxRecord[]>(store.getAll());
    let keptCount = 0;

    for (const rec of existing) {
      if (matchesLog(rec.mutation)) {
        if (rec.mutation.type === 'create_log' && rec.mutation.input.id === logId) {
          hadPendingCreate = true;
        }
        store.delete(rec.id);
      } else {
        keptCount += 1;
      }
    }

    await waitForTransaction(tx);
    return { hadPendingCreate, remaining: keptCount };
  } catch {
    return { hadPendingCreate, remaining: memoryOutbox.length };
  }
}

export async function getOutboxCount(): Promise<number> {
  const db = await openOfflineDb();
  if (!db) {
    return memoryOutbox.length;
  }

  try {
    const tx = db.transaction(STORE_OUTBOX, 'readonly');
    const count = await idbRequest<number>(tx.objectStore(STORE_OUTBOX).count());
    await waitForTransaction(tx);
    return count;
  } catch {
    return memoryOutbox.length;
  }
}

async function listOutboxRecords(): Promise<OutboxRecord[]> {
  const db = await openOfflineDb();
  if (!db) {
    return [...memoryOutbox].sort((a, b) => a.id - b.id);
  }

  try {
    const tx = db.transaction(STORE_OUTBOX, 'readonly');
    const items = await idbRequest<OutboxRecord[]>(tx.objectStore(STORE_OUTBOX).getAll());
    await waitForTransaction(tx);
    return items.sort((a, b) => a.id - b.id);
  } catch {
    return [...memoryOutbox].sort((a, b) => a.id - b.id);
  }
}

async function deleteOutboxRecord(id: number): Promise<void> {
  memoryOutbox = memoryOutbox.filter((rec) => rec.id !== id);
  const db = await openOfflineDb();
  if (!db) return;

  try {
    const tx = db.transaction(STORE_OUTBOX, 'readwrite');
    tx.objectStore(STORE_OUTBOX).delete(id);
    await waitForTransaction(tx);
  } catch {
    // Ignore delete fallback error
  }
}

async function replayMutation(mutation: OutboxMutation): Promise<void> {
  switch (mutation.type) {
    case 'put_weight':
      await api.updateWeight(
        mutation.profileId,
        mutation.exerciseId,
        mutation.defaultWeightKg,
        mutation.isDoubleKb,
      );
      return;
    case 'create_log':
      await api.createLog(mutation.input);
      return;
    case 'update_log':
      await api.updateLog(mutation.logId, mutation.patch);
      return;
    case 'delete_log':
      await api.deleteLog(mutation.logId);
      return;
    case 'toggle_favorite':
      await api.updateWorkout(mutation.workoutId, { isFavorite: mutation.isFavorite });
      return;
  }
}

let flushQueue: Promise<unknown> = Promise.resolve();

async function runFlushOutbox(): Promise<{
  flushed: number;
  remaining: number;
  authFailed: boolean;
}> {
  const items = await listOutboxRecords();
  let flushed = 0;
  let authFailed = false;

  for (const rec of items) {
    try {
      await replayMutation(rec.mutation);
      await deleteOutboxRecord(rec.id);
      flushed += 1;
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          authFailed = true;
          break;
        }
        if (
          err.status === 400 ||
          err.status === 403 ||
          err.status === 404 ||
          err.status === 422
        ) {
          // Drop poison item that the server will never accept
          await deleteOutboxRecord(rec.id);
          continue;
        }
        // Transient server error (5xx / 429): keep item and stop cleanly
        break;
      }

      if (isNetworkError(err)) {
        break;
      }

      // Unknown client error: stop without losing queued data
      break;
    }
  }

  const remaining = await getOutboxCount();
  return { flushed, remaining, authFailed };
}

export function flushOutbox(): Promise<{
  flushed: number;
  remaining: number;
  authFailed: boolean;
}> {
  const next = flushQueue.then(
    () => runFlushOutbox(),
    () => runFlushOutbox(),
  );
  flushQueue = next;
  return next;
}
