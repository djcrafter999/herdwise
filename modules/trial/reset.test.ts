import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { onTheField, putAt, startNursery, startRun, team } from './field.ts';

const flockOn = (world: TestWorld, copy: MapInstance) =>
  world.server.modules
    .use('flock')
    .animals(copy)
    .map((id) => {
      const p = copy.entities.get(id, Position);
      return `${p?.x},${p?.y}`;
    });

scenario('R31: running again puts back the flock, the pen, the counts and the dogs', async (t) => {
  const world = await startNursery(t);
  const [gyp, moss] = await team(world, ['gyp', 'moss']);
  const copy = await onTheField(world, gyp);
  const trial = world.server.modules.use('trial');
  const flock = world.server.modules.use('flock');
  const first = flockOn(world, copy);
  await onTheField(world, moss);
  // The flock waits for the clock, however long the team takes.
  await world.advance({ ticks: 200 });
  expect(flockOn(world, copy)).toEqual(first);

  // A run that ends with one sheep in the pen and the others scattered.
  await startRun(world, gyp);
  putAt(copy, moss, 26, 9);
  await world.advance({ ticks: 100 });
  const [sheep] = flock.animals(copy);
  const pos = copy.entities.get(sheep as EntityId, Position);
  if (pos === undefined) throw new Error('no sheep');
  copy.entities.set(sheep as EntityId, Position, { ...pos, x: 37, y: 27 });
  putAt(copy, gyp, 31, 24);
  expect(await gyp.intent('trial:use', {})).toEqual({ ok: true });
  expect(trial.run(copy)).toMatchObject({ phase: 'over', result: { penned: 1, total: 12 } });
  expect(copy.grid.blocksMove(33, 26, 0)).toBe(true);
  expect(flockOn(world, copy)).not.toEqual(first);

  // Only the leader may put the course back.
  putAt(copy, moss, 5, 24);
  expect(await moss.intent('trial:use', {})).toMatchObject({ ok: false, code: 'not_leader' });
  putAt(copy, moss, 20, 20);
  putAt(copy, gyp, 5, 24);
  expect(await gyp.intent('trial:use', {})).toEqual({ ok: true });
  await world.advance({ ticks: 2 });

  expect(flockOn(world, copy)).toEqual(first);
  for (const y of [26, 27]) expect(copy.grid.blocksMove(33, y, 0)).toBe(false);
  for (const y of [24, 25]) expect(copy.grid.blocksMove(8, y, 0)).toBe(true);
  expect(trial.run(copy)).toMatchObject({ phase: 'waiting', until: null, gatePoints: 0, total: 0, result: null });
  expect(trial.penned(copy)).toBe(0);
  // Moss is back in the ring, on the same copy.
  expect(world.server.world.instanceOf(moss.self().id as EntityId)).toBe(copy);
  expect(moss.self().x).toBeLessThanOrEqual(7);
  expect(moss.self().y).toBeGreaterThanOrEqual(22);

  // And it can be run again.
  expect(await gyp.intent('trial:use', {})).toEqual({ ok: true });
  await gyp.waitFor(() => trial.run(copy)?.phase === 'running', { what: 'the second run', timeoutTicks: 100 });
  expect(trial.run(copy)?.total).toBe(12);
});

scenario('R31: a team that waits meets the same flock as one that starts at once', async (t) => {
  const after = async (wait: number): Promise<string[]> => {
    const world = await startNursery(t);
    const [gyp] = await team(world, ['gyp']);
    const copy = await onTheField(world, gyp);
    await world.advance({ ticks: wait });
    await startRun(world, gyp);
    putAt(copy, gyp, 26, 9);
    await world.advance({ ticks: 300 });
    return flockOn(world, copy);
  };
  expect(await after(0)).toEqual(await after(333));
});
