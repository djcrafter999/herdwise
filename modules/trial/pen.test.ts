import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import { type ScenarioContext, scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { onTheField, putAt, startNursery, startRun, team } from './field.ts';

/** A run on the Nursery Field with one dog, and one sheep in place of the flock. */
async function oneSheep(t: ScenarioContext, sheep: { x: number; y: number }, dogAt: { x: number; y: number }) {
  const world = await startNursery(t);
  const [dog] = await team(world, ['gyp']);
  const copy = await onTheField(world, dog);
  const flock = world.server.modules.use('flock');
  const trial = world.server.modules.use('trial');
  flock.clear(copy);
  putAt(copy, dog, 5, 24);
  // The sheep must be there before the clock starts, or the run doesn't follow it.
  const id = flock.spawn(copy, 'herdwise:sheep', { ...sheep, floor: 0 }) as EntityId;
  await startRun(world, dog);
  putAt(copy, dog, dogAt.x, dogAt.y);
  const at = () => {
    const p = copy.entities.get(id, Position);
    return { x: p?.x ?? -1, y: p?.y ?? -1 };
  };
  const until = (check: () => boolean, what: string) => dog.waitFor(check, { what, timeoutTicks: 200 });
  return { world, dog, copy, trial, at, until, points: () => trial.run(copy)?.gatePoints };
}

scenario('R15: a sheep scores 5 through the gate the right way, none the wrong way, and none twice', async (t) => {
  // South of the gate, with the dog south of it: it goes north, the wrong way.
  const f = await oneSheep(t, { x: 22, y: 16 }, { x: 22, y: 19 });
  await f.until(() => f.at().y < 15, 'the sheep to go north');
  expect(f.points()).toBe(0);
  // The dog goes round to the north: the right way.
  putAt(f.copy, f.dog, 22, 11);
  await f.until(() => f.at().y > 15, 'the sheep to go south');
  expect(f.points()).toBe(5);
  // North and south again: nothing more.
  putAt(f.copy, f.dog, 22, 19);
  await f.until(() => f.at().y < 15, 'the sheep to go north again');
  putAt(f.copy, f.dog, 22, 11);
  await f.until(() => f.at().y > 15, 'the sheep to go south again');
  expect(f.points()).toBe(5);
});

scenario('R15: a sheep that turns round inside the gate scores nothing', async (t) => {
  const f = await oneSheep(t, { x: 22, y: 16 }, { x: 22, y: 19 });
  await f.until(() => f.at().y === 15, 'the sheep to be in the gate');
  putAt(f.copy, f.dog, 22, 12);
  await f.until(() => f.at().y > 15, 'the sheep to go back south');
  expect(f.points()).toBe(0);
});

scenario('R16: the pen cannot be closed empty; closing it ends the run and shuts the mouth', async (t) => {
  const empty = await oneSheep(t, { x: 26, y: 6 }, { x: 31, y: 24 });
  expect(await empty.dog.intent('trial:use', {})).toMatchObject({ ok: false, code: 'pen_empty' });
  expect(empty.trial.run(empty.copy)?.phase).toBe('running');

  const f = await oneSheep(t, { x: 37, y: 27 }, { x: 31, y: 24 });
  expect(f.copy.grid.blocksMove(33, 26, 0)).toBe(false);
  expect(await f.dog.intent('trial:use', {})).toEqual({ ok: true });
  for (const y of [26, 27]) expect(f.copy.grid.blocksMove(33, y, 0)).toBe(true);
  expect(f.trial.run(f.copy)).toMatchObject({ phase: 'over', result: { reason: 'pen', penned: 1, total: 1 } });
  expect(f.trial.run(f.copy)?.result?.secondsLeft).toBeGreaterThan(230);
  expect(await f.dog.intent('trial:use', {})).toMatchObject({ ok: false, code: 'not_running' });
});

scenario('R16: a sheep in the pen counts once, and not after it walks out', async (t) => {
  const f = await oneSheep(t, { x: 35, y: 26 }, { x: 31, y: 24 });
  expect(f.trial.penned(f.copy)).toBe(1);
  await f.world.advance({ ticks: 40 });
  expect(f.trial.penned(f.copy)).toBe(1);
  // The dog comes round behind it and drives it out of the mouth.
  putAt(f.copy, f.dog, 38, 26);
  await f.until(() => f.at().x < 34, 'the sheep to leave the pen');
  expect(f.trial.penned(f.copy)).toBe(0);
});
