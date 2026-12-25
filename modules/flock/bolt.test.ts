import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { onTheField, putAt, startNursery, startRun, team } from '../trial/field.ts';
import { field } from './field.ts';
import { Animal } from './shared.ts';

const BEAT = 4;
const ROWS = ['################', '#..........#####', '#.S....SS..#D###', '#......SS..#####', '#..........#####', '################'];

scenario('R9: a bolting sheep does not turn back to the flock until its alarm is under 70', async (t) => {
  const f = await field(t, ROWS);
  const [stray] = f.sheep as [EntityId];
  f.flock.setAlarm(f.instance, stray, 100);
  const from = f.at(stray);
  while (f.alarm(stray) >= 70) {
    expect(f.at(stray)).toEqual(from);
    await f.world.advance({ ticks: BEAT });
  }
  await f.world.advance({ ticks: 6 * BEAT });
  expect(f.at(stray).x).toBeGreaterThan(from.x ?? 0);
});

scenario('R9: a bolting sheep takes its second-best step on about one beat in four', async (t) => {
  // Straight ahead is best, so every step to a side is a second choice.
  const lane = '.'.repeat(56);
  const wall = '#'.repeat(62);
  const rows = [wall, ...Array.from({ length: 30 }, () => `#....${lane}#`), wall];
  rows[15] = `#D..S${lane}#`;
  const f = await field(t, rows, { flightDistance: 200, alarmGainNear: 0, alarmGainFar: 0 });
  const [sheep] = f.sheep as [EntityId];
  f.flock.setAlarm(f.instance, sheep, 100);
  let { y } = f.at(sheep);
  let astray = 0;
  for (let i = 0; i < 50; i++) {
    await f.world.advance({ ticks: BEAT });
    const now = f.at(sheep).y;
    if (now !== y) astray += 1;
    y = now;
  }
  expect(astray).toBeGreaterThanOrEqual(5);
  expect(astray).toBeLessThanOrEqual(22);
});

scenario('R9: players see that a sheep bolts, and not its alarm', async (t) => {
  const f = await field(t, ['#######', '#D...S#', '#######']);
  const [sheep] = f.sheep as [EntityId];
  const seen = () => f.dogs[0]?.see(sheep)?.get(Animal);
  await f.world.advance({ ticks: 2 * BEAT });
  expect(seen()).toEqual({ stock: 'test:sheep', gait: 'walk', status: null });
  f.flock.setAlarm(f.instance, sheep, 90);
  await f.world.advance({ ticks: 2 * BEAT });
  expect(seen()).toEqual({ stock: 'test:sheep', gait: 'bolt', status: null });
});

scenario('R9: 3 sheep that bolt for 4 seconds take 12 from the calm, which never goes under 0', async (t) => {
  const world = await startNursery(t);
  const [dog] = await team(world, ['gyp']);
  const copy = await onTheField(world, dog);
  const flock = world.server.modules.use('flock');
  const calm = () => world.server.modules.use('trial').run(copy)?.calm;
  flock.clear(copy);
  putAt(copy, dog, 5, 24);
  const sheep = [24, 26, 28].map((x) => flock.spawn(copy, 'herdwise:sheep', { x, y: 5, floor: 0 }) as EntityId);
  await startRun(world, dog);
  expect(calm()).toBe(100);
  // Kept at full alarm on every beat for 4 seconds.
  const bolt = async (seconds: number) => {
    for (let i = 0; i < (seconds * 20) / BEAT; i++) {
      for (const id of sheep) flock.setAlarm(copy, id, 100);
      await world.advance({ ticks: BEAT });
    }
  };
  await bolt(4);
  for (const id of sheep) flock.setAlarm(copy, id, 0);
  await world.advance({ ticks: BEAT });
  expect(calm()).toBe(88);
  await world.advance({ seconds: 5 });
  expect(calm()).toBe(88);
  await bolt(40);
  expect(calm()).toBe(0);
  expect(world.server.modules.use('trial').run(copy)?.phase).toBe('running');
});
