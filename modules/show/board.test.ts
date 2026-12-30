import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { putAt, runOf, startNursery } from '../trial/field.ts';
import { type Board, boardRows, enter, bestTexts, leaderRows, NO_SCORES, remove } from './board.ts';

const NURSERY = 'herdwise:nursery_field';
const entry = (score: number, seconds = 100, name = `dog${score}`) => ({ names: [name], score, seconds });
const fill = (scores: readonly number[]): Board => scores.reduce((board, score) => enter(board, entry(score), 10).board, NO_SCORES);

test('R32: a board keeps the ten best scores, the best first, and the record', () => {
  const ten = [500, 300, 700, 100, 900, 200, 800, 400, 1000, 600];
  const full = fill(ten);
  expect(full.today.map((e) => e.score)).toEqual([1000, 900, 800, 700, 600, 500, 400, 300, 200, 100]);
  expect(full.record?.score).toBe(1000);
  // An eleventh, lower score changes nothing.
  const low = enter(full, entry(50), 10);
  expect(low).toEqual({ board: full, place: null });
  // An equal one, no faster, came later.
  expect(enter(full, entry(100), 10).place).toBeNull();
  const high = enter(full, entry(550), 10);
  expect(high.place).toBe(6);
  expect(high.board.today).toHaveLength(10);
  expect(high.board.today.at(-1)?.score).toBe(200);
});

test('R32: of two equal scores the faster stands higher, and then the earlier', () => {
  const board = enter(NO_SCORES, entry(500, 90, 'gyp'), 10).board;
  expect(enter(board, entry(500, 80, 'moss'), 10)).toMatchObject({ place: 1, board: { record: { names: ['moss'] } } });
  expect(enter(board, entry(500, 90, 'moss'), 10)).toMatchObject({ place: 2, board: { record: { names: ['gyp'] } } });
});

test('an entry taken off the board is no record either', () => {
  expect(remove(fill([500, 300]), 1)).toEqual(fill([300]));
  expect(remove(fill([500, 300]), 2)).toEqual(fill([500]));
  expect(remove(NO_SCORES, 1)).toEqual(NO_SCORES);
});

test("a board shows Scarsdale's score where it stands among the day's, and a team is above it only with more", () => {
  const names = (board: Board) => boardRows(board, 780).map((row) => row.names);
  expect(names(NO_SCORES)).toEqual(['Scarsdale']);
  expect(names(fill([700, 780, 800]))).toEqual(['dog800', 'Scarsdale', 'dog780', 'dog700']);
  expect(boardRows(fill([800]), 780)[0]).toEqual({ place: '1', names: 'dog800', score: '800', time: '1:40', rival: false });
  expect(bestTexts(NO_SCORES)).toEqual(['Season: none yet', 'Record: none yet']);
  expect(bestTexts({ ...fill([800]), season: entry(700, 90) })).toEqual(['Season: 700 dog700, 1:30', 'Record: 800 dog800, 1:40']);
  const all = { course: NURSERY, name: 'Nursery Field', scarsdale: 780, lone: NO_SCORES, brace: fill([800]), pack: NO_SCORES };
  expect(leaderRows(all)).toEqual([['Lone Dog', '-', '-', '-'], ['Brace', '800 dog800', '800 dog800', '800 dog800'], ['Pack', '-', '-', '-']]);
});

scenario('R32: teams of 1, 2 and 4 dogs are on three boards of one course, which survive a restart', async (t) => {
  const world = await startNursery(t);
  const teams = [['gyp'], ['moss', 'nell'], ['fly', 'cap', 'jess', 'roy']] as const;
  const scores: number[] = [];
  for (const [i, names] of teams.entries()) {
    const { copy } = await runOf(world, names, 6 + i);
    scores.push(world.server.modules.use('trial').run(copy)?.result?.score ?? 0);
  }
  const board = (team: 'lone' | 'brace' | 'pack') => world.server.modules.use('show').board(NURSERY, team);
  const check = (): void => {
    for (const [i, team] of (['lone', 'brace', 'pack'] as const).entries()) {
      expect(board(team).today).toMatchObject([{ names: teams[i], score: scores[i] }]);
      expect(board(team).record).toEqual(board(team).today[0]);
    }
  };
  check();
  world.restart();
  check();
  expect(world.command(`show:board-remove ${NURSERY} brace 1`)).toMatchObject({ ok: true });
  expect(board('brace')).toEqual(NO_SCORES);
  expect(world.command(`show:board-remove ${NURSERY} brace 1`)).toMatchObject({ ok: false });
}, 60_000);

