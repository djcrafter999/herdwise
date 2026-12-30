import type { EntityId } from '@flagstone-engine/schema';
import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { type Bot, startNursery, team } from '../trial/field.ts';
import { backToShow, endRun } from './field.ts';
import { KennelCard } from './shared.ts';
import { dayPoints, type SeasonRecord } from './season.ts';

const NURSERY = 'herdwise:nursery_field';
const TARN_FELL = 'herdwise:tarn_fell';

const cardOf = (world: TestWorld, dog: Bot) => world.server.modules.use('show').card(dog.self().id as EntityId);
const standings = (world: TestWorld) => world.server.modules.use('show').standings();

test('R34: a rosette pays 1, 2 or 3 for each course, and a place on a board 5, 3 or 1 to each of its team', () => {
  const prizes = { white: 1, blue: 2, red: 3, places: [5, 3, 1] };
  const rosettes = new Map<string, SeasonRecord['today']>([['gyp', { [NURSERY]: 'red', [TARN_FELL]: 'white' }], ['nell', {}]]);
  const board = [['gyp', 'moss'], ['roy'], ['gyp', 'moss'], ['nell']].map((names) => ({ names }));
  // One team can take two places. The fourth gets nothing.
  expect([...dayPoints(rosettes, [board, [{ names: ['roy'] }]], prizes)]).toEqual([['gyp', 3 + 1 + 5 + 1], ['moss', 5 + 1], ['roy', 3 + 5]]);
});

scenario("R34: a day's end pays two teams for their rosettes and places, as worked out by hand", async (t) => {
  const world = await startNursery(t);
  const brace = await team(world, ['gyp', 'moss']);
  const lone = await team(world, ['nell']);
  // Nursery: blue from 615, red from 738. Tarn Fell: blue from 750.
  await endRun(world, brace, { course: NURSERY, score: 500, penned: 7 });
  await endRun(world, brace, { course: NURSERY, score: 740 });
  await endRun(world, brace, { course: TARN_FELL, score: 400, penned: 5 });
  await endRun(world, lone, { course: NURSERY, score: 620 });
  for (const dog of [...brace, ...lone]) expect(cardOf(world, dog).points).toBe(0);

  world.command('show:day-end');
  // The brace: red on the Nursery 3, first and second there 5 + 3, no rosette on Tarn Fell but first there 5.
  // Nell: blue 2, first of the lone dogs 5.
  for (const dog of brace) expect(cardOf(world, dog).points).toBe(16);
  expect(cardOf(world, lone[0]).points).toBe(7);
  expect(standings(world)).toEqual([{ name: 'gyp', points: 16 }, { name: 'moss', points: 16 }, { name: 'nell', points: 7 }]);

  // A day without a run pays nothing.
  world.command('show:day-end');
  expect(standings(world)[0]).toEqual({ name: 'gyp', points: 16 });
  // The next season starts from nothing.
  world.command('show:season-end');
  expect(standings(world)).toEqual([]);
  for (const dog of [...brace, ...lone]) expect(cardOf(world, dog).points).toBe(0);
});

scenario('R34: a character that is away is paid when it next logs in, once', async (t) => {
  const world = await startNursery(t);
  const [gyp] = await team(world, ['gyp']);
  await endRun(world, [gyp], { course: NURSERY, score: 740 });
  await backToShow(world, [gyp]);
  gyp.close();
  await world.advance({ seconds: 11 });
  world.command('show:day-end');
  world.restart();
  const back = await world.bot('gyp');
  expect(cardOf(world, back).points).toBe(8);
  back.close();
  await world.advance({ seconds: 11 });
  expect(cardOf(world, await world.bot('gyp')).points).toBe(8);
});

scenario('R34: a day that ends again after a crash pays nobody twice', async (t) => {
  const world = await startNursery(t);
  const [gyp] = await team(world, ['gyp']);
  await endRun(world, [gyp], { course: NURSERY, score: 740 });
  const { storage } = world;
  const [day, board] = [storage.kvGet('show', 'calendar') ?? { version: 1, season: 1, day: 1, past: 0, ticks: 0 }, storage.kvGet('show', `board:${NURSERY}:lone`)];
  world.command('show:day-end');
  // The server stopped after the points were paid, before the boards and the new day were saved.
  storage.kvSet('show', 'calendar', day);
  storage.kvSet('show', `board:${NURSERY}:lone`, board);
  world.restart();
  world.command('show:day-end');
  expect(standings(world)).toEqual([{ name: 'gyp', points: 8 }]);
});

