export const sliceConfig = {
  durationMs: 30_000,
  walkSpeed: 265,
  interactionDistance: 64,
} as const;

export type Outcome = 'ready' | 'late';

export class Run {
  remainingMs: number = sliceConfig.durationMs;
  hasNotebook = false;
  outcome: Outcome | undefined;

  advance(elapsedMs: number): void {
    if (this.outcome) return;
    this.remainingMs = Math.max(0, this.remainingMs - elapsedMs);
    if (this.remainingMs === 0) this.outcome = 'late';
  }

  collectNotebook(): void {
    if (!this.outcome) this.hasNotebook = true;
  }

  leave(): void {
    if (!this.outcome && this.hasNotebook) this.outcome = 'ready';
  }
}