scenario('A team whose score enters a board has herdwise:first_board on each card, and one below ten better scores does not', async (t) => {
  const world = await startNursery(t);
  const show = world.server.modules.use('show');
  const { dogs } = await runOf(world, ['gyp', 'moss'], 6);
  for (const dog of dogs) expect(show.card(dog.self().id as EntityId).entries).toContain('herdwise:first_board');

  // Ten better runs fill the Lone Dog board.
  const [best] = show.board(NURSERY, 'brace').today;
  const store = Array.from({ length: 10 }, (_, i) => ({ ...best, score: 2000 - i }));
  world.storage.kvSet('show', `board:${NURSERY}:lone`, { version: 1, board: { today: store, record: store[0] } });
  const { dogs: late } = await runOf(world, ['nell'], 6);
  const nell = late[0];
  if (nell === undefined) throw new Error('no dog');
  expect(show.board(NURSERY, 'lone').today.map((e) => e.score)).toEqual(store.map((e) => e.score));
  expect(show.card(nell.self().id as EntityId).entries).toEqual(['herdwise:class_nursery']);
});

scenario('A dog beside a noticeboard reads the boards of its course, and beside the main board those of all', async (t) => {
  const world = await startNursery(t);
  const gyp = await world.bot('gyp');
  const showground = world.server.world.instanceOf(gyp.self().id as EntityId);
  if (showground === undefined) throw new Error('the dog is on no map');
  const boards = world.server.modules.use('show').noticeboards(showground);
  const read = (entity: number | undefined) => gyp.intent('show:read', { entity: entity ?? 0 });
  expect(await read(boards[0])).toMatchObject({ ok: false, code: 'too_far' });
  expect(await read(gyp.self().id)).toMatchObject({ ok: false, code: 'not_board' });

  const last = () => gyp.events().filter((e) => e.name === 'show:boards').at(-1)?.data;
  putAt(showground, gyp, 28, 18);
  expect(await read(boards[1])).toEqual({ ok: true });
  expect(last()).toMatchObject({ course: null, boards: [{ course: 'herdwise:shedding_ring', scarsdale: 712 }, { course: NURSERY, scarsdale: 780 }, { course: 'herdwise:crag_end', scarsdale: 845 }, { course: 'herdwise:tarn_fell', scarsdale: 950 }, { course: 'herdwise:beck_side', scarsdale: 970 }, { course: 'herdwise:champions_class', scarsdale: 1040 }, { course: 'herdwise:drove_road', scarsdale: 1500 }] });
  putAt(showground, gyp, 38, 35);
  expect(await read(boards[3])).toEqual({ ok: true });
  expect(last()).toEqual({
    course: NURSERY,
    boards: [{ course: NURSERY, name: 'Nursery Field', scarsdale: 780, lone: NO_SCORES, brace: NO_SCORES, pack: NO_SCORES }],
    news: null,
  });
});

scenario("R32, R33: the season's best outlives the show day, and is gone when the season ends", async (t) => {
  const world = await startNursery(t);
  await runOf(world, ['gyp', 'moss'], 6);
  const board = () => world.server.modules.use('show').board(NURSERY, 'brace');
  const { record } = board();
  expect(board()).toEqual({ today: [record], season: record, record });
  world.command('show:day-end');
  expect(board()).toEqual({ today: [], season: record, record });
  world.restart();
  expect(board()).toEqual({ today: [], season: record, record });
  world.command('show:season-end');
  expect(board()).toEqual({ today: [], season: null, record });
  // The next season starts with its own best, however low.
  await runOf(world, ['nell', 'fly'], 1);
  expect(board().season).toEqual(board().today[0]);
  expect(board().season?.names).toEqual(['nell', 'fly']);
  expect(board().record).toEqual(record);
});
