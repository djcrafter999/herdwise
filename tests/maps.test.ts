import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { startRun } from '../modules/trial/field.ts';

const game = fileURLToPath(new URL('..', import.meta.url));

const SHOWGROUND = 'herdwise:showground';
const NURSERY = 'herdwise:nursery_field';

type Bot = Awaited<ReturnType<TestWorld['bot']>>;

/** Walks a dog onto a portal and waits until it stands on the other map. */
async function takePortal(dog: Bot, x: number, y: number, to: string): Promise<void> {
  expect(await dog.intent('core:moveTo', { x, y, floor: 0 })).toEqual({ ok: true });
  await dog.waitFor(() => dog.mapId() === to, { what: to, timeoutTicks: 400 });
}

const copyOf = (world: TestWorld, dog: Bot) => world.server.world.instanceOf(dog.self().id as EntityId);

scenario('a dog walks from the showground to the Nursery Field and back', async (t) => {
  const world = await t.startGame(game);
  const dog = await world.bot('gyp');
  expect(dog.mapId()).toBe(SHOWGROUND);
  await takePortal(dog, 36, 38, NURSERY);
  expect(dog.self()).toMatchObject({ x: 4, y: 24 });
  await takePortal(dog, 1, 25, SHOWGROUND);
  expect(dog.self()).toMatchObject({ x: 36, y: 35 });
});

scenario('a dog can walk from the ring through the gate to the release point, and into the pen', async (t) => {
  const world = await t.startGame(game);
  const dog = await world.bot('gyp');
  await takePortal(dog, 36, 38, NURSERY);
  await startRun(world, dog);
  expect(await dog.moveTo(26, 6)).toEqual({ ok: true });
  expect(await dog.moveTo(36, 26)).toEqual({ ok: true });
});

scenario('a team shares one copy of the Nursery Field, and another team gets its own', async (t) => {
  const world = await t.startGame(game);
  const gyp = await world.bot('gyp');
  const moss = await world.bot('moss');
  const fly = await world.bot('fly');
  expect(await gyp.intent('parties:invite', { name: 'moss' })).toEqual({ ok: true });
  await world.advance({ ticks: 1 });
  expect(await moss.intent('parties:answer', { entity: gyp.self().id, accept: true })).toEqual({ ok: true });

  // One at a time, so that nobody stands in another's way at the portal.
  for (const dog of [gyp, moss, fly]) await takePortal(dog, 36, 38, NURSERY);

  const team = copyOf(world, gyp);
  expect(team).toBeDefined();
  expect(copyOf(world, moss)).toBe(team);
  expect(copyOf(world, fly)).toBeDefined();
  expect(copyOf(world, fly)).not.toBe(team);
  // Nor does the other team see them.
  expect(fly.entities().some((e) => e.name === 'gyp' || e.name === 'moss')).toBe(false);
});

scenario('from the arrival gate a dog can walk to every part of the showground, and shut gates stay shut', async (t) => {
  const world = await t.startGame(game);
  const dog = await world.bot('gyp');
  expect(dog.self()).toMatchObject({ x: 28, y: 35 });
  // The tea tent, the paddock, the main board, the commentary box and the gate of a course that isn't built yet.
  for (const [x, y] of [[21, 33], [14, 28], [28, 18], [39, 15], [28, 2]] as const) expect(await dog.moveTo(x, y)).toEqual({ ok: true });
  expect((await dog.moveTo(28, 1)).ok).toBe(false);
  expect(dog.mapId()).toBe(SHOWGROUND);
});
