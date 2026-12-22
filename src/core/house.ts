import type { Activity, EssentialItem } from './run';

import type { SetupTask } from './run';
import type { Scenario } from './scenario.ts';

export type RoomId = 'bedroom' | 'bathroom' | 'kitchen' | 'entrance';
export type Point = { x: number; y: number };

export type Spot = {
  at: Point;
  prop: Point;
  prompt: string;
} & (
  | { kind: 'item'; id: EssentialItem }
  | { kind: 'activity'; id: Activity; done: string }
  | { kind: 'setup'; id: SetupTask; done: string }
);

export interface Door {
  to: RoomId | 'outside';
  edge: Point;
  at: Point;
  arrival: Point;
}

export type FixtureKind = 'bed' | 'nightstand' | 'desk' | 'dresser' | 'vanity' | 'shower'
  | 'toilet' | 'fridge' | 'counter' | 'sink' | 'island' | 'bench' | 'sideboard';

export interface Fixture extends Point {
  kind: FixtureKind;
  w: number;
  h: number;
}

export interface Room {
  name: string;
  floor: readonly Point[];
  doors: readonly Door[];
  fixtures: readonly Fixture[];
  spots: readonly Spot[];
}

const point = (x: number, y: number): Point => ({ x, y });

function outline(...corners: [number, number][]): Point[] {
  return corners.map(([x, y]) => point(x, y));
}

const fixture = (kind: FixtureKind, x: number, y: number, w: number, h: number): Fixture => ({ kind, x, y, w, h });

export const morningSpawn = point(350, 350);
export const house: Record<RoomId, Room> = {
  bedroom: {
    name: 'Bedroom',
    floor: outline([106, 161], [174, 161], [174, 99], [468, 99], [468, 74], [735, 74], [735, 398],
      [610, 398], [610, 460], [147, 460], [106, 397]),
    doors: [
      { to: 'entrance', edge: point(375, 460), at: point(375, 431), arrival: point(375, 381) },
      { to: 'bathroom', edge: point(735, 215), at: point(707, 215), arrival: point(655, 215) },
    ],
    fixtures: [
      fixture('bed', 201, 153, 150, 130),
      fixture('nightstand', 368, 190, 55, 55),
      fixture('desk', 491, 116, 158, 79),
      fixture('dresser', 552, 286, 111, 55),
    ],
    spots: [
      { kind: 'item', id: 'backpack', at: point(269, 310), prop: point(265, 262), prompt: 'Pick up backpack' },
      { kind: 'activity', id: 'phone', at: point(396, 271), prop: point(397, 205), prompt: 'Grab phone', done: 'Phone pocketed' },
      { kind: 'item', id: 'notebook', at: point(551, 222), prop: point(549, 146), prompt: 'Pick up notebook' },
      { kind: 'item', id: 'idCard', at: point(611, 367), prop: point(609, 304), prompt: 'Pick up college ID' },
      { kind: 'setup', id: 'clothes', at: point(611, 367), prop: point(609, 304), prompt: 'Search the dresser', done: 'College ID uncovered' },
    ],
  },
  bathroom: {
    name: 'Bathroom',
    floor: outline([226, 112], [565, 112], [565, 154], [652, 154], [652, 398], [541, 398], [541, 455],
      [218, 455], [218, 369], [156, 369], [156, 197], [226, 197]),
    doors: [
      { to: 'bedroom', edge: point(156, 283), at: point(185, 283), arrival: point(238, 283) },
    ],
    fixtures: [
      fixture('vanity', 273, 137, 133, 68),
      fixture('shower', 470, 174, 145, 109),
      fixture('toilet', 499, 331, 58, 65),
    ],
    spots: [
      { kind: 'activity', id: 'brush', at: point(340, 233), prop: point(370, 150), prompt: 'Brush teeth', done: 'Teeth brushed' },
      { kind: 'setup', id: 'spareShoe', at: point(426, 345), prop: point(414, 329), prompt: 'Find the missing shoe', done: 'Missing shoe found' },
    ],
  },
  kitchen: {
    name: 'Kitchen',
    floor: outline([117, 117], [771, 117], [771, 357], [703, 357], [703, 448], [158, 448], [158, 352],
      [88, 352], [88, 198], [117, 198]),
    doors: [
      { to: 'entrance', edge: point(88, 275), at: point(120, 275), arrival: point(172, 275) },
    ],
    fixtures: [
      fixture('fridge', 138, 145, 66, 80),
      fixture('counter', 230, 145, 386, 66),
      fixture('sink', 647, 146, 93, 163),
      fixture('island', 317, 267, 198, 73),
    ],
    spots: [
      { kind: 'activity', id: 'breakfast', at: point(413, 367), prop: point(408, 290), prompt: 'Make toast', done: 'Breakfast ready' },
      { kind: 'activity', id: 'water', at: point(620, 245), prop: point(668, 252), prompt: 'Fill water bottle', done: 'Water bottle filled' },
    ],
  },
  entrance: {
    name: 'Entrance',
    floor: outline([256, 115], [531, 115], [531, 191], [739, 191], [739, 369], [588, 369], [588, 448],
      [220, 448], [220, 383], [141, 383], [141, 252], [256, 252]),
    doors: [
      { to: 'bedroom', edge: point(397, 115), at: point(397, 143), arrival: point(397, 197) },
      { to: 'kitchen', edge: point(739, 285), at: point(708, 285), arrival: point(652, 285) },
      { to: 'outside', edge: point(407, 448), at: point(407, 416), arrival: point(407, 363) },
    ],
    fixtures: [
      fixture('bench', 196, 294, 93, 67),
      fixture('sideboard', 273, 133, 77, 43),
      fixture('dresser', 568, 215, 94, 47),
    ],
    spots: [
      { kind: 'activity', id: 'keys', at: point(311, 201), prop: point(311, 147), prompt: 'Grab keys', done: 'Keys pocketed' },
      { kind: 'item', id: 'shoes', at: point(317, 324), prop: point(242, 337), prompt: 'Put on matching shoes' },
    ],
  },
};

