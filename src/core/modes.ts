export const modes = {
  'college-rush': { name: 'College Rush', description: 'Get ready, grab your gear and catch the bus.', minuteMs: 4000 },
  'exam-panic': { name: 'Exam Panic', description: 'Bring your hall ticket and pens along with your college gear.', minuteMs: 4000 },
  chaos: { name: 'Chaos Mode', description: 'A tighter morning and a road with more obstacles.', minuteMs: 3500 },
} as const;
export type Mode = keyof typeof modes;
export const difficulties = ['relaxed', 'standard', 'challenging'] as const;
export type Difficulty = typeof difficulties[number];
export interface GameOptions { mode: Mode; difficulty: Difficulty }
export const defaultOptions: GameOptions = { mode: 'college-rush', difficulty: 'standard' };
export function validOptions(value: unknown): value is GameOptions {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return Object.hasOwn(modes, String(v.mode)) && difficulties.some(d => d === v.difficulty);
}
export function minuteDuration({ mode, difficulty }: GameOptions): number {
  return modes[mode].minuteMs * (difficulty === 'relaxed' ? 1.2 : difficulty === 'challenging' ? 0.9 : 1);
}
