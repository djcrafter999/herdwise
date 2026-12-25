import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import { type ScenarioContext, scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { driveHome, onTheClock, shutPen } from './bots.ts';
import { droveRoadDrovers } from './drovers.ts';
import { onTheField, putAt, startNursery, startRun, team } from './field.ts';

/** A run on the Drove Road with one dog, and one sheep of the test's own in place of the flock. */
async function road(t: ScenarioContext, place: { readonly x: number; readonly y: number }) {
  const world = await startNursery(t);
  const [dog] = await team(world, ['gyp']);
  const copy = await onTheField(world, dog, 'droveRoad');
  const flock = world.server.modules.use('flock');
  const trial = world.server.modules.use('trial');
  flock.clear(copy);
  const ewe = flock.spawn(copy, 'herdwise:sheep', { ...place, floor: 0 }) as EntityId;
  await startRun(world, dog, 'droveRoad');
  return { world, dog, copy, ewe, at: () => copy.entities.get(ewe, Position), run: () => trial.run(copy) };
}

scenario('R19: a sheep driven through a gap in the wall of the Drove Road and over the moor is lost', async (t) => {
  const f = await road(t, { x: 31, y: 18 });
  // The dog stays below it, up through the gap and to the far end of the moor.
  for (let beat = 0; beat < 200 && f.run()?.lost === 0; beat++) {
    const ewe = f.at();
    if (ewe !== undefined) putAt(f.copy, f.dog, ewe.x, Math.min(22, ewe.y + 3));
    await f.world.advance({ ticks: 4 });
  }
  expect(f.run()).toMatchObject({ lost: 1, strays: 1 });
  expect(f.at()).toBeUndefined();
});

scenario('R15: a sheep that goes through gate 4 without the bridge has forfeited gate 3', async (t) => {
  const f = await road(t, { x: 81, y: 20 });
  putAt(f.copy, f.dog, 78, 20);
  await f.dog.waitFor(() => (f.at()?.x ?? 0) >= 83, { what: 'the ewe to go through gate 4', timeoutTicks: 200 });
  await f.world.advance({ ticks: 1 });
  expect(f.run()?.gatePoints).toBe(5);
  const missed = f.dog.events().filter((e) => e.name === 'trial:gateMissed').map((e) => e.data);
  expect(missed).toEqual([1, 2, 3].map((gate) => ({ entity: f.ewe, gate })));
  // Back over the bridge the right way: too late.
  f.copy.entities.set(f.ewe, Position, { x: 63, y: 20, floor: 0, facing: 'east' });
  putAt(f.copy, f.dog, 60, 20);
  await f.dog.waitFor(() => (f.at()?.x ?? 0) >= 66 && (f.at()?.x ?? 0) < 80, { what: 'the ewe to cross the bridge', timeoutTicks: 200 });
  expect(f.run()?.gatePoints).toBe(5);
});

scenario('Three dogs bring the flock along the Drove Road to the pen and earn a rosette', async (t) => {
  const world = await startNursery(t);
  const { dogs, copy } = await onTheClock(world, ['gyp', 'moss', 'nell'], 'droveRoad');
  const trial = world.server.modules.use('trial');
  expect(world.server.modules.use('flock').animals(copy)).toHaveLength(20);
  await driveHome(world, copy, dogs, droveRoadDrovers(copy.grid));
  await shutPen(dogs[0], [[84, 18], [84, 19], [85, 19]]);
  const result = trial.run(copy)?.result;
  expect(result).toMatchObject({ reason: 'pen', total: 20 });
  expect(result?.penned).toBeGreaterThanOrEqual(10);
  expect(['white', 'blue', 'red']).toContain(result?.rosette);
}, 180_000);
