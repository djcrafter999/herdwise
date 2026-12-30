import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import season from '../../content/lines/commentary_season.json' with { type: 'json' };
import { type Bot, startNursery, team } from '../trial/field.ts';
import { spanWords } from './commentary.ts';
import { endRun } from './field.ts';

const CHAMPIONS = 'herdwise:champions_class';

/** The lines said to a dog from now on, by anyone but the steward. */
const listen = (dog: Bot) => {
  const lines = () =>
    dog
      .events()
      .filter((e) => e.name === 'chat:line')
      .map((e) => (e.data as { text: string }).text);
  const before = lines().length;
  return () => lines().slice(before);
};
const hats = (heard: readonly string[]) => heard.filter((text) => /said I'd eat the hat|The hat is tweed/.test(text));
/** Writes a best of the season over Scarsdale's whole total. */
const win = (world: TestWorld): void =>
  world.storage.kvSet('show', 'season-best:herdwise:tarn_fell:lone', { version: 1, season: world.server.modules.use('show').today().season, best: { names: ['gyp'], score: 7000, seconds: 100 } });

test('The season has its sixteen lines, and a time is said roughly', () => {
  expect(season.lines.length).toBeGreaterThanOrEqual(16);
  expect([86_400, 5400, 5399, 61, 0].map(spanWords)).toEqual(['24 hours', 'two hours', '90 minutes', 'two minutes', 'one minute']);
});

scenario('A season won ends with the Cup coming home, told in turn to everyone on the showground, and a season lost with the other scene', async (t) => {
  const world = await startNursery(t);
  const gyp = await world.bot('gyp');
  const nell = await world.bot('nell');
  await endRun(world, [nell], { course: 'herdwise:nursery_field', score: 300, penned: 6 });
  const [ground, field] = [listen(gyp), listen(nell)];
  win(world);
  world.command('show:season-end');
  await world.advance({ seconds: 1 });
  expect(ground()).toHaveLength(1);
  await world.advance({ seconds: 60 });
  expect(ground()).toEqual([
    "Hartley Throstle: That's the season. I have the two totals here, and I'll read them the once.",
    'Hartley Throstle: Tarn Fell, 7300. Scarsdale, 6797. The Cup comes home.',
    'Miss Aske: It comes to 503 points. I have done the sum three times, for the pleasure of it.',
    "Miss Aske: On the Shield this season: nell. I'll see to the engraving.",
    "Corbett Strang: Well run. Truly. 503 points, and every one of them earned. We'll send better dogs.",
    "Wilf Dobson: That'll do, the lot of you.",
    expect.stringMatching(/^Hartley Throstle: .*season 2/i),
  ]);
  // A dog out on a course is not disturbed.
  expect(field()).toEqual([]);

  const next = listen(gyp);
  world.command('show:season-end');
  await world.advance({ seconds: 60 });
  // Scarsdale's scores went up with the season before. Nobody ran, so there is nothing for the Shield.
  expect(next()).toEqual([
    "Hartley Throstle: That's the season. I have the two totals here, and I'll read them the once.",
    expect.stringMatching(/^Hartley Throstle: Scarsdale, 69\d\d\. Tarn Fell, 0\. The Cup stays where it is\.$/),
    expect.stringMatching(/^Miss Aske: There were 69\d\d points in it\./),
    expect.stringMatching(/^Corbett Strang: The shelf will be glad/),
    expect.stringMatching(/^Hartley Throstle: .*season 3/i),
  ]);
});

scenario('A new show day is called with its number and how the season stands', async (t) => {
  const world = await startNursery(t);
  const gyp = await world.bot('gyp');
  const heard = listen(gyp);
  world.command('show:day-end');
  await world.advance({ seconds: 20 });
  expect(heard()).toEqual([expect.stringMatching(/^Hartley Throstle: .*Day two of seven/i), expect.stringMatching(/^Hartley Throstle: .*6797/)]);
});

scenario("The hat is eaten once: the first time any team pens Clegg's flock inside par", async (t) => {
  const world = await startNursery(t);
  const [gyp, moss] = await team(world, ['gyp', 'moss']);
  const [nell] = await team(world, ['nell']);
  const all = listen(nell);
  const theirs = listen(gyp);
  // 480 seconds on the clock and 340 to par: over 140 left is inside it.
  await endRun(world, [gyp, moss], { course: CHAMPIONS, score: 900, secondsLeft: 139 });
  await endRun(world, [gyp, moss], { course: CHAMPIONS, score: 900, secondsLeft: 200, penned: 12 });
  await world.advance({ seconds: 25 });
  expect(hats(all())).toEqual([]);
  await endRun(world, [gyp, moss], { course: CHAMPIONS, score: 1000, secondsLeft: 140 });
  await world.advance({ seconds: 25 });
  expect(hats(all())).toHaveLength(1);
  expect(hats(all())[0]).toContain('gyp and moss');
  expect(hats(theirs())).toEqual(hats(all()));
  // Never again, for anyone, and not after a restart.
  await endRun(world, [gyp, moss], { course: CHAMPIONS, score: 1000, secondsLeft: 200 });
  await world.advance({ seconds: 25 });
  expect(hats(all())).toHaveLength(1);
  world.restart();
  const [roy] = await team(world, ['roy']);
  const later = listen(roy);
  await endRun(world, [roy], { course: CHAMPIONS, score: 1000, secondsLeft: 200 });
  await world.advance({ seconds: 25 });
  expect(hats(later())).toEqual([]);
});
