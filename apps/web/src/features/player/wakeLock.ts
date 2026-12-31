import { useEffect, useRef, useState } from 'react';

export type WakeLockState = 'inactive' | 'active' | 'unsupported' | 'blocked';

export function useScreenWakeLock(isRunning: boolean, isPaused: boolean): WakeLockState {
  const [state, setState] = useState<WakeLockState>(() =>
    typeof navigator !== 'undefined' && 'wakeLock' in navigator ? 'inactive' : 'unsupported',
  );
  const sentinelRef = useRef<WakeLockSentinel | null>(null);
  const pauseTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (sentinelRef.current) {
        void sentinelRef.current.release().catch(() => {});
        sentinelRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      setState('unsupported');
      return;
    }

    let cancelled = false;

    const releaseLock = async () => {
      if (sentinelRef.current) {
        try {
          await sentinelRef.current.release();
        } catch {
          // ignore
        }
        sentinelRef.current = null;
      }
      if (mountedRef.current) setState('inactive');
    };

    const requestLock = async () => {
      if (document.visibilityState !== 'visible') return;
      if (sentinelRef.current && !sentinelRef.current.released) {
        if (mountedRef.current) setState('active');
        return;
      }
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled || !mountedRef.current) {
          await sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
        setState('active');
        sentinel.addEventListener('release', () => {
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
          }
          if (mountedRef.current) {
            setState('inactive');
          }
        });
      } catch {
        if (!cancelled && mountedRef.current) setState('blocked');
      }
    };

    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }

    if (isRunning) {
      void requestLock();
    } else if (isPaused) {
      // Keep screen awake for 60s during short water breaks, then release
      pauseTimerRef.current = window.setTimeout(() => {
        void releaseLock();
      }, 60_000);
    } else {
      void releaseLock();
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && isRunning) {
        void requestLock();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
      }
      if (!isRunning && !isPaused) {
        void releaseLock();
      }
    };
  }, [isRunning, isPaused]);

  return state;
}
