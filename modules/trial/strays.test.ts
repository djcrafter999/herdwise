import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { course } from './ascii.ts';
import { type Astray, largestGroup, newStrays } from './strays.ts';

const RULE = { distance: 10, seconds: 5, back: 4, gap: 3 };

/** Sheep that stand where they are put. */
const STILL = { stock: { cohesionWeight: 0 } };
const FIELD = ['##############################', '#SSS.........................#', '#SSS.........................#', '##############################'];

scenario('R18: a sheep 12 tiles from the flock for 6 seconds is one stray, and counts again only after it was back', async (t) => {
  const f = await course(t, FIELD, STILL);
  const stray = f.sheep[2] as EntityId;
  const strays = () => f.run()?.strays;
  f.put(stray, 14, 1);
  await f.world.advance({ seconds: 4 });
  expect(strays()).toBe(0);
  await f.world.advance({ seconds: 2 });
  expect(strays()).toBe(1);
  expect(f.dog.events().filter((e) => e.name === 'trial:strayed').map((e) => e.data)).toEqual([{ entity: stray, strays: 1 }]);
  await f.world.advance({ seconds: 20 });
  expect(strays()).toBe(1);
  // Nearer, but not within 4 tiles: it is still the same stray.
  f.put(stray, 8, 1);
  await f.world.advance({ seconds: 2 });
  f.put(stray, 14, 1);
  await f.world.advance({ seconds: 8 });
  expect(strays()).toBe(1);
  // Back with the flock, and off again.
  f.put(stray, 4, 1);
  await f.world.advance({ seconds: 2 });
  f.put(stray, 14, 1);
  await f.world.advance({ seconds: 7 });
  expect(strays()).toBe(2);
});

scenario('R18: 4 seconds away are not enough, however often', async (t) => {
  const f = await course(t, FIELD, STILL);
  const stray = f.sheep[2] as EntityId;
  for (let i = 0; i < 3; i++) {
    f.put(stray, 14, 1);
    await f.world.advance({ seconds: 4 });
    f.put(stray, 8, 1);
    await f.world.advance({ seconds: 2 });
  }
  expect(f.run()?.strays).toBe(0);
});

test('R18: a group is joined by gaps of 3 tiles, and strays are measured from the middle of the largest', () => {
  const row = (...xs: number[]) => xs.map((x) => ({ x, y: 0 }));
  expect(largestGroup(row(0, 3, 6, 10, 20, 21), 3)).toEqual(row(0, 3, 6));
  expect(largestGroup([], 3)).toEqual([]);
  // The middle of 0, 3 and 6 is 3: the animal at 13 is 10 away, the one at 14 more.
  const animals = new Map(row(0, 3, 6, 13, 24).map((at) => [at.x, at]));
  const known = new Map<number, Astray>();
  const seen = Array.from({ length: 7 }, (_, second) => newStrays(animals, known, second, RULE));
  expect(seen).toEqual([[], [], [], [], [], [24], []]);
});

scenario('R19: a sheep on an escape tile leaves the course, counts as lost and as one stray, and the run goes on', async (t) => {
  const f = await course(t, [
    '####################',
    '#S.PP#........S...E#',
    '#Op#####...D.......#',
    '####################',
  ], STILL);
  const [penned, walker] = f.sheep as [EntityId, EntityId];
  // The dog is behind the sheep, which walks east until it is gone.
  for (let i = 0; i < 40 && f.at(walker) !== undefined; i++) {
    const at = f.at(walker);
    if (at !== undefined && at.x < 17) f.flock.setAlarm(f.copy, walker, 0);
    await f.dog.moveTo(Math.min((at?.x ?? 0) - 2, 16), 1);
    await f.world.advance({ ticks: 6 });
  }
  expect(f.at(walker)).toBeUndefined();
  expect(f.flock.animals(f.copy)).toEqual([penned]);
  expect(f.run()).toMatchObject({ phase: 'running', lost: 1, strays: 1, total: 2 });
  await f.world.advance({ ticks: 1 });
  expect(f.dog.events().find((e) => e.name === 'trial:lost')?.data).toEqual({ entity: walker, lost: 1 });
});

scenario('R19: a sheep that was counted as a stray and is then lost is still one stray; the pen can be closed after it', async (t) => {
  const f = await course(t, [
    '##############################',
    '#SS...S.....................E#',
    '#D.OpPP#######################',
    '##############################',
  ], { stock: { cohesionWeight: 0, flightDistance: 1 } });
  const stray = f.sheep[2] as EntityId;
  f.put(f.sheep[0] as EntityId, 5, 2);
  f.put(stray, 20, 1);
  await f.world.advance({ seconds: 7 });
  expect(f.run()).toMatchObject({ strays: 1, lost: 0 });
  f.put(stray, 28, 1);
  expect(f.run()).toMatchObject({ strays: 1, lost: 1 });
  expect(await f.dog.moveTo(2, 2)).toEqual({ ok: true });
  expect(await f.dog.intent('trial:use', {})).toEqual({ ok: true });
  expect(f.run()).toMatchObject({ phase: 'over', result: { reason: 'pen', penned: 1, total: 3 } });
});
