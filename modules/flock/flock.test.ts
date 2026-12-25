import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position, Unsaved } from '@flagstone-engine/sim';
import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from './shared.ts';

const game = fileURLToPath(new URL('../..', import.meta.url));
const NURSERY = 'herdwise:nursery_field';
const RELEASE = { x: 26, y: 6, radius: 3 };

/** Logs a dog in and walks it to its own copy of the Nursery Field. */
async function onTheField(world: TestWorld, name: string) {
  const dog = await world.bot(name);
  expect(await dog.intent('core:moveTo', { x: 22, y: 9, floor: 0 })).toEqual({ ok: true });
  await dog.waitFor(() => dog.mapId() === NURSERY, { what: 'the Nursery Field', timeoutTicks: 400 });
  const copy = world.server.world.instanceOf(dog.self().id as EntityId);
  if (copy === undefined) throw new Error('the dog is in no copy');
  return { dog, copy };
}

const tilesOf = (world: TestWorld, copy: MapInstance) =>
  world.server.modules
    .use('flock')
    .animals(copy)
    .map((id) => {
      const p = copy.entities.get(id, Position);
      return `${p?.x},${p?.y}`;
    });

scenario('a new copy of the field has 12 sheep, each on its own free tile near the release point', async (t) => {
  const world = await t.startGame(game);
  const { copy } = await onTheField(world, 'gyp');
  const sheep = world.server.modules.use('flock').animals(copy);
  expect(sheep).toHaveLength(12);
  expect(new Set(tilesOf(world, copy)).size).toBe(12);
  for (const id of sheep) {
    const p = copy.entities.get(id, Position);
    if (p === undefined) throw new Error('a sheep has no position');
    expect(Math.max(Math.abs(p.x - RELEASE.x), Math.abs(p.y - RELEASE.y))).toBeLessThanOrEqual(RELEASE.radius);
    expect(copy.grid.blocksMove(p.x, p.y, p.floor)).toBe(false);
    expect(copy.entities.has(id, Unsaved)).toBe(true);
  }
});

scenario('the shared copy made at boot has no animals', async (t) => {
  const world = await t.startGame(game);
  const shared = world.server.world.instance(NURSERY as never, 'shared');
  if (shared === undefined) throw new Error('no shared copy');
  expect(world.server.modules.use('flock').animals(shared)).toEqual([]);
});

scenario('R31: two copies made with the same seed place the sheep on the same tiles', async (t) => {
  const world = await t.startGame(game);
  const a = await onTheField(world, 'gyp');
  const b = await onTheField(world, 'moss');
  expect(b.copy).not.toBe(a.copy);
  expect(tilesOf(world, b.copy)).toEqual(tilesOf(world, a.copy));
});

scenario('a dog cannot step onto a sheep', async (t) => {
  const world = await t.startGame(game);
  const { dog, copy } = await onTheField(world, 'gyp');
  // The southernmost sheep, with nothing but grass below it.
  const south = world.server.modules
    .use('flock')
    .animals(copy)
    .map((id) => ({ id, p: copy.entities.get(id, Position) }))
    .reduce((a, b) => ((b.p?.y ?? 0) > (a.p?.y ?? 0) ? b : a));
  if (south.p === undefined) throw new Error('no sheep');
  const { x, y } = south.p;
  expect(copy.isOccupied(x, y, 0)).toBe(true);
  expect(await dog.moveTo(x, y + 1)).toEqual({ ok: true });
  expect(await dog.intent('core:step', { dir: 'north' })).toMatchObject({ ok: false, code: 'occupied' });
  expect(dog.self()).toMatchObject({ x, y: y + 1 });
});
