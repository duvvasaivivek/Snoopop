import type { Preparation, PrepTask } from './preparation.ts';

export const placements = ['usual', 'notebook-kitchen', 'notebook-entrance', 'id-entrance', 'id-kitchen'] as const;
export const disruptions = ['none', 'laundry', 'toaster-jam', 'hall-spill', 'moved-stop'] as const;
const prepIds = ['bag', 'clothes', 'phone', 'keys', 'shoes', 'water'] as const satisfies readonly PrepTask[];

export type Placement = typeof placements[number];
export type Disruption = typeof disruptions[number];
export interface Scenario {
  version: 2;
  placement: Placement;
  disruption: Disruption;
}
export interface ScenarioRequest {
  mode: 'college-rush';
  difficulty: 'standard';
  preparation: Preparation;
}
export interface DirectedScenario {
  scenario: Scenario;
  source: 'live' | 'cached' | 'procedural' | 'bundled';
}

export const bundledScenario: Scenario = { version: 2, placement: 'usual', disruption: 'none' };

function record(value: unknown, fields: readonly string[]): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === fields.length && fields.every(field => Object.hasOwn(value, field));
}

function member<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && values.some(entry => entry === value);
}

export function allowedPlacements(preparation: Preparation): Placement[] {
  return placements.filter(placement => {
    if (placement.startsWith('notebook-')) return !preparation.includes('bag');
    if (placement.startsWith('id-')) return !preparation.includes('clothes');
    return true;
  });
}

export function parseScenarioRequest(value: unknown): ScenarioRequest | undefined {
  if (!record(value, ['mode', 'difficulty', 'preparation']) || value.mode !== 'college-rush'
    || value.difficulty !== 'standard' || !Array.isArray(value.preparation) || value.preparation.length > prepIds.length
    || !value.preparation.every(task => member(prepIds, task))
    || new Set(value.preparation).size !== value.preparation.length) return;
  return { mode: value.mode, difficulty: value.difficulty, preparation: [...value.preparation].sort() };
}

export function validateScenario(value: unknown, preparation: Preparation): Scenario | undefined {
  if (!record(value, ['version', 'placement', 'disruption']) || value.version !== 2
    || !member(allowedPlacements(preparation), value.placement) || !member(disruptions, value.disruption)) return;
  if (value.placement !== 'usual' && value.disruption !== 'none') return;
  return { version: 2, placement: value.placement, disruption: value.disruption };
}

export interface Candidate {
  scenario: Scenario;
  summary: string;
}

export function scenarioShortlist(preparation: Preparation, random = Math.random): Candidate[] {
  const entries: Candidate[] = [
    { scenario: { ...bundledScenario, disruption: 'hall-spill' }, summary: 'Hall spill: wipe or detour' },
    { scenario: { ...bundledScenario, disruption: 'moved-stop' }, summary: 'Stop moved: roadwork jumps; charged phone warns' },
    random() < 0.5
      ? { scenario: { ...bundledScenario, disruption: 'laundry' }, summary: 'Laundry blocks optional sink' }
      : { scenario: { ...bundledScenario, disruption: 'toaster-jam' }, summary: 'Jam delays optional toast' },
  ];
  const unprepared = allowedPlacements(preparation).filter(placement => placement !== 'usual');
  const placement = unprepared[Math.floor(random() * unprepared.length)];
  if (placement) entries.push({
    scenario: { ...bundledScenario, placement },
    summary: `Gear clue: ${placement.replace('-', ' in ')}`,
  });
  return entries;
}

export function chooseCandidate(value: unknown, choices: readonly Candidate[]): Scenario | undefined {
  if (!record(value, ['pick']) || typeof value.pick !== 'number' || !Number.isInteger(value.pick)) return;
  return choices[value.pick - 1]?.scenario;
}

export function proceduralScenario(preparation: Preparation, random = Math.random): Scenario | undefined {
  const choices = scenarioShortlist(preparation, random);
  return choices[Math.floor(random() * choices.length)]?.scenario;
}

export function replayScenario(previous: DirectedScenario, preparation: Preparation): DirectedScenario {
  const exact = validateScenario(previous.scenario, preparation);
  if (exact) return { scenario: exact, source: previous.source === 'live' ? 'cached' : previous.source };
  return { scenario: { ...bundledScenario, disruption: 'hall-spill' }, source: 'procedural' };
}
