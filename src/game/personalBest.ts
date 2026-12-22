import { morningDuration, type RunResult } from '../core/run.ts';

const storageKey = 'snoopop.college-rush.best.v1';
const maxTenths = Math.floor(morningDuration(0) / 100);
let sessionBest: number | undefined;

export function personalBest(): number | undefined {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved !== null && /^\d{1,4}$/.test(saved)) {
      const value = Number(saved);
      if (value <= maxTenths && (sessionBest === undefined || value > sessionBest)) sessionBest = value;
    }
  } catch {
    // Keep the record available in memory if browser storage is blocked.
  }
  return sessionBest;
}

export function recordFinish({ outcome, remainingMs }: Pick<RunResult, 'outcome' | 'remainingMs'>) {
  if (outcome !== 'ready' || !Number.isFinite(remainingMs) || remainingMs <= 0 || remainingMs > morningDuration(0)) return;
  const tenths = Math.floor(remainingMs / 100);
  const previous = personalBest();
  const isRecord = previous === undefined || tenths > previous;
  const best = isRecord ? tenths : previous;
  if (isRecord) {
    sessionBest = best;
    try {
      localStorage.setItem(storageKey, String(best));
    } catch {
      // The session record still works.
    }
  }
  return { tenths, best, isRecord };
}

export function finishTime(tenths: number): string {
  return `${(tenths / 10).toFixed(1)}s left`;
}
