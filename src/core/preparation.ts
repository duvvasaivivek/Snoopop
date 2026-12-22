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
  private readonly completed = new Set<PrepTask>();

  get count(): number {
    return this.completed.size;
  }

  advance(elapsedMs: number): void {
    this.remainingMs = Math.max(0, this.remainingMs - elapsedMs);
  }

  has(task: PrepTask): boolean {
    return this.completed.has(task);
  }

  prepare(task: PrepTask): boolean {
    const cost = prepTasks[task].costMs;
    if (this.has(task) || cost > this.remainingMs) return false;
    this.completed.add(task);
    this.advance(cost);
    return true;
  }

  finish(): Preparation {
    return [...this.completed];
  }
}
