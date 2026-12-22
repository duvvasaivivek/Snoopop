export const morningConfig = {
  startMinute: 7 * 60 + 30,
  departureMinute: 8 * 60,
  millisecondsPerMinute: 4000,
  walkSpeed: 265,
  interactionDistance: 46,
} as const;

export const essentialItems = {
  idCard: 'College ID',
  backpack: 'Backpack',
  notebook: 'Notebook',
  shoes: 'Matching shoes',
} as const;

export type EssentialItem = keyof typeof essentialItems;
export const requiredItems = Object.keys(essentialItems) as EssentialItem[];
export type Activity = 'phone' | 'brush' | 'breakfast' | 'water' | 'keys';
export type Outcome = 'ready' | 'forgotten' | 'late';

export interface RunResult {
  outcome: Outcome;
  remainingMs: number;
  missing: EssentialItem[];
  looseNotebook: boolean;
  activitiesCompleted: number;
}

const durationMs = (morningConfig.departureMinute - morningConfig.startMinute) * morningConfig.millisecondsPerMinute;

export class Run {
  remainingMs = durationMs;
  outcome: Outcome | undefined;
  private readonly items = new Set<EssentialItem>();
  private readonly activities = new Set<Activity>();
  private notebookPacked = false;

  advance(elapsedMs: number): void {
    if (this.outcome) return;
    this.remainingMs = Math.max(0, this.remainingMs - elapsedMs);
    if (this.remainingMs === 0) this.outcome = 'late';
  }

  has(item: EssentialItem): boolean {
    return this.items.has(item);
  }

  itemReady(item: EssentialItem): boolean {
    return item === 'notebook' ? this.notebookPacked : this.has(item);
  }

  collect(item: EssentialItem): void {
    if (!this.outcome) this.items.add(item);
  }

  canPackNotebook(): boolean {
    return this.has('backpack') && this.has('notebook') && !this.notebookPacked;
  }

  packNotebook(): void {
    if (!this.outcome && this.canPackNotebook()) this.notebookPacked = true;
  }

  completed(activity: Activity): boolean {
    return this.activities.has(activity);
  }

  complete(activity: Activity): void {
    if (!this.outcome) this.activities.add(activity);
  }

  leave(): void {
    if (!this.outcome) this.outcome = requiredItems.every(item => this.itemReady(item)) ? 'ready' : 'forgotten';
  }

  result(): RunResult | undefined {
    if (!this.outcome) return;
    return {
      outcome: this.outcome,
      remainingMs: this.remainingMs,
      missing: requiredItems.filter(item => !this.itemReady(item)),
      looseNotebook: this.has('notebook') && !this.notebookPacked,
      activitiesCompleted: this.activities.size,
    };
  }
}
