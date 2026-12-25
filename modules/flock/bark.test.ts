import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { putAt, startNursery } from '../trial/field.ts';
import { field } from './field.ts';

const BEAT = 4;

scenario('R10: a sheep 4 tiles from a bark gains 40 alarm and runs from it; one behind a wall does neither', async (t) => {
  const f = await field(t, [
    '####################',
    '#..S#..............#',
    '#...#..............#',
    '#...#D...S.........#',
    '#...#..............#',
    '####################',
  ]);
  const [behind, near] = f.sheep as [EntityId, EntityId];
  await f.world.advance({ ticks: BEAT });
  const before = f.alarm(near);
  expect(await f.dogs[0]?.intent('flock:bark', {})).toEqual({ ok: true });
  // The dog adds its own 1 a beat while the sheep is near.
  expect(f.alarm(near) - before).toBeGreaterThanOrEqual(40);
  expect(f.alarm(near) - before).toBeLessThanOrEqual(42);
  expect(f.alarm(behind)).toBe(0);
  await f.world.advance({ ticks: 6 * BEAT });
  expect(f.at(near).x).toBeGreaterThanOrEqual(11);
  expect(f.at(behind)).toEqual({ x: 3, y: 1 });
  expect(f.alarm(behind)).toBe(0);
});

scenario('R10: the push of a bark lasts 5 beats and reaches 6 tiles', async (t) => {
  // Farther off than a dog is felt, so that only the bark moves it. It trots: a step on the first, third and fifth beat.
  const f = await field(t, ['######################', '#D.....S.............#', '######################']);
  const [sheep] = f.sheep as [EntityId];
  expect(await f.dogs[0]?.intent('flock:bark', {})).toEqual({ ok: true });
  await f.world.advance({ ticks: 5 * BEAT + 6 });
  expect(f.at(sheep).x).toBe(10);
  await f.world.advance({ ticks: 20 * BEAT });
  expect(f.at(sheep).x).toBe(10);

  const far = await field(t, ['######################', '#D......S............#', '######################']);
  expect(await far.dogs[0]?.intent('flock:bark', {})).toEqual({ ok: true });
  expect(far.alarm(far.sheep[0])).toBe(0);
  await far.world.advance({ ticks: 10 * BEAT });
  expect(far.at(far.sheep[0])).toEqual({ x: 8, y: 1 });
});

scenario('R11: a second bark inside 8 seconds is refused and does nothing', async (t) => {
  const f = await field(t, ['########', '#D....S#', '########']);
  const [dog] = f.dogs;
  const [sheep] = f.sheep as [EntityId];
  const barks = () => dog?.events().filter((e) => e.name === 'flock:barked').length;
  const bark = () => dog?.intent('flock:bark', {});
  const began = f.world.tick;
  expect(await bark()).toEqual({ ok: true });
  await f.world.advance({ ticks: 20 });
  const alarm = f.alarm(sheep);
  expect(await bark()).toMatchObject({ ok: false, code: 'cooldown' });
  expect(f.alarm(sheep) - alarm).toBeLessThan(5);
  expect(barks()).toBe(1);
  await f.world.advance({ ticks: began + 155 - f.world.tick });
  expect(await bark()).toMatchObject({ ok: false, code: 'cooldown' });
  await f.world.advance({ ticks: 10 });
  expect(await bark()).toEqual({ ok: true });
  await f.world.advance({ ticks: 1 });
  expect(barks()).toBe(2);
});

scenario('A bark is refused where there is no flock, and a flock that waits for the clock hears none', async (t) => {
  const world = await startNursery(t);
  const dog = await world.bot('gyp');
  expect(await dog.intent('flock:bark', {})).toMatchObject({ ok: false, code: 'not_here' });
  expect(await dog.intent('core:moveTo', { x: 36, y: 38, floor: 0 })).toEqual({ ok: true });
  await dog.waitFor(() => dog.mapId() === 'herdwise:nursery_field', { what: 'the field', timeoutTicks: 400 });
  const copy = world.server.world.instanceOf(dog.self().id as EntityId);
  if (copy === undefined) throw new Error('no copy');
  putAt(copy, dog, 26, 12);
  expect(await dog.intent('flock:bark', {})).toEqual({ ok: true });
  const flock = world.server.modules.use('flock');
  for (const id of flock.animals(copy)) expect(flock.alarm(copy, id)).toBe(0);
});
