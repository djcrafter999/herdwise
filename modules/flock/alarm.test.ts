import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { onTheField, putAt, startNursery, startRun, team } from '../trial/field.ts';
import { field } from './field.ts';
import { Animal } from './shared.ts';

const BEAT = 4;

scenario('R7: alarm rises by 3 a beat with a dog 2 tiles away and by 1 with one 5 tiles away', async (t) => {
  // The sheep has its back to a wall, so the dog stays as near as it is.
  for (const [row, gain] of [
    ['#D.S#', 3],
    ['#D....S#', 1],
  ] as const) {
    const wall = '#'.repeat(row.length);
    const f = await field(t, [wall, row, wall]);
    await f.world.advance({ ticks: BEAT });
    const before = f.alarm(f.sheep[0]);
    for (let i = 1; i <= 5; i++) {
      await f.world.advance({ ticks: BEAT });
      expect(f.alarm(f.sheep[0]), row).toBe(before + i * gain);
    }
    await f.world.advance({ ticks: 100 * BEAT });
    expect(f.alarm(f.sheep[0]), row).toBe(100);
  }
});

scenario('R7: alarm falls by 2 a beat with no dog near, or none in sight, and never below 0', async (t) => {
  for (const row of ['#D.....S#', '#D#S#']) {
    const wall = '#'.repeat(row.length);
    const f = await field(t, [wall, row, wall]);
    f.flock.setAlarm(f.instance, f.sheep[0] as EntityId, 50);
    await f.world.advance({ ticks: BEAT });
    const before = f.alarm(f.sheep[0]);
    expect(before).toBeGreaterThan(40);
    await f.world.advance({ ticks: 5 * BEAT });
    expect(f.alarm(f.sheep[0]), row).toBe(before - 10);
    await f.world.advance({ ticks: 50 * BEAT });
    expect(f.alarm(f.sheep[0]), row).toBe(0);
  }
});

scenario('R7: every dog near adds its own alarm', async (t) => {
  const f = await field(t, ['#######', '#D.S.D#', '#######']);
  await f.world.advance({ ticks: BEAT });
  const before = f.alarm(f.sheep[0]);
  await f.world.advance({ ticks: BEAT });
  expect(f.alarm(f.sheep[0])).toBe(before + 6);
});

scenario('R8: in 30 beats a sheep walks 10 tiles at alarm 10, trots 15 at 40 and bolts 30 at 80', async (t) => {
  for (const [alarm, gait, tiles] of [
    [10, 'walk', 10],
    [40, 'trot', 15],
    [80, 'bolt', 30],
  ] as const) {
    const lane = `#D...S${'.'.repeat(45)}#`;
    const wall = '#'.repeat(lane.length);
    // A dog that is felt from everywhere and alarms nobody, so that the sheep keeps going at one alarm.
    const f = await field(t, [wall, lane, wall], { flightDistance: 100, alarmGainNear: 0, alarmGainFar: 0 });
    const [sheep] = f.sheep as [EntityId];
    f.flock.setAlarm(f.instance, sheep, alarm);
    await f.world.advance({ ticks: 6 * BEAT });
    const from = f.at(sheep).x ?? 0;
    await f.world.advance({ ticks: 30 * BEAT });
    expect((f.at(sheep).x ?? 0) - from, gait).toBe(tiles);
    expect(f.instance.entities.get(sheep, Animal)?.gait).toBe(gait);
    expect(f.alarm(sheep)).toBe(alarm);
  }
});

scenario('R16: alarm falls twice as fast on a pen tile', async (t) => {
  const world = await startNursery(t);
  const [dog] = await team(world, ['gyp']);
  const copy = await onTheField(world, dog);
  const flock = world.server.modules.use('flock');
  flock.clear(copy);
  putAt(copy, dog, 5, 24);
  // One in the pen and one outside it, both out of the dog's reach.
  const inside = flock.spawn(copy, 'herdwise:sheep', { x: 37, y: 27, floor: 0 }) as EntityId;
  const outside = flock.spawn(copy, 'herdwise:sheep', { x: 20, y: 5, floor: 0 }) as EntityId;
  await startRun(world, dog);
  for (const id of [inside, outside]) flock.setAlarm(copy, id, 90);
  await world.advance({ ticks: BEAT });
  const before = [flock.alarm(copy, inside), flock.alarm(copy, outside)] as const;
  await world.advance({ ticks: 5 * BEAT });
  expect(before[0] - flock.alarm(copy, inside)).toBe(20);
  expect(before[1] - flock.alarm(copy, outside)).toBe(10);
});
