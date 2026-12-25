import type { EntityId } from '@flagstone-engine/schema';
import type { TestWorld } from '@flagstone-engine/testkit';
import { type Bot, graduate } from '../trial/field.ts';
import { classOf, rosetteOf } from '../trial/score.ts';
import { Ended, type Result } from '../trial/shared.ts';

/** Helpers for scenario tests of what comes after a run, with scores of the test's choosing. */

/** The day's work: which dogs (one team, on one course copy) ended a run on which course, and with what score. */
export interface Outcome {
  readonly course: string;
  readonly score: number;
  readonly penned?: number;
  readonly secondsLeft?: number;
}

/** Takes a team to a course and ends a run there with this score, as `trial` would. The rosette goes by the course's marks. */
export async function endRun(world: TestWorld, dogs: readonly Bot[], { course: id, score, penned, secondsLeft = 60 }: Outcome): Promise<void> {
  const course = world.server.modules.use('trial').courses.get(id);
  if (course === undefined) throw new Error(`no course ${id}`);
  for (const dog of dogs) {
    // A dog that has not finished the Nursery is sent back from any other course (R38).
    if (id !== 'herdwise:nursery_field') graduate(world, dog);
    world.command(`teleport ${dog.name} 4 25 0 ${id}`);
    await dog.waitFor(() => dog.mapId() === id, { what: id, timeoutTicks: 100 });
  }
  const [first] = dogs;
  const copy = first === undefined ? undefined : world.server.world.instanceOf(first.self().id as EntityId);
  if (copy === undefined || dogs.some((dog) => world.server.world.instanceOf(dog.self().id as EntityId) !== copy)) throw new Error('the team is not on one copy');
  const total = world.server.modules.use('flock').animals(copy).length;
  const marks = { penned: penned ?? total, total };
  const result: Result = {
    ...{ course: id, reason: 'pen', secondsLeft, wrong: 0, strays: 1, lost: 0, ...marks },
    ...{ gatePoints: 0, penPoints: 0, timePoints: 0, calm: 80, strayPoints: 0, wrongPoints: 0, score },
    ...{ rosette: rosetteOf({ ...marks, score }, course), dogs: dogs.length, class: classOf(dogs.length), barks: 1, bowled: 1, dipped: 1 },
  };
  copy.events.emit(Ended, result);
  await world.advance({ ticks: 2 });
}

/** Takes dogs back to the arrival gate. */
export async function backToShow(world: TestWorld, dogs: readonly Bot[]): Promise<void> {
  for (const dog of dogs) {
    world.command(`teleport ${dog.name} 28 35 0 herdwise:showground`);
    await dog.waitFor(() => dog.mapId() === 'herdwise:showground', { what: 'the showground', timeoutTicks: 100 });
  }
}
