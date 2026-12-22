import assert from 'node:assert/strict';
import test from 'node:test';
import { canStand, doorToward, house, inHallSpill, scenarioSpots } from '../src/core/house.ts';
import { morningDuration, Run } from '../src/core/run.ts';
import { SprintCourse } from '../src/core/sprint.ts';
import { bundledScenario, chooseCandidate, disruptions, placements, proceduralScenario, replayScenario, scenarioShortlist, validateScenario } from '../src/core/scenario.ts';
import { createDirectorHandler } from '../server/director.ts';

const origin = 'https://game.example';
const body = { mode: 'college-rush', difficulty: 'standard', preparation: [] };
const live = { version: 2, placement: 'notebook-kitchen', disruption: 'none' };
const request = (data = body, headers = {}) => new Request(`${origin}/api/morning-scenario`, {
  method: 'POST',
  headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
  body: typeof data === 'string' ? data : JSON.stringify(data),
});

test('all scenario slots and recoveries have a walkable route', () => {
  for (const placement of placements) {
    for (const disruption of disruptions) {
      const scenario = { version: 2, placement, disruption };
      if (placement !== 'usual' && disruption !== 'none') {
        assert.equal(validateScenario(scenario, []), undefined);
        continue;
      }
      assert.ok(validateScenario(scenario, []));
      const rooms = Object.keys(house);
      for (const room of rooms) {
        const spots = scenarioSpots(room, scenario);
        const origin = house[room].doors[0].arrival;
        const queue = [origin];
        const visited = new Set();
        while (queue.length) {
          const { x, y } = queue.pop();
          const key = `${x},${y}`;
          if (visited.has(key) || !canStand(house[room], x, y)) continue;
          visited.add(key);
          queue.push({ x: x + 5, y }, { x: x - 5, y }, { x, y: y + 5 }, { x, y: y - 5 });
        }
        assert.ok(room === 'bedroom' || doorToward('bedroom', room));
        for (const spot of spots) {
          assert.ok(canStand(house[room], spot.at.x, spot.at.y), spot.prompt);
          const gridX = origin.x + Math.round((spot.at.x - origin.x) / 5) * 5;
          const gridY = origin.y + Math.round((spot.at.y - origin.y) / 5) * 5;
          assert.ok(visited.has(`${gridX},${gridY}`), spot.prompt);
        }
      }
      const all = rooms.flatMap(room => scenarioSpots(room, scenario));
      assert.equal(all.filter(spot => spot.kind === 'item' && spot.id === 'notebook').length, 1);
      assert.equal(all.filter(spot => spot.kind === 'item' && spot.id === 'idCard').length, 1);
    }
  }
});

test('preparation protects gear and optional disruptions can be cleared', () => {
  assert.equal(validateScenario(live, ['bag']), undefined);
  assert.equal(validateScenario({ ...live, placement: 'id-kitchen' }, ['clothes']), undefined);
  assert.equal(validateScenario({ ...live, placement: 'roof' }, []), undefined);
  assert.equal(validateScenario({ ...live, x: 999 }, []), undefined);
  assert.equal(validateScenario({ ...live, disruption: ['laundry', 'toaster-jam'] }, []), undefined);
  for (const [disruption, activity] of [['laundry', 'brush'], ['toaster-jam', 'breakfast']]) {
    const run = new Run({ preparation: ['bag', 'clothes'], snoozes: 3, director: {
      scenario: { ...bundledScenario, disruption }, source: 'live',
    } });
    assert.ok(run.itemReady('notebook'));
    assert.equal(run.blockingSetup('idCard'), undefined);
    assert.equal(run.activityBlocker(activity), disruption);
    run.complete(activity);
    assert.equal(run.completed(activity), false);
    run.completeSetup(disruption);
    run.complete(activity);
    assert.ok(run.completed(activity));
  }
  assert.ok(validateScenario(proceduralScenario(['bag', 'clothes'], () => 0.6), ['bag', 'clothes']));
  assert.deepEqual(replayScenario({ scenario: live, source: 'live' }, []), { scenario: live, source: 'cached' });
  assert.deepEqual(replayScenario({ scenario: live, source: 'live' }, ['bag']), {
    scenario: { ...bundledScenario, disruption: 'hall-spill' }, source: 'procedural',
  });
});

