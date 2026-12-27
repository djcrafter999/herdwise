import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type { ScenarioContext, TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type {} from '../show/shared.ts';

/** Helpers for scenario tests that run a trial on the real courses. */

export type Bot = Awaited<ReturnType<TestWorld['bot']>>;

const game = fileURLToPath(new URL('../..', import.meta.url));

/** Each course, by its portal on the showground and the tile beside its start post. */
const COURSES = {
  nursery: { map: 'herdwise:nursery_field', portal: { x: 36, y: 38 }, post: { x: 5, y: 24 }, pen: { x: 34, y: 25 }, beside: { x: 31, y: 24 } },
  beckSide: { map: 'herdwise:beck_side', portal: { x: 1, y: 14 }, post: { x: 5, y: 34 }, pen: { x: 48, y: 35 }, beside: { x: 53, y: 33 } },
  sheddingRing: { map: 'herdwise:shedding_ring', portal: { x: 12, y: 1 }, post: { x: 5, y: 4 }, pen: { x: 11, y: 16 }, beside: { x: 17, y: 16 } },
  droveRoad: { map: 'herdwise:drove_road', portal: { x: 54, y: 10 }, post: { x: 5, y: 19 }, pen: { x: 87, y: 18 }, beside: { x: 84, y: 18 } },
  championsClass: { map: 'herdwise:champions_class', portal: { x: 28, y: 1 }, post: { x: 5, y: 4 }, pen: { x: 26, y: 46 }, beside: { x: 30, y: 43 } },
  cragEnd: { map: 'herdwise:crag_end', portal: { x: 44, y: 1 }, post: { x: 5, y: 42 }, pen: { x: 32, y: 41 }, beside: { x: 37, y: 39 } },
  tarnFell: { map: 'herdwise:tarn_fell', portal: { x: 54, y: 22 }, post: { x: 5, y: 42 }, pen: { x: 58, y: 43 }, beside: { x: 56, y: 43 } },
} as const;
export type CourseName = keyof typeof COURSES;

export const startNursery = (t: ScenarioContext, options?: Parameters<ScenarioContext['startGame']>[1]): Promise<TestWorld> => t.startGame(game, options);

/** Logs dogs in as one team; the first is its leader. */
export async function team<const N extends readonly string[]>(world: TestWorld, names: N): Promise<{ [K in keyof N]: Bot }> {
  const dogs: Bot[] = [];
  for (const name of names) {
    const dog = await world.bot(name);
    const leader = dogs[0];
    if (leader !== undefined) {
      expect(await leader.intent('parties:invite', { name })).toEqual({ ok: true });
      expect(await dog.intent('parties:answer', { entity: leader.self().id, accept: true })).toEqual({ ok: true });
    }
    dogs.push(dog);
  }
  return dogs as { [K in keyof N]: Bot };
}

/** Puts the Nursery class on a dog's card, so that the other courses let it in (R38). */
export function graduate(world: TestWorld, dog: Bot): void {
  expect(world.server.modules.use('show').grant(dog.self().id as EntityId, 'herdwise:class_nursery')).toBe(true);
}

/** Walks a dog from the showground through the portal; returns its copy of the field. */
export async function onTheField(world: TestWorld, dog: Bot, course: CourseName = 'nursery'): Promise<MapInstance> {
  const { map, portal } = COURSES[course];
  if (course !== 'nursery') graduate(world, dog);
  expect(await dog.intent('core:moveTo', { ...portal, floor: 0 })).toEqual({ ok: true });
  await dog.waitFor(() => dog.mapId() === map, { what: map, timeoutTicks: 400 });
  const copy = world.server.world.instanceOf(dog.self().id as EntityId);
  if (copy === undefined) throw new Error('the dog is in no copy');
  return copy;
}

/** Puts a dog on a tile at once. */
export function putAt(copy: MapInstance, dog: Bot, x: number, y: number): void {
  const id = dog.self().id as EntityId;
  const pos = copy.entities.get(id, Position);
  if (pos === undefined) throw new Error('the dog is not on this copy');
  copy.entities.set(id, Position, { ...pos, x, y });
}

/** The leader starts a run at the post, and the world runs until the ring opens. */
export async function startRun(world: TestWorld, leader: Bot, course: CourseName = 'nursery'): Promise<void> {
  const { post } = COURSES[course];
  expect(await leader.moveTo(post.x, post.y)).toEqual({ ok: true });
  expect(await leader.intent('trial:use', {})).toEqual({ ok: true });
  await leader.waitFor(() => leader.events().some((e) => e.name === 'trial:started'), {
    what: 'the ring to open',
    timeoutTicks: 100,
  });
}

/** Ends a run with some of the animals put into the pen: a dog shuts it. */
export async function finishRun(world: TestWorld, copy: MapInstance, dog: Bot, penned: number, course: CourseName = 'nursery'): Promise<void> {
  const { pen, beside } = COURSES[course];
  const animals = world.server.modules.use('flock').animals(copy);
  for (const [i, id] of animals.slice(0, penned).entries()) {
    const pos = copy.entities.get(id, Position);
    if (pos !== undefined) copy.entities.set(id, Position, { ...pos, x: pen.x + (i % 5), y: pen.y + Math.floor(i / 5) });
  }
  putAt(copy, dog, beside.x, beside.y);
  expect(await dog.intent('trial:use', {})).toEqual({ ok: true });
}

/** A new team goes to a course together, starts, and pens some of the animals. Returns its dogs and its copy. */
export async function runOf(world: TestWorld, names: readonly string[], penned: number, course: CourseName = 'nursery') {
  const dogs = await team(world, names);
  const [leader] = dogs;
  if (leader === undefined) throw new Error('a team needs a dog');
  // Four dogs that arrive after it stand all round it.
  const ground = world.server.world.instanceOf(leader.self().id as EntityId);
  if (ground !== undefined && names.length > 4) putAt(ground, leader, 30, 34);
  const copy = await onTheField(world, leader, course);
  for (const [i, dog] of dogs.slice(1).entries()) {
    await onTheField(world, dog, course);
    // Out of the leader's way to the post.
    putAt(copy, dog, 2 + i, COURSES[course].post.y + 3);
  }
  await startRun(world, leader, course);
  await finishRun(world, copy, leader, penned, course);
  await world.advance({ ticks: 2 });
  return { dogs, copy };
}
