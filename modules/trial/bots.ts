import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { Animal } from '../flock/shared.ts';
import type { Drovers, Seen } from './drive.ts';
import { type Bot, type CourseName, onTheField, startRun, team } from './field.ts';

/** Helpers for scenario tests in which two bot dogs work a flock. */

/** Ticks in a beat of the flock (R2). */
export const BEAT = 4;

/** Where some entities stand. */
export const at = (copy: MapInstance, ids: readonly EntityId[]) =>
  ids.map((id) => {
    const pos = copy.entities.get(id, Position);
    return { x: pos?.x ?? -1, y: pos?.y ?? -1 };
  });

/** The animals as a player sees them. */
const seen = (world: TestWorld, copy: MapInstance): Seen[] => {
  const ids = world.server.modules.use('flock').animals(copy);
  return at(copy, ids).map((tile, i) => {
    const id = ids[i] as EntityId;
    return { id, ...tile, gait: copy.entities.get(id, Animal)?.gait ?? 'walk' };
  });
};

/** Two dogs look at the field and each take a step, or stand, while a beat passes. */
export async function drive(world: TestWorld, copy: MapInstance, dogs: readonly Bot[], drovers: Drovers) {
  const [one, two] = at(copy, dogs.map((dog) => dog.self().id as EntityId));
  if (one === undefined || two === undefined) throw new Error('a dog is missing');
  const next = drovers.next([one, two], seen(world, copy), 1);
  const sent = dogs.map((dog, i) => dog.intent('core:moveTo', { ...(next[i] ?? one), floor: 0 }));
  await world.advance({ ticks: BEAT });
  await Promise.all(sent);
}

/** A team of two on its own copy, with the clock running. */
export async function onTheClock(world: TestWorld, names: readonly [string, string], course: CourseName = 'nursery') {
  const dogs = await team(world, names);
  const copy = await onTheField(world, dogs[0], course);
  expect(await onTheField(world, dogs[1], course)).toBe(copy);
  await startRun(world, dogs[0], course);
  return { dogs, copy };
}

/** A dog goes to the first free tile of a few beside the pen post, and shuts the pen. */
export async function shutPen(dog: Bot, beside: readonly (readonly [number, number])[]): Promise<void> {
  for (const [x, y] of beside) if ((await dog.moveTo(x, y)).ok) break;
  expect(await dog.intent('trial:use', {})).toEqual({ ok: true });
}
