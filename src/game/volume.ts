export function readVolume(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    const value = raw === null ? 1 : Number(raw);
    if (Number.isFinite(value) && value >= 0 && value <= 1) return value;
  } catch { /* Full volume is the default. */ }
  return 1;
}
export function writeVolume(key: string, value: number): number {
  const level = Math.max(0, Math.min(1, value));
  try { localStorage.setItem(key, String(level)); } catch { /* Session settings still apply. */ }
  return level;
}
