import type { EntityId } from '@flagstone-engine/schema';
import { Blocker, Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { onTheField, putAt, startNursery } from '../trial/field.ts';

const NAMES = ['gyp', 'moss', 'nell', 'fly', 'cap', 'tess', 'ben', 'meg', 'roy'];

scenario('A dog with eight others all round it at the arrival gate walks out, and each has arrived on a tile of its own', async (t) => {
  const world = await startNursery(t);
  const first = await world.bot('fern');
  const start = { x: first.self().x, y: first.self().y };
  const others = [];
  for (const name of NAMES) others.push(await world.bot(name));
  const copy = world.server.world.instanceOf(first.self().id as EntityId);
  if (copy === undefined) throw new Error('no showground');
  const at = (dog: typeof first) => copy.entities.get(dog.self().id as EntityId, Position);
  expect(new Set([first, ...others].map((dog) => `${at(dog)?.x},${at(dog)?.y}`)).size).toBe(NAMES.length + 1);

  const ring = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [dx, dy] as const)).filter(([dx, dy]) => dx !== 0 || dy !== 0);
  for (const [i, [dx, dy]] of ring.entries()) {
    const dog = others[i];
    if (dog !== undefined) putAt(copy, dog, start.x + dx, start.y + dy);
  }
  expect(await first.moveTo(start.x, start.y - 4)).toMatchObject({ ok: true });
  expect(at(first)).toMatchObject({ x: start.x, y: start.y - 4 });
});

scenario('Dogs still block in the paddock and on a course', async (t) => {
  const world = await startNursery(t);
  const dog = await world.bot('gyp');
  const id = dog.self().id as EntityId;
  const blocks = () => world.server.world.instanceOf(id)?.entities.get(id, Blocker)?.movement;
  expect(blocks()).toBe(false);
  const showground = world.server.world.instanceOf(id);
  if (showground === undefined) throw new Error('no showground');
  putAt(showground, dog, 18, 28);
  expect(await dog.moveTo(16, 28)).toMatchObject({ ok: true });
  expect(blocks()).toBe(true);
  expect(await dog.moveTo(18, 28)).toMatchObject({ ok: true });
  expect(blocks()).toBe(false);
  await onTheField(world, dog);
  expect(blocks()).toBe(true);
});
