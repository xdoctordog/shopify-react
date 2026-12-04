import { useEffect, useRef, useState } from 'react';

export type TargetDate = string | Date | null | undefined;

export interface CountdownBreakdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export interface CountdownResult extends CountdownBreakdown {
  remainingMs: number;
  isExpired: boolean;
}

/**
 * useCountdown — learning-oriented implementation.
 *
 * 1. useState(() => computeRemaining(targetDate)) — lazy initialization:
 *    computeRemaining runs once on mount, not on every render.
 *
 * 2. onCompleteRef — latest-ref pattern, protects tick() from stale closure.
 *
 * 3. tick() derives remaining time from Date.now(), not from prev state:
 *    no stale closure and no drift when the tab is throttled in the background.
 *
 * 4. deps [targetDate] — the interval is recreated when the target date changes.
 *    NOTE: if you pass a Date object, memoize it (useMemo),
 *    otherwise a new object on every render will restart the timer.
 *    A string (ISO) does not have this problem.
 */
export function useCountdown(
  targetDate: TargetDate,
  onComplete?: () => void
): CountdownResult {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    computeRemaining(targetDate)
  );

  const onCompleteRef = useRef<(() => void) | undefined>(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  useEffect(() => {
    if (targetDate === null
        || targetDate === undefined
    ) {
        return;
    }

    const target = toTimestamp(targetDate);
    if (target === null) {
        return;
    }

    const initial = Math.max(0, target - Date.now());
    setRemainingMs(initial);
    if (initial === 0) {
        return;
    }

    let id: ReturnType<typeof setInterval> | undefined;
    let fired = false;

    const tick = (): void => {
      const next = Math.max(0, target - Date.now());
      setRemainingMs(next);

      if (next === 0 && !fired) {
        fired = true;
        if (id !== undefined) {
            clearInterval(id);
        }

        onCompleteRef.current?.();
      }
    };

    tick();
    id = setInterval(tick, 1000);

    return () => {
      if (id !== undefined) {
        clearInterval(id);
      }
    };
  }, [targetDate]);

  return {
    ...breakdown(remainingMs),
    remainingMs,
    isExpired: remainingMs === 0,
  };
}

function computeRemaining(targetDate: TargetDate): number {
  if (targetDate === null || targetDate === undefined){
      return 0;
  }

  const t = toTimestamp(targetDate);

  if (t === null) {
      return 0;
  }

  return Math.max(0, t - Date.now());
}

function toTimestamp(
  targetDate: string | Date
): number | null {
  const t =
    targetDate instanceof Date ? targetDate.getTime() : new Date(targetDate).getTime();

  return Number.isNaN(t) ? null : t;
}

function breakdown(ms: number): CountdownBreakdown {
  const totalSec = Math.floor(ms / 1000);
  return {
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
  };
}