scenario('The main board tells a dog the standings and its own place in them', async (t) => {
  const world = await startNursery(t);
  const [gyp] = await team(world, ['gyp']);
  const [nell] = await team(world, ['nell']);
  await endRun(world, [gyp], { course: NURSERY, score: 740 });
  await endRun(world, [nell], { course: NURSERY, score: 620 });
  world.command('show:day-end');
  world.command(`teleport nell 28 18 0 herdwise:showground`);
  await nell.waitFor(() => nell.mapId() === 'herdwise:showground', { what: 'the showground' });
  const show = world.server.modules.use('show');
  const ground = world.server.world.instanceOf(nell.self().id as EntityId);
  const board = ground === undefined ? undefined : show.noticeboards(ground)[1];
  expect(await nell.intent('show:read', { entity: board ?? 0 })).toEqual({ ok: true });
  expect(nell.events().filter((e) => e.name === 'show:boards').at(-1)?.data).toMatchObject({
    news: { page: 'season', season: 1, day: 2, days: 7, standings: [{ name: 'gyp', points: 8 }, { name: 'nell', points: 5 }], own: { place: 2, points: 5 } },
  });
});

const COURSES = ['nursery_field', 'tarn_fell', 'beck_side', 'crag_end', 'shedding_ring', 'drove_road', 'champions_class'].map((name) => `herdwise:${name}`);

scenario("herdwise:season_card comes with the seventh course's rosette, and pays 5 points once a season", async (t) => {
  const world = await startNursery(t);
  const [gyp] = await team(world, ['gyp']);
  const isFull = () => cardOf(world, gyp).entries.includes('herdwise:season_card');
  for (const course of COURSES.slice(0, 6)) await endRun(world, [gyp], { course, score: 300 });
  // A run without a rosette is not the seventh.
  await endRun(world, [gyp], { course: COURSES[6] ?? '', score: 300, penned: 1 });
  expect(isFull()).toBe(false);
  await endRun(world, [gyp], { course: COURSES[6] ?? '', score: 300 });
  expect(isFull()).toBe(true);
  expect(cardOf(world, gyp)).toMatchObject({ points: 5, fullCard: 1 });
  await endRun(world, [gyp], { course: COURSES[6] ?? '', score: 310 });
  expect(cardOf(world, gyp).points).toBe(5);

  // The next season asks for all seven again, and pays again.
  world.command('show:season-end');
  await endRun(world, [gyp], { course: NURSERY, score: 300 });
  expect(cardOf(world, gyp)).toMatchObject({ points: 0, fullCard: 1 });
  for (const course of COURSES.slice(1)) await endRun(world, [gyp], { course, score: 300 });
  expect(cardOf(world, gyp)).toMatchObject({ points: 5, fullCard: 2 });
});

scenario("herdwise:beat_scarsdale marks a course at 951 against 950 and not at 950, and goes by the season's score", async (t) => {
  const world = await startNursery(t);
  const [gyp, moss] = await team(world, ['gyp', 'moss']);
  await endRun(world, [gyp, moss], { course: TARN_FELL, score: 950 });
  expect(cardOf(world, gyp).beaten).toEqual([]);
  expect(cardOf(world, gyp).entries).not.toContain('herdwise:beat_scarsdale');
  await endRun(world, [gyp, moss], { course: TARN_FELL, score: 951 });
  for (const dog of [gyp, moss]) {
    expect(cardOf(world, dog).beaten).toEqual([TARN_FELL]);
    expect(cardOf(world, dog).entries).toContain('herdwise:beat_scarsdale');
  }
  // A season lost brings the Nursery's 780 down to 764.
  world.command('show:season-end');
  await endRun(world, [gyp, moss], { course: NURSERY, score: 765 });
  expect(cardOf(world, gyp).beaten).toEqual([TARN_FELL, NURSERY]);
});

test('A card saved before the seasons keeps all it had', () => {
  const old = { courses: { [NURSERY]: { brace: { score: 700, rosette: 'blue' } } }, entries: ['herdwise:class_nursery'], points: 0, lastCourse: NURSERY, met: ['bark'] };
  expect(KennelCard.schema.parse(KennelCard.migrate?.(old, 1))).toEqual({ ...old, beaten: [], fullCard: null });
});