test('the endpoint rejects malformed and cross-origin requests and deduplicates live work', async () => {
  assert.equal((await createDirectorHandler({})(request())).status, 503);
  let calls = 0;
  const handler = createDirectorHandler({}, async input => {
    calls++;
    await new Promise(resolve => setTimeout(resolve, 30));
    return { pick: input.preparation.includes('bag') ? 99 : 1 };
  });
  assert.equal((await handler(request(undefined, { Origin: 'https://elsewhere.example' }))).status, 403);
  assert.equal((await handler(request('{invalid'))).status, 400);
  assert.equal((await handler(request('x'.repeat(513)))).status, 413);
  assert.equal((await handler(request({ ...body, preparation: ['bag', 'bag'] }))).status, 400);
  const replies = await Promise.all([handler(request()), handler(request())]);
  assert.equal(calls, 1);
  for (const reply of replies) assert.deepEqual(await reply.json(), { ...bundledScenario, disruption: 'hall-spill' });
  assert.equal((await handler(request({ ...body, preparation: ['bag'] }))).status, 502);
});

test('the two street routes and a dry path leave time after three snoozes', () => {
  const hall = house.entrance;
  const exit = hall.doors.find(door => door.to === 'outside').at;
  for (const door of hall.doors.filter(door => door.to !== 'outside')) {
    const { x, y } = door.arrival;
    const queue = [[x, y]];
    const seen = new Set();
    let dryArrival = false;
    while (queue.length) {
      const [px, py] = queue.pop();
      const k = `${px},${py}`;
      if (seen.has(k) || !canStand(hall, px, py) || inHallSpill(px, py)) continue;
      seen.add(k);
      if (Math.hypot(px - exit.x, py - exit.y) < 10) { dryArrival = true; break; }
      queue.push([px+5,py], [px-5,py], [px,py+5], [px,py-5]);
    }
    assert.ok(dryArrival);
  }
  for (const detour of [false, true]) {
    const course = new SprintCourse(detour);
    let elapsed = 0;
    while (course.distance < course.length) {
      course.advance(16, false);
      elapsed += 16;
    }
    assert.ok(elapsed <= 25_000 && morningDuration(3) - elapsed >= 35_000);
  }
  const run = new Run({ preparation: [], snoozes: 3, director: { scenario: { ...bundledScenario, disruption: 'hall-spill' }, source: 'live' } });
  run.completeSetup('clothes');
  run.completeSetup('spareShoe');
  for (const item of run.requiredItems) run.collect(item);
  run.packNotebook();
  run.complete('brush');
  run.startStreet();
  run.arrive();
  assert.equal(run.result().directorRecap, 'Took the dry route');
});

test('exit requires brushed teeth and each mode checklist; breakfast stays optional', () => {
  for (const mode of ['college-rush', 'exam-panic', 'chaos']) {
    for (const difficulty of ['relaxed', 'standard', 'challenging']) {
      const run = new Run({ preparation: ['bag', 'clothes', 'shoes'], snoozes: 3, options: { mode, difficulty } });
      assert.equal(run.startStreet(), false);
      assert.ok(run.missingRequirements().includes('Brush teeth'));
      run.complete('brush');
      for (const item of run.requiredItems) run.collect(item);
      assert.equal(run.completed('breakfast'), false);
      assert.deepEqual(run.missingRequirements(), []);
      assert.equal(run.startStreet(), true);
      run.arrive();
      assert.equal(run.result().outcome, 'ready');
    }
  }
  const exam = new Run({ preparation: ['bag', 'clothes', 'shoes'], snoozes: 0, options: { mode: 'exam-panic', difficulty: 'standard' } });
  exam.collect('idCard');
  exam.collect('shoes');
  exam.complete('brush');
  assert.deepEqual(exam.missingRequirements(), ['Hall ticket', 'Pens']);
  assert.equal(exam.startStreet(), false);
});

