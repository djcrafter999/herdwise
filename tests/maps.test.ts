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

scenario('from the arrival gate a dog can walk to every part of the showground', async (t) => {
  const world = await t.startGame(game);
  const dog = await world.bot('gyp');
  expect(dog.self()).toMatchObject({ x: 28, y: 35 });
  // The tea tent, the paddock, the main board, the commentary box and the way to the gate farthest off.
  for (const [x, y] of [[21, 33], [14, 28], [28, 18], [39, 15], [28, 2]] as const) expect(await dog.moveTo(x, y)).toEqual({ ok: true });
  expect(dog.mapId()).toBe(SHOWGROUND);
});

/** Every course, by its gate on the showground, the tile where a dog arrives, and the row of the way back in the west wall. */
const GATES = [
  { map: 'herdwise:nursery_field', gate: [36, 38], arrives: [4, 24], back: 25 },
  { map: 'herdwise:tarn_fell', gate: [54, 22], arrives: [4, 41], back: 43 },
  { map: 'herdwise:drove_road', gate: [54, 10], arrives: [4, 18], back: 20 },
  { map: 'herdwise:crag_end', gate: [44, 1], arrives: [4, 41], back: 43 },
  { map: 'herdwise:champions_class', gate: [28, 1], arrives: [4, 3], back: 5 },
  { map: 'herdwise:shedding_ring', gate: [12, 1], arrives: [4, 3], back: 5 },
  { map: 'herdwise:beck_side', gate: [1, 14], arrives: [4, 33], back: 35 },
] as const;

scenario('all seven gates are open: a dog walks from the showground into every course and back', async (t) => {
  const world = await t.startGame(game);
  const dog = await world.bot('gyp');
  world.server.modules.use('show').grant(dog.self().id as EntityId, 'herdwise:class_nursery');
  for (const { map, gate, arrives, back } of GATES) {
    await takePortal(dog, gate[0], gate[1], map);
    expect(dog.self()).toMatchObject({ x: arrives[0], y: arrives[1] });
    await takePortal(dog, 1, back, SHOWGROUND);
    const { x, y } = dog.self() as unknown as { x: number; y: number };
    expect(Math.abs(x - gate[0]) + Math.abs(y - gate[1]), map).toBeLessThanOrEqual(6);
  }
}, 60_000);
