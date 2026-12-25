import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import { type ScenarioContext, scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { onTheField, putAt, startNursery, startRun, team } from './field.ts';

/** A run on Tarn Fell with one dog, and sheep of the test's own in place of the flock. */
async function fell(t: ScenarioContext, places: readonly { x: number; y: number }[]) {
  const world = await startNursery(t);
  const [dog] = await team(world, ['gyp']);
  const copy = await onTheField(world, dog, 'tarnFell');
  const flock = world.server.modules.use('flock');
  const trial = world.server.modules.use('trial');
  flock.clear(copy);
  const sheep = places.map((at) => flock.spawn(copy, 'herdwise:sheep', { ...at, floor: 0 }) as EntityId);
  await startRun(world, dog, 'tarnFell');
  const at = (id: EntityId) => copy.entities.get(id, Position);
  const move = (id: EntityId, x: number, y: number): void => {
    const pos = at(id);
    if (pos !== undefined) copy.entities.set(id, Position, { ...pos, x, y });
  };
  const until = (check: () => boolean, what: string) => dog.waitFor(check, { what, timeoutTicks: 200 });
  return { world, dog, copy, flock, sheep, at, move, until, points: () => trial.run(copy)?.gatePoints };
}

scenario('R15: the bridge on Tarn Fell is gate 2', async (t) => {
  const f = await fell(t, [{ x: 26, y: 24 }]);
  const [ewe] = f.sheep as [EntityId];
  const events = () => f.dog.events().filter((e) => e.name === 'trial:gatePassed').map((e) => e.data);
  putAt(f.copy, f.dog, 26, 21);
  await f.until(() => (f.at(ewe)?.y ?? 0) >= 27, 'the ewe to cross the beck');
  expect(f.points()).toBe(5);
  await f.world.advance({ ticks: 1 });
  expect(events()).toEqual([{ entity: ewe, gate: 2, points: 5 }]);
});

scenario('R15: a sheep that goes through gate 3 first has forfeited gate 2', async (t) => {
  const f = await fell(t, [{ x: 38, y: 34 }]);
  const [ewe] = f.sheep as [EntityId];
  putAt(f.copy, f.dog, 38, 31);
  await f.until(() => (f.at(ewe)?.y ?? 0) >= 36, 'the ewe to go through gate 3');
  expect(f.points()).toBe(5);
  await f.world.advance({ ticks: 1 });
  const told = (name: string) => f.dog.events().filter((e) => e.name === name).map((e) => e.data);
  expect(told('trial:gateMissed')).toEqual([{ entity: ewe, gate: 1 }, { entity: ewe, gate: 2 }]);
  f.move(ewe, 26, 24);
  putAt(f.copy, f.dog, 26, 21);
  await f.until(() => (f.at(ewe)?.y ?? 0) >= 27, 'the ewe to cross the beck');
  expect(f.points()).toBe(5);
});

scenario('A gate is cleared by the last of a group, not by the first', async (t) => {
  const f = await fell(t, [{ x: 26, y: 24 }, { x: 27, y: 24 }]);
  putAt(f.copy, f.dog, 26, 22);
  await f.until(() => f.points() === 10, 'both ewes to cross the beck');
  await f.world.advance({ ticks: 1 });
  const names = f.dog.events().map((e) => e.name).filter((name) => name === 'trial:gatePassed' || name === 'trial:gateCleared');
  expect(names).toEqual(['trial:gatePassed', 'trial:gatePassed', 'trial:gateCleared']);
});

scenario('Tarn Fell has 12 sheep by the tarn, and dogs can walk all of it', async (t) => {
  const world = await startNursery(t);
  const [dog] = await team(world, ['gyp']);
  const copy = await onTheField(world, dog, 'tarnFell');
  expect(world.server.modules.use('flock').animals(copy)).toHaveLength(12);
  await startRun(world, dog, 'tarnFell');
  expect(await dog.moveTo(20, 18)).toEqual({ ok: true });
  expect(await dog.moveTo(26, 5)).toEqual({ ok: true });
  expect(await dog.moveTo(60, 45)).toEqual({ ok: true });
});
