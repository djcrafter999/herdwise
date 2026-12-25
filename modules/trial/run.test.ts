import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type { Drovers } from './drive.ts';
import { type Bot, onTheField, putAt, startNursery, startRun, team } from './field.ts';
import { nurseryDrovers } from './nursery.ts';

/** Where some entities stand. */
const at = (copy: MapInstance, ids: readonly EntityId[]) =>
  ids.map((id) => {
    const pos = copy.entities.get(id, Position);
    return { x: pos?.x ?? -1, y: pos?.y ?? -1 };
  });

const flockOn = (world: TestWorld, copy: MapInstance) => at(copy, world.server.modules.use('flock').animals(copy));

/** Two dogs look at the field and each take a step, or stand, while `ticks` pass. */
async function drive(world: TestWorld, copy: MapInstance, dogs: readonly Bot[], drovers: Drovers, ticks: number) {
  const [one, two] = at(copy, dogs.map((dog) => dog.self().id as EntityId));
  if (one === undefined || two === undefined) throw new Error('a dog is missing');
  const next = drovers.next([one, two], flockOn(world, copy));
  const sent = dogs.map((dog, i) => dog.intent('core:moveTo', { ...(next[i] ?? one), floor: 0 }));
  await world.advance({ ticks });
  await Promise.all(sent);
}

/** A team of two on its own copy, with the clock running. */
async function onTheClock(world: TestWorld, names: readonly [string, string]) {
  const dogs = await team(world, names);
  const copy = await onTheField(world, dogs[0]);
  expect(await onTheField(world, dogs[1])).toBe(copy);
  await startRun(world, dogs[0]);
  return { dogs, copy };
}

scenario('M1: two dogs pen the Nursery flock by standing and walking only', async (t) => {
  const world = await startNursery(t);
  const { dogs, copy } = await onTheClock(world, ['gyp', 'moss']);
  const trial = world.server.modules.use('trial');
  const drovers = nurseryDrovers(copy.grid);
  /** All are in, or nearly all with half a minute left. */
  const enough = (): boolean => {
    const ticksLeft = (trial.run(copy)?.until ?? copy.tick) - copy.tick;
    return trial.penned(copy) >= (ticksLeft > copy.ticksFor(30_000) ? 12 : 10);
  };
  while (trial.run(copy)?.phase === 'running' && !enough()) await drive(world, copy, dogs, drovers, 5);
  // To any tile beside the pen post that nobody stands on.
  for (const [x, y] of [[31, 24], [31, 23], [32, 23], [31, 25]] as const) if ((await dogs[0].moveTo(x, y)).ok) break;
  expect(await dogs[0].intent('trial:use', {})).toEqual({ ok: true });
  const result = trial.run(copy)?.result;
  expect(result).toMatchObject({ reason: 'pen', total: 12, gatePoints: 60 });
  expect(result?.penned).toBeGreaterThanOrEqual(10);
});

scenario('M1: a team never affects the sheep of another team', async (t) => {
  /** Where the flock of one team goes, with or without a second team that drives its own. */
  const flockOfOne = async (withOthers: boolean) => {
    const world = await startNursery(t);
    const { dogs, copy } = await onTheClock(world, ['gyp', 'moss']);
    const others = withOthers ? await onTheClock(world, ['nell', 'fly']) : undefined;
    // The first team starts again, so that its flock is the same whenever the others came.
    world.server.modules.use('flock').reset(copy);
    putAt(copy, dogs[0], 26, 10);
    putAt(copy, dogs[1], 21, 6);
    const drovers = others === undefined ? undefined : nurseryDrovers(others.copy.grid);
    const seen: string[] = [];
    for (let i = 0; i < 60; i++) {
      if (others === undefined || drovers === undefined) await world.advance({ ticks: 5 });
      else await drive(world, others.copy, others.dogs, drovers, 5);
      seen.push(JSON.stringify(flockOn(world, copy)));
    }
    if (others !== undefined) {
      expect(others.copy).not.toBe(copy);
      // Neither team is even sent the other's sheep.
      const mine = new Set<number>(world.server.modules.use('flock').animals(copy));
      expect(dogs[0].entities().some((e) => mine.has(e.id))).toBe(true);
      for (const dog of others.dogs) expect(dog.entities().filter((e) => mine.has(e.id))).toEqual([]);
    }
    return seen;
  };
  const alone = await flockOfOne(false);
  expect(new Set(alone).size).toBeGreaterThan(10);
  expect(await flockOfOne(true)).toEqual(alone);
});
