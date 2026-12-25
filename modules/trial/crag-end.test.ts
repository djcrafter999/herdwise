import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { driveHome, onTheClock, shutPen } from './bots.ts';
import { cragEndDrovers } from './drovers.ts';
import { onTheField, startNursery, startRun, team } from './field.ts';

scenario('A dog can reach the back of every crag ledge on Crag End, up through the three gates', async (t) => {
  const world = await startNursery(t);
  const [dog] = await team(world, ['gyp']);
  const copy = await onTheField(world, dog, 'cragEnd');
  world.server.modules.use('flock').clear(copy);
  await startRun(world, dog, 'cragEnd');
  // The far corners of each ledge, from the way in.
  for (const [x, y] of [[15, 29], [15, 31], [42, 21], [42, 23], [10, 6], [10, 8]] as const) {
    expect(await dog.moveTo(x, y)).toEqual({ ok: true });
    expect(copy.entities.get(dog.self().id as EntityId, Position)).toMatchObject({ x, y });
  }
});

scenario('Two dogs bring the goats of Crag End down to the pen, a few at a time, and earn a rosette', async (t) => {
  const world = await startNursery(t);
  const { dogs, copy } = await onTheClock(world, ['gyp', 'moss'], 'cragEnd');
  const trial = world.server.modules.use('trial');
  expect(world.server.modules.use('flock').animals(copy)).toHaveLength(10);
  await driveHome(world, copy, dogs, cragEndDrovers(copy.grid));
  await shutPen(dogs[0], [[37, 39], [37, 38], [36, 38], [35, 38], [35, 39]]);
  const result = trial.run(copy)?.result;
  expect(result?.penned).toBeGreaterThanOrEqual(5);
  expect(['white', 'blue', 'red']).toContain(result?.rosette);
}, 180_000);
