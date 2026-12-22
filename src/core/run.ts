import type { Preparation, PrepTask } from './preparation';

export const morningConfig = {
  startMinute: 7 * 60 + 30,
  departureMinute: 8 * 60,
  millisecondsPerMinute: 4000,
  walkSpeed: 265,
  interactionDistance: 46,
  snoozeMinutes: 5,
  maxSnoozes: 3,
  baseEnergy: 40,
  snoozeEnergy: 15,
  sprintMultiplier: 1.55,
  sprintEnergyPerSecond: 22,
} as const;

export interface MorningStart {
  preparation: Preparation;
  snoozes: number;
}

export function formatClock(minute: number): string {
  return `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')} AM`;
}

export function wakeMinute(snoozes: number): number {
  return morningConfig.startMinute + snoozes * morningConfig.snoozeMinutes;
}

export function morningDuration(snoozes: number): number {
  return (morningConfig.departureMinute - wakeMinute(snoozes)) * morningConfig.millisecondsPerMinute;
}

export function startingEnergy(snoozes: number): number {
  return morningConfig.baseEnergy + snoozes * morningConfig.snoozeEnergy;
}

export const essentialItems = {
  idCard: 'College ID',
  backpack: 'Backpack',
  notebook: 'Notebook',
  shoes: 'Matching shoes',
} as const;

export type EssentialItem = keyof typeof essentialItems;
export const requiredItems = Object.keys(essentialItems) as EssentialItem[];
export type Activity = 'phone' | 'brush' | 'breakfast' | 'water' | 'keys';
export type SetupTask = 'clothes' | 'spareShoe';
const itemSetup: Partial<Record<EssentialItem, SetupTask>> = { idCard: 'clothes', shoes: 'spareShoe' };
export type Outcome = 'ready' | 'forgotten' | 'late';

export interface RunResult {
  outcome: Outcome;
  remainingMs: number;
  missing: EssentialItem[];
  looseNotebook: boolean;
  activitiesCompleted: number;
  preparedCount: number;
  snoozes: number;
}

export class Run {
  remainingMs: number;
  energy: number;
  outcome: Outcome | undefined;
  readonly snoozes: number;
  private readonly preparation: ReadonlySet<PrepTask>;
  private readonly items = new Set<EssentialItem>();
  private readonly activities = new Set<Activity>();
  private readonly setup = new Set<SetupTask>();
  private notebookPacked = false;

  constructor({ preparation, snoozes }: MorningStart = { preparation: [], snoozes: 0 }) {
    this.preparation = new Set(preparation);
    this.snoozes = Math.max(0, Math.min(morningConfig.maxSnoozes, Math.trunc(snoozes)));
    this.remainingMs = morningDuration(this.snoozes);
    this.energy = startingEnergy(this.snoozes);
    if (this.prepared('bag')) {
      this.items.add('backpack').add('notebook');
      this.notebookPacked = true;
    }
    if (this.prepared('clothes')) this.setup.add('clothes');
    if (this.prepared('shoes')) this.setup.add('spareShoe');
    if (this.prepared('water')) this.activities.add('water');
  }

  prepared(task: PrepTask): boolean {
    return this.preparation.has(task);
  }

  setupComplete(task: SetupTask): boolean {
    return this.setup.has(task);
  }

  completeSetup(task: SetupTask): void {
    if (!this.outcome) this.setup.add(task);
  }

  consumeEnergy(elapsedMs: number): void {
    this.energy = Math.max(0, this.energy - elapsedMs / 1000 * morningConfig.sprintEnergyPerSecond);
  }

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
    if (!this.outcome && !this.blockingSetup(item)) this.items.add(item);
  }

  blockingSetup(item: EssentialItem): SetupTask | undefined {
    const task = itemSetup[item];
    return task && !this.setupComplete(task) ? task : undefined;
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

  arrive(): void {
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
      preparedCount: this.preparation.size,
      snoozes: this.snoozes,
    };
  }
}
