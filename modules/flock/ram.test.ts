import type { EntityId } from '@flagstone-engine/schema';
import { Movement, Name, Position } from '@flagstone-engine/sim';
import { type ScenarioContext, scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import ram from '../../content/stock/ram.json' with { type: 'json' };
import sheep from '../../content/stock/sheep.json' with { type: 'json' };
import { course } from '../trial/ascii.ts';
import { putAt } from '../trial/field.ts';
import { field } from './field.ts';
import { Animal, Bowled } from './shared.ts';

const BEAT = 4;
const SECOND = 20;
/** The ram as the species of a test field, which has no other to be the herd of. */
const { herd: _herd, ...clegg } = ram;

/** Clegg on open ground, 4 tiles south of one dog and with two more far off in the corners. He faces south. */
async function open(t: ScenarioContext) {
  const row = `#${'.'.repeat(25)}#`;
  const rows = ['#'.repeat(27), `#D${'.'.repeat(23)}D#`, ...Array(8).fill(row), `#${'.'.repeat(12)}S${'.'.repeat(12)}#`, ...Array(8).fill(row), `#D${'.'.repeat(24)}#`, '#'.repeat(27)];
  const f = await field(t, rows, clegg);
  const [id] = f.sheep as [EntityId];
  const [first, second, third] = f.dogs as [(typeof f.dogs)[number], (typeof f.dogs)[number], (typeof f.dogs)[number]];
  const named = (name: string) => first.events().filter((e) => e.name === name).map((e) => e.data);
  return { ...f, id, first, second, third, named, status: () => f.instance.entities.get(id, Animal)?.status };
}

scenario('R25: one dog 2 tiles behind Clegg does not move him, and two within 4 tiles do', async (t) => {
  const f = await open(t);
  expect(f.instance.entities.get(f.id, Name)?.name).toBe('Old Clegg');
  const at = f.at(f.id);
  putAt(f.instance, f.first, 13, 8);
  await f.world.advance({ seconds: 5 });
  expect(f.at(f.id)).toEqual(at);
  expect(f.alarm(f.id)).toBe(0);
  putAt(f.instance, f.second, 14, 8);
  await f.world.advance({ seconds: 2 });
  expect(f.at(f.id).y).toBeGreaterThan(at.y as number);
});

scenario('R25: a sheep 6 tiles from Clegg drifts to him, though no dog is near', async (t) => {
  const { sprite: _sprite, ...rest } = sheep;
  // The course's own species is Clegg here. The marked ewe is of his herd, and has no other reason to move.
  const f = await course(t, ['####################', '#D.................#', '#..................#', '#.....M.....S......#', '#..................#', '####################'], { stock: { ...rest, cohesionWeight: 0, traits: ['pairs', 'leads', 'charges'] } });
  const [ewe] = f.marked as [EntityId];
  const [leader] = f.sheep as [EntityId];
  putAt(f.copy, f.dog, 1, 4);
  expect((f.at(leader)?.x ?? 0) - (f.at(ewe)?.x ?? 0)).toBe(6);
  await f.world.advance({ seconds: 6 });
  expect(f.at(leader)).toEqual({ x: 12, y: 3 });
  expect((f.at(leader)?.x ?? 0) - (f.at(ewe)?.x ?? 0)).toBeLessThanOrEqual(3);
});

scenario('R25: a standing dog in front of Clegg for 2 seconds is charged and lies for 3, and he snorts a second before', async (t) => {
  const f = await open(t);
  putAt(f.instance, f.first, 13, 12);
  await f.world.advance({ ticks: SECOND + BEAT });
  expect(f.named('flock:snorted')).toEqual([{ entity: f.id }]);
  expect(f.status()).toBe('snorting');
  expect(f.named('flock:charged')).toEqual([]);
  await f.first.waitFor(() => f.named('flock:bowledOver').length > 0, { what: 'Clegg to arrive', timeoutTicks: SECOND + 4 * BEAT });
  expect(f.named('flock:charged')).toEqual([{ entity: f.id, dog: f.first.self().id }]);
  expect(f.named('flock:bowledOver')).toEqual([{ entity: f.first.self().id, by: f.id }]);

  // It can't walk, bark or crouch.
  const lies = f.instance.entities.get(f.first.self().id as EntityId, Position);
  const refused = { ok: false, code: 'bowled_over' };
  expect(await f.first.intent('core:step', { dir: 'south' })).toMatchObject(refused);
  expect(await f.first.intent('core:moveTo', { x: 13, y: 16, floor: 0 })).toMatchObject(refused);
  expect(await f.first.intent('flock:bark', {})).toMatchObject(refused);
  expect(await f.first.intent('flock:crouch', {})).toMatchObject(refused);
  // Nor does it press: a second dog is one dog, and Clegg stays where he is.
  const at = f.at(f.id) as { x: number; y: number };
  putAt(f.instance, f.second, at.x, at.y - 2);
  await f.world.advance({ ticks: 2 * SECOND });
  expect(f.at(f.id)).toEqual(at);
  expect(f.instance.entities.get(f.first.self().id as EntityId, Position)).toEqual(lies);
  await f.world.advance({ ticks: SECOND });
  expect(await f.first.intent('core:moveTo', { x: 13, y: 16, floor: 0 })).toEqual({ ok: true });
});

scenario('R25: a dog bowled over on the move ends on its next tile, and lies there', async (t) => {
  const f = await open(t);
  const dog = f.first.self().id as EntityId;
  const walk = () => f.instance.entities.get(dog, Movement);
  // It runs across in front of him.
  putAt(f.instance, f.first, 11, 12);
  expect(await f.first.intent('flock:bark', {})).toEqual({ ok: true });
  expect(await f.first.intent('core:moveTo', { x: 20, y: 12, floor: 0 })).toEqual({ ok: true });
  let next = walk()?.path[0];
  await f.first.waitFor(() => {
    if (f.instance.entities.get(dog, Bowled)?.down === true) return true;
    next = walk()?.path[0];
    return false;
  }, { what: 'Clegg to arrive', timeoutTicks: 2 * SECOND });
  expect(next).toBeDefined();
  expect(walk()?.path.length).toBeLessThanOrEqual(1);
  // A key let go sends a stop, which would take the last tile away.
  expect(await f.first.intent('core:stop', {})).toMatchObject({ ok: false, code: 'bowled_over' });
  await f.world.advance({ ticks: 2 * BEAT });
  const lies = f.at(dog);
  expect(lies).toEqual({ x: next?.x, y: next?.y });
  await f.world.advance({ ticks: SECOND });
  expect(f.at(dog)).toEqual(lies);
});

scenario('R25: a crouched dog in front of Clegg is never charged, and one that lies down in time is let off', async (t) => {
  const f = await open(t);
  expect(await f.first.intent('flock:crouch', { down: true })).toEqual({ ok: true });
  putAt(f.instance, f.first, 13, 12);
  await f.world.advance({ seconds: 8 });
  expect(await f.first.intent('flock:crouch', { down: false })).toEqual({ ok: true });
  await f.world.advance({ ticks: 2 * SECOND });
  expect(f.named('flock:snorted')).toHaveLength(1);
  expect(await f.first.intent('flock:crouch', { down: true })).toEqual({ ok: true });
  await f.world.advance({ seconds: 5 });
  expect(f.named('flock:charged')).toEqual([]);
});

scenario('R25: a bark 3 tiles from Clegg is charged at once, one 4 tiles off is not, and nor is a crouched one', async (t) => {
  const f = await open(t);
  putAt(f.instance, f.second, 13, 6);
  expect(await f.second.intent('flock:bark', {})).toEqual({ ok: true });
  expect(await f.third.intent('flock:crouch', { down: true })).toEqual({ ok: true });
  putAt(f.instance, f.third, 16, 10);
  expect(await f.third.intent('flock:bark', {})).toEqual({ ok: true });
  await f.world.advance({ ticks: 2 * BEAT });
  expect(f.named('flock:charged')).toEqual([]);
  putAt(f.instance, f.second, 1, 1);
  // Behind his back: a bark is a bark.
  putAt(f.instance, f.first, 13, 7);
  expect(await f.first.intent('flock:bark', {})).toEqual({ ok: true });
  await f.world.advance({ ticks: 1 });
  expect(f.named('flock:charged')).toEqual([{ entity: f.id, dog: f.first.self().id }]);
  await f.world.advance({ ticks: 4 * BEAT });
  expect(f.named('flock:bowledOver')).toHaveLength(1);
});

scenario('R25: a charge ends after 4 tiles, and a dog that runs is not caught', async (t) => {
  const f = await open(t);
  putAt(f.instance, f.first, 13, 12);
  expect(await f.first.intent('flock:bark', {})).toEqual({ ok: true });
  for (let y = 13; y < 19; y++) {
    putAt(f.instance, f.first, 13, Math.min(18, y + 1));
    await f.world.advance({ ticks: BEAT });
  }
  await f.world.advance({ ticks: 2 * BEAT });
  expect(f.at(f.id)).toEqual({ x: 13, y: 14 });
  expect(f.named('flock:bowledOver')).toEqual([]);
});

scenario('R25: a dog bowled over takes 10 from the calm of the run', async (t) => {
  const f = await course(t, ['##########', '#D.......#', '#........#', '#...S....#', '#........#', '#...D....#', '#........#', '##########'], { stock: { traits: ['pairs', 'leads', 'charges'] } });
  putAt(f.copy, f.dog, 4, 5);
  await f.dog.waitFor(() => f.dog.events().some((e) => e.name === 'flock:bowledOver'), { what: 'the charge', timeoutTicks: 4 * SECOND });
  await f.world.advance({ ticks: 2 });
  expect(f.run()?.calm).toBe(90);
});