export const preparedKeys: Pick<Spot, 'at' | 'prop'> = { at: point(538, 380), prop: point(549, 397) };
export const hallSpill = { x: 426, y: 249, w: 124, h: 78 };

export function inHallSpill(x: number, y: number): boolean {
  return x >= hallSpill.x && x <= hallSpill.x + hallSpill.w && y >= hallSpill.y && y <= hallSpill.y + hallSpill.h;
}

export function movedGear(scenario: Scenario): { item: 'notebook' | 'idCard'; room: 'entrance' | 'kitchen' } | undefined {
  if (scenario.placement === 'usual') return;
  return {
    item: scenario.placement.startsWith('notebook-') ? 'notebook' : 'idCard',
    room: scenario.placement.endsWith('-kitchen') ? 'kitchen' : 'entrance',
  };
}

const movedSlots = {
  kitchen: { at: point(271, 236), prop: point(268, 170), surface: 'counter' },
  entrance: { at: point(613, 286), prop: point(613, 234), surface: 'hall table' },
};

export function scenarioSpots(room: RoomId, scenario: Scenario): Spot[] {
  const gear = movedGear(scenario);
  let spots = [...house[room].spots];
  if (gear) {
    const { item, room: destination } = gear;
    const moved = house.bedroom.spots.filter(spot => (spot.kind === 'item' && spot.id === item)
      || (item === 'idCard' && spot.kind === 'setup' && spot.id === 'clothes'));
    if (room === 'bedroom') spots = spots.filter(spot => !moved.includes(spot));
    if (room === destination) {
      const { at, prop, surface } = movedSlots[destination];
      spots.push(...moved.map(spot => ({ ...spot, at, prop, prompt: spot.kind === 'setup' ? `Check the ${surface}` : spot.prompt })));
    }
  }
  if (room === 'entrance' && scenario.disruption === 'hall-spill') {
    spots.push({ kind: 'setup', id: 'hall-spill', at: point(398, 278), prop: point(421, 278), prompt: 'Wipe the hallway spill', done: 'Hallway wiped dry' });
  }
  if (room === 'bathroom' && scenario.disruption === 'laundry') {
    spots.push({ kind: 'setup', id: 'laundry', at: point(340, 233), prop: point(347, 259), prompt: 'Move the laundry basket', done: 'Sink cleared' });
  }
  if (room === 'kitchen' && scenario.disruption === 'toaster-jam') {
    spots.push({ kind: 'setup', id: 'toaster-jam', at: point(413, 367), prop: point(408, 290), prompt: 'Free the jammed toast', done: 'Toaster cleared' });
  }
  return spots;
}

const playerRadius = 12;

export function doorToward(start: RoomId, destination: RoomId): Door | undefined {
  const visited = new Set<RoomId>([start]);
  const queue: { room: RoomId; first?: Door }[] = [{ room: start }];
  for (const { room, first } of queue) {
    if (room === destination) return first;
    for (const door of house[room].doors) {
      if (door.to === 'outside' || visited.has(door.to)) continue;
      visited.add(door.to);
      queue.push({ room: door.to, first: first ?? door });
    }
  }
}

function inFloor(floor: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = floor.length - 1; i < floor.length; j = i++) {
    const a = floor[i];
    const b = floor[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

export function canStand(room: Room, x: number, y: number): boolean {
  if (!inFloor(room.floor, x - playerRadius, y - playerRadius)
    || !inFloor(room.floor, x + playerRadius, y - playerRadius)
    || !inFloor(room.floor, x - playerRadius, y + playerRadius)
    || !inFloor(room.floor, x + playerRadius, y + playerRadius)) {
    return false;
  }
  return !room.fixtures.some(({ x: left, y: top, w, h }) =>
    x + playerRadius > left && x - playerRadius < left + w
    && y + playerRadius > top && y - playerRadius < top + h);
}
