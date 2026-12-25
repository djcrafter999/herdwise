import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type { ScenarioContext, TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';

/** Helpers for scenario tests that run a trial on the real courses. */

export type Bot = Awaited<ReturnType<TestWorld['bot']>>;

const game = fileURLToPath(new URL('../..', import.meta.url));

/** Each course, by its portal on the showground and the tile beside its start post. */
const COURSES = {
  nursery: { map: 'herdwise:nursery_field', portal: { x: 36, y: 38 }, post: { x: 5, y: 24 } },
  tarnFell: { map: 'herdwise:tarn_fell', portal: { x: 54, y: 22 }, post: { x: 5, y: 42 } },
} as const;
export type CourseName = keyof typeof COURSES;

export const startNursery = (t: ScenarioContext): Promise<TestWorld> => t.startGame(game);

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

/** Walks a dog from the showground through the portal; returns its copy of the field. */
export async function onTheField(world: TestWorld, dog: Bot, course: CourseName = 'nursery'): Promise<MapInstance> {
  const { map, portal } = COURSES[course];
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
