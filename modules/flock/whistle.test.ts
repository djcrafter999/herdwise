import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { type Bot, onTheField, putAt, startNursery, team } from '../trial/field.ts';
import { field } from './field.ts';

/** The marks a dog has been told of. */
const marks = (dog: Bot): unknown[] => dog.events().filter((e) => e.name === 'flock:whistled').map((e) => e.data);

scenario('R14: a mark reaches the team on the same copy and nobody else, within 12 tiles and once in 2 seconds', async (t) => {
  const world = await startNursery(t);
  const [gyp, moss, nell] = await team(world, ['gyp', 'moss', 'nell']);
  const tess = await world.bot('tess');
  if (gyp === undefined || moss === undefined || nell === undefined) throw new Error('no team');
  // Nell stays on the showground.
  for (const dog of [gyp, moss]) await onTheField(world, dog);
  const copy = world.server.world.instanceOf(gyp.self().id as EntityId);
  if (copy === undefined) throw new Error('no field');
  putAt(copy, gyp, 4, 24);
  const whistle = (x: number, y: number) => gyp.intent('flock:whistle', { x, y });

  expect(await whistle(17, 24)).toMatchObject({ ok: false, code: 'too_far' });
  expect(await whistle(4, -1)).toMatchObject({ ok: false, code: 'too_far' });
  expect(await whistle(16, 24)).toEqual({ ok: true });
  expect(await whistle(15, 24)).toMatchObject({ ok: false, code: 'cooldown' });
  await world.advance({ ticks: 2 });
  const mark = { entity: gyp.self().id, tile: { x: 16, y: 24, floor: 0 }, ms: 4000 };
  expect(marks(gyp)).toEqual([mark]);
  expect(marks(moss)).toEqual([mark]);
  expect([...marks(nell), ...marks(tess)]).toEqual([]);

  await world.advance({ ticks: 34 });
  expect(await whistle(15, 24)).toMatchObject({ ok: false, code: 'cooldown' });
  await world.advance({ ticks: 6 });
  expect(await whistle(15, 24)).toEqual({ ok: true });
  // R41: on the showground it is for the paddock.
  expect(await tess.intent('flock:whistle', { x: 28, y: 34 })).toMatchObject({ ok: false, code: 'not_here' });
  const ground = world.server.world.instanceOf(tess.self().id as EntityId);
  if (ground === undefined) throw new Error('no showground');
  putAt(ground, tess, 14, 28);
  expect(await tess.intent('flock:whistle', { x: 10, y: 28 })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(marks(tess)).toHaveLength(1);
  expect(marks(nell)).toEqual([]);
});

scenario('R14: twenty marks on a flock change no alarm and move no animal', async (t) => {
  const { world, instance, dogs, sheep, alarm } = await field(t, [
    '################',
    '#..............#',
    '#.........SS...#',
    '#.D.......SS...#',
    '#..............#',
    '################',
  ]);
  const [dog] = dogs;
  // The flock closes up first.
  await world.advance({ seconds: 5 });
  const state = () => sheep.map((id) => [alarm(id), instance.entities.get(id, Position)]);
  const before = state();
  for (let i = 0; i < 20; i++) {
    const at = instance.entities.get(sheep[i % sheep.length] as EntityId, Position);
    expect(await dog?.intent('flock:whistle', { x: at?.x ?? 0, y: at?.y ?? 0 })).toEqual({ ok: true });
    await world.advance({ seconds: 2 });
  }
  expect(state()).toEqual(before);
});
