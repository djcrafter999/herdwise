import type { EntityId } from '@flagstone-engine/schema';
import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { startNursery, team } from '../trial/field.ts';
import { TEAM_CLASSES } from '../trial/shared.ts';
import { endRun } from './field.ts';
import { Cup } from './shared.ts';

const TARN_FELL = 'herdwise:tarn_fell';
/** Scarsdale's seven starting scores added up (docs/content.md). */
const THEIRS = 6797;

const theirs = (world: TestWorld): number | undefined => world.server.modules.use('show').scarsdale(TARN_FELL);
const cups = (world: TestWorld): number => {
  const ground = world.instance('herdwise:showground');
  return ground === undefined ? -1 : ground.entities.ids().filter((id) => ground.entities.get(id, Cup) !== undefined).length;
};
/** Writes a best of the season over Scarsdale's whole total on one course. */
const win = (world: TestWorld): void => {
  const { season } = world.server.modules.use('show').today();
  world.storage.kvSet('show', `season-best:${TARN_FELL}:lone`, { version: 1, season, best: { names: ['gyp'], score: 9000, seconds: 100 } });
};

scenario('R35: a season won raises 950 to 969 and shows the Cup, and one lost lowers it to 931 and takes it away', async (t) => {
  const world = await startNursery(t);
  expect([theirs(world), cups(world)]).toEqual([950, 0]);
  win(world);
  world.command('show:season-end');
  expect(theirs(world)).toBe(969);
  expect(cups(world)).toBe(1);
  // It is still there after a restart, and until the next season's end.
  world.restart();
  expect([theirs(world), cups(world)]).toEqual([969, 1]);
  world.command('show:day-end');
  expect(cups(world)).toBe(1);

  world.command('show:season-end');
  expect([theirs(world), cups(world)]).toEqual([950, 0]);
  world.command('show:season-end');
  expect([theirs(world), cups(world)]).toEqual([931, 0]);
});

scenario('R35: six seasons won in a row stop at 110 percent, and as many lost stop at 90', async (t) => {
  const world = await startNursery(t);
  const seen: (number | undefined)[] = [];
  for (let i = 0; i < 6; i++) {
    win(world);
    world.command('show:season-end');
    seen.push(theirs(world));
  }
  expect(seen).toEqual([969, 988, 1007, 1026, 1045, 1045]);
  for (let i = 0; i < 12; i++) world.command('show:season-end');
  expect(theirs(world)).toBe(855);
});

scenario("R35: the home valley's total is its best on each course in any class, and a level total does not win", async (t) => {
  const world = await startNursery(t);
  const show = world.server.modules.use('show');
  const [gyp, moss] = await team(world, ['gyp', 'moss']);
  await endRun(world, [gyp, moss], { course: TARN_FELL, score: 900 });
  const [nell] = await team(world, ['nell']);
  await endRun(world, [nell], { course: TARN_FELL, score: 700 });
  await endRun(world, [nell], { course: 'herdwise:nursery_field', score: 650 });
  expect(show.cup()).toEqual({ home: 1550, theirs: THEIRS, isHome: false });

  const best = (score: number) => ({ version: 1, season: 1, best: { names: ['gyp'], score, seconds: 100 } });
  for (const c of TEAM_CLASSES) world.storage.kvSet('show', `season-best:${TARN_FELL}:${c}`, best(THEIRS - 650));
  expect(show.cup().home).toBe(THEIRS);
  world.command('show:season-end');
  expect(show.cup().isHome).toBe(false);
  expect(theirs(world)).toBe(931);
});

scenario('herdwise:valley_cup goes to everyone who scored in a season won, there or away, and to nobody else', async (t) => {
  const world = await startNursery(t);
  const show = world.server.modules.use('show');
  const has = (dog: { self(): { id: number } }) => show.card(dog.self().id as EntityId).entries.includes('herdwise:valley_cup');
  const [gyp] = await team(world, ['gyp']);
  const [nell] = await team(world, ['nell']);
  const [roy] = await team(world, ['roy']);
  for (const dog of [gyp, nell]) await endRun(world, [dog], { course: 'herdwise:nursery_field', score: 300, penned: 6 });
  nell.close();
  await world.advance({ seconds: 11 });
  win(world);
  world.command('show:season-end');
  expect([has(gyp), has(roy)]).toEqual([true, false]);
  expect(has(await world.bot('nell'))).toBe(true);
  // A season lost gives it to nobody.
  await endRun(world, [roy], { course: 'herdwise:nursery_field', score: 300, penned: 6 });
  world.command('show:season-end');
  expect(has(roy)).toBe(false);
});
