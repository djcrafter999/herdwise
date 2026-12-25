import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import { openProject } from '@flagstone-engine/server';
import { Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { type Bot, onTheField, putAt, startNursery, startRun } from '../trial/field.ts';
import { Card } from '../trial/shared.ts';

const game = fileURLToPath(new URL('../..', import.meta.url));

/** The real game with room for fewer animals. */
async function gameWithBudget(stockBudget: number) {
  const { project } = await openProject(game);
  if (project === null) throw new Error('the game is invalid');
  const pairs = project.config.modules as [module: { def: { id: string } }, config: object][];
  const modules = pairs.map(([module, config]) => [module, module.def.id === 'flock' ? { ...config, stockBudget } : config]);
  return { ...project, config: { ...project.config, modules } } as typeof project;
}

/** Walks a dog out of the Nursery Field by the way it came. */
async function walkOut(field: Parameters<typeof putAt>[0], dog: Bot): Promise<void> {
  putAt(field, dog, 2, 25);
  expect(await dog.intent('core:moveTo', { x: 1, y: 25, floor: 0 })).toEqual({ ok: true });
  await dog.waitFor(() => dog.mapId() === 'herdwise:showground', { what: 'the showground', timeoutTicks: 100 });
}

scenario('R37: with room for 30 animals the third Nursery team waits, and gets its sheep when the first leaves', async (t) => {
  // Five ducks and two flocks of twelve are 29.
  const world = await t.startGame(await gameWithBudget(30));
  const flock = world.server.modules.use('flock');
  const [gyp, moss, nell, tess] = [await world.bot('gyp'), await world.bot('moss'), await world.bot('nell'), await world.bot('tess')];
  const first = await onTheField(world, gyp);
  const second = await onTheField(world, moss);
  const third = await onTheField(world, nell);
  const fourth = await onTheField(world, tess);
  const out = () => [first, second, third, fourth].map((copy) => flock.animals(copy).length);
  expect(out()).toEqual([12, 12, 0, 0]);

  await world.advance({ ticks: 2 });
  const phase = () => third.entities.get(nell.self().id as EntityId, Card)?.run?.phase;
  expect(phase()).toBe('queued');
  putAt(third, nell, 5, 24);
  expect(await nell.intent('trial:use', {})).toMatchObject({ ok: false, code: 'not_ready' });

  await walkOut(first, gyp);
  await world.advance({ seconds: 1 });
  // In the order they asked: the fourth waits on.
  expect(out()).toEqual([0, 12, 12, 0]);
  expect(phase()).toBe('waiting');
  expect(await nell.intent('trial:use', {})).toEqual({ ok: true });

  // The first asks again, behind the fourth.
  await onTheField(world, gyp);
  await world.advance({ ticks: 2 });
  expect(out()).toEqual([0, 12, 12, 0]);
  await walkOut(second, moss);
  await world.advance({ seconds: 1 });
  expect(out()).toEqual([0, 0, 12, 12]);
});

scenario('R37: a second after its last dog has left a copy has no animals, and a dog that comes back finds the course as it began', async (t) => {
  const world = await startNursery(t);
  const flock = world.server.modules.use('flock');
  const trial = world.server.modules.use('trial');
  const gyp = await world.bot('gyp');
  const copy = await onTheField(world, gyp);
  const places = () =>
    flock.animals(copy).map((id) => {
      const at = copy.entities.get(id, Position);
      return [at?.x, at?.y];
    });
  const before = places();
  expect(before).toHaveLength(12);
  await startRun(world, gyp);
  expect(trial.run(copy)?.phase).toBe('running');
  await walkOut(copy, gyp);
  await world.advance({ seconds: 1 });
  expect(flock.animals(copy)).toEqual([]);
  expect(trial.run(copy)?.phase).toBe('waiting');
  expect(await onTheField(world, gyp)).toBe(copy);
  expect(places()).toEqual(before);
  await startRun(world, gyp);
  // The bell's three seconds.
  await world.advance({ seconds: 4 });
  expect(trial.run(copy)).toMatchObject({ phase: 'running', total: 12 });
});
