import type { EntityId } from '@flagstone-engine/schema';
import { type ScenarioContext, scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { at, drive, onTheClock, shutPen } from '../trial/bots.ts';
import { tarnFellDrovers } from '../trial/drovers.ts';
import { startNursery } from '../trial/field.ts';

/** Two dogs work Tarn Fell the same way as in tarn-fell-run.test.ts. Returns the result, and every animal's tile on every beat. */
async function work(t: ScenarioContext, { fullCards }: { readonly fullCards: boolean }) {
  const world = await startNursery(t);
  const { dogs, copy } = await onTheClock(world, ['gyp', 'moss'], 'tarnFell');
  const { flock, show, trial } = {
    flock: world.server.modules.use('flock'),
    show: world.server.modules.use('show'),
    trial: world.server.modules.use('trial'),
  };
  const all = [...(world.server.world.project.content.get('card_entries')?.keys() ?? [])];
  const ids = dogs.map((dog) => dog.self().id as EntityId);
  if (fullCards) for (const id of ids) for (const entry of all) expect(show.grant(id, entry)).toBe(true);
  const before = ids.map((id) => show.card(id).entries.length);
  const drovers = tarnFellDrovers(copy.grid);
  const run = () => trial.run(copy);
  const trace: string[] = [];
  while (run()?.phase === 'running' && trial.penned(copy) + (run()?.lost ?? 0) < 12) {
    await drive(world, copy, dogs, drovers);
    trace.push(at(copy, flock.animals(copy)).map(({ x, y }) => `${x},${y}`).join(' '));
  }
  if (run()?.phase === 'running') await shutPen(dogs[0], [[55, 42], [55, 41], [56, 41], [55, 43]]);
  return { before, all: all.length, trace, result: run()?.result };
}

scenario('R36: a team with everything on its cards gets the same run as one with only the Nursery', async (t) => {
  const fresh = await work(t, { fullCards: false });
  const full = await work(t, { fullCards: true });
  expect(fresh.before).toEqual([1, 1]);
  expect(full.before).toEqual([full.all, full.all]);
  expect(full.all).toBeGreaterThanOrEqual(8);
  expect(fresh.trace.length).toBeGreaterThan(100);
  expect(full.trace).toEqual(fresh.trace);
  expect(full.result).toEqual(fresh.result);
}, 120_000);
