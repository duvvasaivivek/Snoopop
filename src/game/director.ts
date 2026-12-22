import type { Preparation } from '../core/preparation.ts';
import { defaultOptions, type GameOptions } from '../core/modes.ts';
import { bundledScenario, proceduralScenario, validateScenario, type DirectedScenario } from '../core/scenario.ts';

const cacheName = 'snoopop.director.v2';
const maxCacheAgeMs = 86_400_000;
const pending = new Map<string, Promise<DirectedScenario>>();
let cooldownUntil = 0;

function cacheEntries(): Array<{ key: string; time: number; scenario: unknown }> {
  try {
    const raw = localStorage.getItem(cacheName);
    const entries: unknown = raw && raw.length < 4096 ? JSON.parse(raw) : [];
    if (!Array.isArray(entries)) return [];
    const now = Date.now();
    return entries.slice(0, 8).filter(entry => entry && typeof entry.key === 'string'
      && Number.isFinite(entry.time) && entry.time <= now && now - entry.time < maxCacheAgeMs);
  } catch {
    return [];
  }
}

async function requestScenario(preparation: Preparation, key: string, options: GameOptions): Promise<DirectedScenario> {
  if (Date.now() >= cooldownUntil) {
    try {
      const response = await fetch('/api/morning-scenario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...options, preparation }),
        signal: AbortSignal.timeout(2100),
      });
      if (response.status === 429) {
        const seconds = Number(response.headers.get('Retry-After')) || 60;
        cooldownUntil = Date.now() + Math.min(300, Math.max(10, seconds)) * 1000;
      }
      if (response.ok) {
        const scenario = validateScenario(await response.json(), preparation);
        if (scenario) {
          try {
            const entries = cacheEntries().filter(entry => entry.key !== key);
            localStorage.setItem(cacheName, JSON.stringify([{ key, time: Date.now(), scenario }, ...entries].slice(0, 8)));
          } catch {
            // The live result can still be played with storage disabled.
          }
          return { scenario, source: 'live' };
        }
      }
    } catch {
      // A network, decoding or timeout failure uses the same local fallback.
    }
  }
  const cached = validateScenario(cacheEntries().find(entry => entry.key === key)?.scenario, preparation);
  if (cached) return { scenario: cached, source: 'cached' };
  const local = proceduralScenario(preparation);
  return local ? { scenario: local, source: 'procedural' } : { scenario: bundledScenario, source: 'bundled' };
}

export function directMorning(preparation: Preparation, options: GameOptions = defaultOptions): Promise<DirectedScenario> {
  const ordered = [...preparation].sort();
  const key = `${options.mode}:${options.difficulty}:${ordered.join(',')}`;
  const existing = pending.get(key);
  if (existing) return existing;
  const request = requestScenario(ordered, key, options).finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}
