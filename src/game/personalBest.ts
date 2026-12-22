import type { RunResult } from '../core/run.ts';
import { defaultOptions, minuteDuration, type GameOptions } from '../core/modes.ts';

const sessionBests = new Map<string, number>();
function storageKey(options: GameOptions): string {
  return `snoopop.best.v2.${options.mode}.${options.difficulty}`;
}

export function personalBest(options: GameOptions = defaultOptions): number | undefined {
  const key = storageKey(options);
  let best = sessionBests.get(key);
  try {
    const saved = localStorage.getItem(key) ?? (options.mode === 'college-rush' && options.difficulty === 'standard'
      ? localStorage.getItem('snoopop.college-rush.best.v1') : null);
    if (saved !== null && /^\d{1,4}$/.test(saved)) {
      const value = Number(saved);
      if (value <= minuteDuration(options) * 30 / 100 && (best === undefined || value > best)) {
        best = value;
        sessionBests.set(key, value);
      }
    }
  } catch {
    // Keep the record available in memory if browser storage is blocked.
  }
  return best;
}

export function recordFinish({ outcome, remainingMs, options = defaultOptions }: Pick<RunResult, 'outcome' | 'remainingMs'> & { options?: GameOptions }) {
  if (outcome !== 'ready' || !Number.isFinite(remainingMs) || remainingMs <= 0 || remainingMs > minuteDuration(options) * 30) return;
  const tenths = Math.floor(remainingMs / 100);
  const previous = personalBest(options);
  const isRecord = previous === undefined || tenths > previous;
  const best = isRecord ? tenths : previous;
  if (isRecord) {
    sessionBests.set(storageKey(options), best);
    try {
      localStorage.setItem(storageKey(options), String(best));
    } catch {
      // The session record still works.
    }
  }
  return { tenths, best, isRecord };
}

export function finishTime(tenths: number): string {
  return `${(tenths / 10).toFixed(1)}s left`;
}
