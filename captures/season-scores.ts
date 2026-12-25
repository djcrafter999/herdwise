import { mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SqliteStorage } from '@flagstone-engine/server';
import { startGame } from '@flagstone-engine/testkit';
import { backToShow, endRun } from '../modules/show/field.ts';
import { team } from '../modules/trial/field.ts';

/**
 * Makes a database with a show under way, for the captures of the boards and the season. The teams and their scores are made
 * up; everything that follows from a score is worked out by the game.
 *
 *   node captures/season-scores.ts data/season.db 3      (days of running time to end, 0 to 6)
 *   npx flagstone dev --db data/season.db --no-watch
 *   npx flagstone capture captures/boards.ts --url http://127.0.0.1:3000 --as bracken
 */
const [file, ended = '0'] = process.argv.slice(2);
if (file === undefined) throw new Error('Name the database file.');
for (const end of ['', '-wal', '-shm']) rmSync(file + end, { force: true });
mkdirSync(dirname(file), { recursive: true });

const COURSES = ['nursery_field', 'tarn_fell', 'beck_side', 'crag_end', 'shedding_ring', 'drove_road', 'champions_class'];
/** For each day: a team, and its scores in the order of `COURSES`. 0 is a course it left out. */
const DAYS: readonly (readonly (readonly [names: readonly string[], scores: readonly number[]])[])[] = [
  [
    [['bracken', 'tansy'], [731, 842, 0, 512, 0, 0, 0]],
    [['fly', 'cap', 'jess'], [655, 911, 840, 0, 0, 0, 0]],
    [['roy'], [488, 0, 0, 301, 0, 0, 0]],
    [['nell', 'moss'], [702, 566, 0, 0, 0, 0, 0]],
  ],
  [
    [['bracken', 'tansy'], [796, 958, 921, 0, 604, 1212, 0]],
    [['nell', 'moss'], [760, 803, 0, 690, 0, 0, 0]],
    [['roy'], [634, 0, 0, 0, 0, 0, 0]],
  ],
  [
    [['fly', 'cap', 'jess'], [0, 987, 0, 822, 731, 1493, 0]],
    [['roy'], [702, 410, 0, 0, 0, 0, 0]],
  ],
  [
    [['bracken', 'tansy'], [814, 902, 933, 861, 0, 1388, 871]],
    [['nell', 'moss'], [788, 0, 777, 0, 640, 0, 0]],
    [['fly', 'cap', 'jess'], [744, 951, 0, 0, 0, 0, 1015]],
  ],
];

const storage = new SqliteStorage({ path: file });
const world = await startGame(fileURLToPath(new URL('..', import.meta.url)), { storage });
for (let day = 0; day <= Number(ended); day++) {
  for (const [names, scores] of DAYS[day % DAYS.length] ?? []) {
    // With the password of `flagstone dev`'s ?name= login, so that a capture can play as any of them. A second time is refused.
    for (const name of names) await world.server.accounts.register({ username: name, password: `${name}-dev-password` }, 'local', { rateLimit: false });
    const dogs = await team(world, names);
    for (const [i, score] of scores.entries()) if (score > 0) await endRun(world, dogs, { course: `herdwise:${COURSES[i]}`, score });
    await backToShow(world, dogs);
    for (const dog of dogs) dog.close();
    await world.advance({ seconds: 11 });
  }
  if (day < Number(ended)) console.log(world.command('show:day-end').output);
}
world.close();
storage.close();
