import assert from 'node:assert/strict';
import test from 'node:test';
import { NightPrep } from '../src/core/preparation.ts';
import { Run } from '../src/core/run.ts';
import { canStand, house } from '../src/core/house.ts';

test('prep time is spent once, interrupted work is discarded and exact-time work finishes', () => {
  const prep = new NightPrep();
  assert.ok(prep.start('bag'));
  assert.equal(prep.remainingMs, 35000);
  assert.equal(prep.start('phone'), false);
  assert.equal(prep.advance(6999), undefined);
  assert.equal(prep.advance(1), 'bag');
  assert.equal(prep.remainingMs, 28000);
  prep.start('water');
  prep.advance(500);
  assert.deepEqual(prep.finish(), ['bag']);
  const exact = new NightPrep();
  exact.advance(30000);
  assert.equal(exact.start('water'), false);
  assert.ok(exact.start('keys'));
  assert.equal(exact.advance(5000), 'keys');
  assert.deepEqual(exact.finish(), ['keys']);
});

test('exam item approaches are walkable', () => {
  assert.ok(canStand(house.bedroom, 681, 154));
  assert.ok(canStand(house.kitchen, 585, 235));
});

test('personal records are separate by mode and difficulty, and tolerate broken storage', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const saved = new Map([['snoopop.college-rush.best.v1', '481']]);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value),
  } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  const { personalBest, recordFinish } = await import('../src/game/personalBest.ts');
  assert.equal(personalBest(), 481);
  const options = { mode: 'exam-panic', difficulty: 'standard' };
  assert.equal(personalBest(options), undefined);
  const run = new Run({ preparation: ['bag', 'clothes', 'shoes'], snoozes: 0, options });
  for (const item of run.requiredItems) run.collect(item);
  run.complete('brush');
  run.advance(25000);
  run.arrive();
  assert.equal(recordFinish(run.result()).isRecord, true);
  assert.equal(personalBest(options), 950);
  assert.equal(personalBest(), 481);
  assert.equal(recordFinish(run.result()).isRecord, false);
  assert.equal(recordFinish({ ...run.result(), outcome: 'late' }), undefined);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); },
  } });
  assert.equal(personalBest(options), 950);
  assert.equal(recordFinish({ ...run.result(), remainingMs: 100000 }).isRecord, true);
});
