import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, Position } from '@flagstone-engine/sim';
import type { TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { Animal } from '../flock/shared.ts';
import type { Drovers, Seen } from './drive.ts';
import { type Bot, type CourseName, onTheField, startRun, team } from './field.ts';

/** Helpers for scenario tests in which bot dogs work a flock. */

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
  const flock = world.server.modules.use('flock');
  const ids = flock.animals(copy);
  // The marked ones go to pen A, if there are two.
  const shedding = ids.some((id) => flock.stockOf(copy, id)?.traits.includes('marked'));
  return at(copy, ids).map((tile, i) => {
    const id = ids[i] as EntityId;
    const animal = copy.entities.get(id, Animal);
    return { id, ...tile, gait: animal?.gait ?? 'walk', dug: animal?.status === 'dug_in', other: shedding && flock.stockOf(copy, id)?.traits.includes('marked') !== true, ram: flock.stockOf(copy, id)?.traits.includes('leads') === true };
  });
};

/** The dogs look at the field and each take a step, or stand, while a beat passes. */
export async function drive(world: TestWorld, copy: MapInstance, dogs: readonly Bot[], drovers: Drovers) {
  const now = at(copy, dogs.map((dog) => dog.self().id as EntityId));
  const next = drovers.next(now, seen(world, copy), 1);
  // One that barked not long ago is refused (R11).
  void dogs[drovers.barker(now)]?.intent('flock:bark', {});
  const sent = dogs.map((dog, i) => dog.intent('core:moveTo', { ...(next[i] ?? dog.self()), floor: 0 }));
  await world.advance({ ticks: BEAT });
  await Promise.all(sent);
}

/** A team on its own copy, with the clock running. */
export async function onTheClock(world: TestWorld, names: readonly [string, ...string[]], course: CourseName = 'nursery') {
  const dogs = await team(world, names);
  const copy = await onTheField(world, dogs[0], course);
  for (const mate of dogs.slice(1)) expect(await onTheField(world, mate, course)).toBe(copy);
  await startRun(world, dogs[0], course);
  return { dogs, copy };
}

/**
 * The dogs work until every animal that is not lost is in the pen, or time runs short: with 15 seconds left, those
 * that are in will have to do.
 */
export async function driveHome(world: TestWorld, copy: MapInstance, dogs: readonly Bot[], drovers: Drovers, onBeat = (): void => {}): Promise<void> {
  const trial = world.server.modules.use('trial');
  const flock = world.server.modules.use('flock');
  const left = (): number => (trial.run(copy)?.until ?? copy.tick) - copy.tick;
  const isShort = (): boolean => trial.penned(copy) > 0 && left() < copy.ticksFor(15_000);
  while (trial.run(copy)?.phase === 'running' && trial.penned(copy) < flock.animals(copy).length && !isShort()) {
    await drive(world, copy, dogs, drovers);
    onBeat();
  }
}

/** A dog goes to the first free tile of a few beside the pen post, and shuts the pen. */
export async function shutPen(dog: Bot, beside: readonly (readonly [number, number])[]): Promise<void> {
  for (const [x, y] of beside) if ((await dog.moveTo(x, y)).ok) break;
  expect(await dog.intent('trial:use', {})).toEqual({ ok: true });
}
