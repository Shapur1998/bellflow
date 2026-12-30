import { useEffect, useRef, useState } from 'react';

export type WakeLockState = 'inactive' | 'active' | 'unsupported' | 'blocked';

export function useScreenWakeLock(isRunning: boolean, isPaused: boolean): WakeLockState {
  const [state, setState] = useState<WakeLockState>(() =>
    typeof navigator !== 'undefined' && 'wakeLock' in navigator ? 'inactive' : 'unsupported',
  );
  const sentinelRef = useRef<WakeLockSentinel | null>(null);
  const pauseTimerRef = useRef<number | null>(null);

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
      if (!cancelled) setState('inactive');
    };

    const requestLock = async () => {
      if (document.visibilityState !== 'visible') return;
      if (sentinelRef.current && !sentinelRef.current.released) {
        setState('active');
        return;
      }
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
        setState('active');
        sentinel.addEventListener('release', () => {
          sentinelRef.current = null;
          if (!cancelled && !isRunning) {
            setState('inactive');
          }
        });
      } catch {
        if (!cancelled) setState('blocked');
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

  // Ensure release on unmount
  useEffect(() => {
    return () => {
      if (sentinelRef.current) {
        void sentinelRef.current.release().catch(() => {});
        sentinelRef.current = null;
      }
    };
  }, []);

  return state;
}
