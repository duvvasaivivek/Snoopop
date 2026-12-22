import type { Preparation, PrepTask } from './preparation';
import { bundledScenario, validateScenario, type DirectedScenario } from './scenario.ts';
import { defaultOptions, minuteDuration, type GameOptions } from './modes.ts';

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
  director?: DirectedScenario;
  options?: GameOptions;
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
  hallTicket: 'Hall ticket',
  pens: 'Pens',
} as const;

export type EssentialItem = keyof typeof essentialItems;
export const requiredItems: EssentialItem[] = ['idCard', 'backpack', 'notebook', 'shoes'];
export type Activity = 'phone' | 'brush' | 'breakfast' | 'water' | 'keys';
export type SetupTask = 'clothes' | 'spareShoe' | 'laundry' | 'toaster-jam' | 'hall-spill';
const itemSetup: Partial<Record<EssentialItem, SetupTask>> = { idCard: 'clothes', shoes: 'spareShoe' };
export type Outcome = 'ready' | 'forgotten' | 'late';

export interface RunResult {
  options: GameOptions;
  outcome: Outcome;
  remainingMs: number;
  missing: EssentialItem[];
  needsBrushing: boolean;
  looseNotebook: boolean;
  activitiesCompleted: number;
  preparedCount: number;
  snoozes: number;
  director: DirectedScenario;
  directorRecap?: string;
}

export class Run {
  readonly options: GameOptions;
  readonly requiredItems: EssentialItem[];
  readonly minuteMs: number;
  remainingMs: number;
  energy: number;
  outcome: Outcome | undefined;
  readonly snoozes: number;
  readonly director: DirectedScenario;
  private readonly preparation: ReadonlySet<PrepTask>;
  private readonly items = new Set<EssentialItem>();
  private readonly activities = new Set<Activity>();
  private readonly setup = new Set<SetupTask>();
  private notebookPacked = false;
  private crossedSpill = false;
  private startedStreet = false;

  constructor({ preparation, snoozes, director, options = defaultOptions }: MorningStart = { preparation: [], snoozes: 0 }) {
    this.options = { ...options };
    this.requiredItems = options.mode === 'exam-panic' ? [...requiredItems, 'hallTicket', 'pens'] : [...requiredItems];
    this.minuteMs = minuteDuration(options);
    this.preparation = new Set(preparation);
    const scenario = validateScenario(director?.scenario, preparation);
    this.director = scenario && director ? { scenario, source: director.source } : { scenario: bundledScenario, source: 'bundled' };
    this.snoozes = Math.max(0, Math.min(morningConfig.maxSnoozes, Math.trunc(snoozes)));
    this.remainingMs = (morningConfig.departureMinute - wakeMinute(this.snoozes)) * this.minuteMs;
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

  crossSpill(): void {
    this.crossedSpill = true;
  }

  missingRequirements(): string[] {
    return [...this.requiredItems.filter(item => !this.itemReady(item)).map(item =>
      item === 'notebook' && this.has(item) ? 'Pack notebook' : essentialItems[item]),
    ...(!this.completed('brush') ? ['Brush teeth'] : [])];
  }

  startStreet(): boolean {
    if (this.outcome || this.missingRequirements().length) return false;
    this.startedStreet = true;
    return true;
  }

  private directorRecap(): string | undefined {
    const { disruption, placement } = this.director.scenario;
    switch (disruption) {
      case 'hall-spill':
        if (this.setupComplete(disruption)) return 'Wiped the hallway spill';
        if (this.crossedSpill) return 'Crossed the hallway spill';
        return this.startedStreet ? 'Took the dry route' : 'Hallway spill';
      case 'moved-stop':
        return this.outcome === 'ready' ? 'Caught the bus at the new stop' : this.startedStreet ? 'Took the roadwork detour' : 'Bus stop moved';
      case 'laundry':
        return this.setupComplete(disruption) ? 'Cleared the bathroom sink' : 'Laundry blocked the sink';
      case 'toaster-jam':
        return this.setupComplete(disruption) ? 'Cleared the jammed toaster' : 'The toaster jammed';
      default: {
        if (placement === 'usual') return;
        const notebook = placement.startsWith('notebook-');
        const item = notebook ? 'Notebook' : 'College ID';
        const location = placement.endsWith('-kitchen') ? 'the kitchen' : 'the hall';
        return this.has(notebook ? 'notebook' : 'idCard') ? `Found the ${item.toLowerCase()} in ${location}` : `${item} moved to ${location}`;
      }
    }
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
    if (!this.outcome && !this.activityBlocker(activity)) this.activities.add(activity);
  }

  activityBlocker(activity: Activity): SetupTask | undefined {
    const event = this.director.scenario.disruption;
    if (event === 'laundry' && activity === 'brush' && !this.setupComplete(event)) return event;
    if (event === 'toaster-jam' && activity === 'breakfast' && !this.setupComplete(event)) return event;
  }

  arrive(): void {
    if (!this.outcome) this.outcome = this.missingRequirements().length === 0 ? 'ready' : 'forgotten';
  }

  result(): RunResult | undefined {
    if (!this.outcome) return;
    return {
      outcome: this.outcome,
      options: this.options,
      remainingMs: this.remainingMs,
      missing: this.requiredItems.filter(item => !this.itemReady(item)),
      needsBrushing: !this.completed('brush'),
      looseNotebook: this.has('notebook') && !this.notebookPacked,
      activitiesCompleted: this.activities.size,
      preparedCount: this.preparation.size,
      snoozes: this.snoozes,
      director: this.director,
      directorRecap: this.directorRecap(),
    };
  }
}
