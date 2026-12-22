export const prepDurationMs = 35_000;

export const prepTasks = {
  bag: { label: 'Pack backpack', costMs: 7000, done: 'Backpack packed', benefit: 'Notebook ready for class' },
  clothes: { label: 'Set out clothes', costMs: 6000, done: 'Clothes laid out', benefit: 'College ID left in plain sight' },
  phone: { label: 'Charge phone', costMs: 6000, done: 'Phone charging', benefit: 'Get an early departure reminder' },
  keys: { label: 'Set out keys', costMs: 5000, done: 'Keys by the door', benefit: 'Pick them up on the way out' },
  shoes: { label: 'Pair shoes', costMs: 7000, done: 'Shoes paired', benefit: 'Skip the missing-shoe search' },
  water: { label: 'Fill water bottle', costMs: 6000, done: 'Water bottle filled', benefit: 'One less stop in the kitchen' },
} as const;

export type PrepTask = keyof typeof prepTasks;
export type Preparation = readonly PrepTask[];
export const prepOrder = Object.keys(prepTasks) as PrepTask[];

export class NightPrep {
  remainingMs = prepDurationMs;
  active?: { task: PrepTask; remainingMs: number };
  private readonly completed = new Set<PrepTask>();

  get count(): number {
    return this.completed.size;
  }

  advance(elapsedMs: number): PrepTask | undefined {
    const elapsed = Math.min(Math.max(0, elapsedMs), this.remainingMs);
    this.remainingMs -= elapsed;
    if (!this.active) return;
    this.active.remainingMs -= elapsed;
    if (this.active.remainingMs > 0) return;
    const { task } = this.active;
    this.completed.add(task);
    this.active = undefined;
    return task;
  }

  has(task: PrepTask): boolean {
    return this.completed.has(task);
  }

  canStart(task: PrepTask): boolean {
    return !this.active && !this.has(task) && prepTasks[task].costMs <= this.remainingMs;
  }

  start(task: PrepTask): boolean {
    if (!this.canStart(task)) return false;
    this.active = { task, remainingMs: prepTasks[task].costMs };
    return true;
  }

  finish(): Preparation {
    this.active = undefined;
    return [...this.completed];
  }
}