test('the provider gets a compact shortlist and only a legal integer choice is accepted', async mock => {
  const choices = scenarioShortlist(['bag', 'clothes'], () => 0);
  assert.equal(choices.length, 3);
  assert.equal(chooseCandidate({ pick: 4 }, choices), undefined);
  assert.equal(chooseCandidate({ pick: 1, other: true }, choices), undefined);
  assert.equal(chooseCandidate({ pick: 1.5 }, choices), undefined);
  const env = { SNOOPOP_AI_KEY: 'fake-test-key', SNOOPOP_AI_MODEL: 'test-model', SNOOPOP_AI_LOG_USAGE: '1' };
  const log = mock.mock.method(console, 'info', () => {});
  mock.mock.method(globalThis, 'fetch', async (_url, options) => {
    const payload = JSON.parse(options.body);
    assert.equal(payload.max_completion_tokens, 32);
    const prompt = payload.messages.map(message => message.content).join(' ');
    assert.ok(prompt.length < 430);
    assert.ok(prompt.includes('Prepared: bag,clothes'));
    assert.ok(!prompt.includes('Gear clue'));
    return Response.json({ choices: [{ message: { content: '{"pick":2}' } }], usage: { prompt_tokens: 112, completion_tokens: 6 } });
  });
  const response = await createDirectorHandler(env)(request({ ...body, preparation: ['clothes', 'bag'] }));
  assert.deepEqual(await response.json(), { ...bundledScenario, disruption: 'moved-stop' });
  assert.deepEqual(log.mock.calls[0].arguments[1], { input: 112, output: 6 });
});

test('provider errors and quota responses stay generic; the upstream timeout is bounded', async mock => {
  const env = { SNOOPOP_AI_KEY: 'fake-test-key', SNOOPOP_AI_MODEL: 'test-model' };
  let upstream = 401;
  let calls = 0;
  const transport = mock.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return new Response('private upstream diagnostic', { status: upstream, headers: { 'Retry-After': '30' } });
  });
  for (upstream of [400, 401, 403, 500, 503]) {
    const response = await createDirectorHandler(env)(request());
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: 'unavailable' });
  }
  upstream = 429;
  const handler = createDirectorHandler(env);
  const first = await handler(request());
  assert.equal(first.status, 429);
  assert.equal(first.headers.get('Retry-After'), '30');
  const used = calls;
  assert.equal((await handler(request())).status, 429);
  assert.equal(calls, used);
  transport.mock.mockImplementation(async (_url, { signal }) => new Promise((resolve, reject) => {
    const guard = setTimeout(() => resolve(new Response('late')), 2300);
    signal.addEventListener('abort', () => { clearTimeout(guard); reject(signal.reason); }, { once: true });
  }));
  assert.equal((await createDirectorHandler(env)(request())).status, 502);
});

test('the browser falls back to matching cache, then procedural and bundled scenarios', async mock => {
  const store = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  } });
  mock.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  let sent = 0;
  const send = mock.mock.method(globalThis, 'fetch', async () => { sent++; return Response.json(live); });
  const { directMorning } = await import('../src/game/director.ts');
  const liveRequest = directMorning([]);
  assert.equal(directMorning([]), liveRequest);
  assert.equal((await liveRequest).source, 'live');
  assert.equal(sent, 1);
  send.mock.mockImplementation(async () => { sent++; return new Response('bad JSON'); });
  assert.deepEqual(await directMorning([]), { scenario: live, source: 'cached' });
  assert.equal((await directMorning(['bag'])).source, 'procedural');
  send.mock.mockImplementation(async () => { sent++; return new Response('', { status: 429, headers: { 'Retry-After': '30' } }); });
  assert.equal((await directMorning(['clothes'])).source, 'procedural');
  const count = sent;
  mock.mock.method(Math, 'random', () => 1);
  assert.deepEqual(await directMorning(['bag', 'clothes']), { scenario: bundledScenario, source: 'bundled' });
  assert.equal(sent, count);
});
