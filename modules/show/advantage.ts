import type { EntityId } from '@flagstone-engine/schema';
import type { TileGrid } from '@flagstone-engine/sim';
import { type ScenarioContext, scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { at, driveHome, onTheClock, shutPen } from '../trial/bots.ts';
import type { Drovers } from '../trial/drive.ts';
import * as drovers from '../trial/drovers.ts';
import { type CourseName, startNursery } from '../trial/field.ts';

/** For scenario tests of R36: nothing on a card, on the Shield or in the standings changes a run. */

type Tiles = readonly (readonly [number, number])[];
/** Each course's team, its drovers, and where the dogs stand to shut its pens, one dog for each. */
const RUNS: Readonly<Record<CourseName, { readonly names: readonly [string, ...string[]]; readonly work: (grid: TileGrid) => Drovers; readonly posts: readonly Tiles[] }>> = {
  nursery: { names: ['gyp', 'moss'], work: drovers.nurseryDrovers, posts: [[[31, 24], [31, 23], [32, 23], [31, 25]]] },
  tarnFell: { names: ['gyp', 'moss'], work: drovers.tarnFellDrovers, posts: [[[55, 42], [55, 41], [56, 41], [55, 43]]] },
  beckSide: { names: ['gyp', 'moss'], work: drovers.beckSideDrovers, posts: [[[53, 33], [53, 32], [52, 32], [51, 32]]] },
  cragEnd: { names: ['gyp', 'moss'], work: drovers.cragEndDrovers, posts: [[[37, 39], [37, 38], [36, 38], [35, 38], [35, 39]]] },
  sheddingRing: { names: ['gyp', 'moss', 'nell'], work: drovers.sheddingRingDrovers, posts: [[[17, 15], [17, 16], [16, 16]], [[26, 15], [26, 16], [27, 16]]] },
  droveRoad: { names: ['gyp', 'moss', 'nell'], work: drovers.droveRoadDrovers, posts: [[[84, 18], [84, 19], [85, 19]]] },
  championsClass: { names: ['gyp', 'moss', 'nell'], work: drovers.championsClassDrovers, posts: [[[30, 43], [31, 43], [30, 44], [32, 43]]] },
};

/** The team works the course from the bell to the pen. Returns the result, and every animal's tile on every beat. */
async function work(t: ScenarioContext, course: CourseName, isDecorated: boolean) {
  const { names, work: droversOn, posts } = RUNS[course];
  const world = await startNursery(t);
  if (isDecorated) {
    world.storage.kvSet('show', 'herdwise:tarn_fell_shield', { version: 1, seasons: [{ season: 1, names }] });
    const done = [...(world.server.world.project.content.get('courses')?.keys() ?? [])];
    for (const name of names)
      world.storage.kvSet('show', `season:${name}`, { version: 1, season: 1, points: 500, best: { score: 2000, at: 0 }, today: {}, courses: done, paid: null });
  }
  const { dogs, copy } = await onTheClock(world, names, course);
  const [show, flock, trial] = [world.server.modules.use('show'), world.server.modules.use('flock'), world.server.modules.use('trial')];
  const ids = dogs.map((dog) => dog.self().id as EntityId);
  if (isDecorated) for (const id of ids) for (const entry of world.server.world.project.content.get('card_entries')?.keys() ?? []) expect(show.grant(id, entry)).toBe(true);
  const before = ids.map((id) => ({ entries: show.card(id).entries.length, points: show.card(id).points }));
  const trace: string[] = [];
  await driveHome(world, copy, dogs, droversOn(copy.grid), () => {
    trace.push(at(copy, flock.animals(copy)).map(({ x, y }) => `${x},${y}`).join(' '));
  });
  // The dog that is nearest to a post, because the others may stand in its way.
  if (trial.run(copy)?.phase === 'running')
    for (const tiles of posts) {
      const [x = 0, y = 0] = tiles[0] ?? [];
      const far = (dog: (typeof dogs)[number]): number => Math.hypot(dog.self().x - x, dog.self().y - y);
      await shutPen(dogs.reduce((a, b) => (far(b) < far(a) ? b : a)), tiles);
    }
  return { before, shield: show.shield().length, entries: world.server.world.project.content.get('card_entries')?.size ?? 0, trace, result: trial.run(copy)?.result };
}

/** A team with everything there is on its cards, the most show points and its names on the Shield gets the same run as a new one. */
export const provesNoAdvantage = (course: CourseName): void =>
  scenario(`R36: a decorated team gets the same run as a new one: ${course}`, async (t) => {
    const fresh = await work(t, course, false);
    const full = await work(t, course, true);
    const opened = course === 'nursery' ? 0 : 1;
    for (const card of fresh.before) expect(card).toEqual({ entries: opened, points: 0 });
    for (const card of full.before) expect(card).toEqual({ entries: full.entries, points: 500 });
    expect([fresh.shield, full.shield]).toEqual([0, 1]);
    expect(full.entries).toBeGreaterThanOrEqual(19);
    expect(fresh.trace.length).toBeGreaterThan(100);
    expect(full.trace).toEqual(fresh.trace);
    expect(fresh.result?.penned).toBeGreaterThan(0);
    expect(full.result).toEqual(fresh.result);
  }, 180_000);
