import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { EntityId } from '@flagstone-engine/schema';
import { SqliteStorage } from '@flagstone-engine/server';
import { type ScenarioContext, scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { type Bot, startNursery, team } from '../trial/field.ts';
import { endRun } from './field.ts';

const NURSERY = 'herdwise:nursery_field';

/** What a player finds after a restart. */
interface Found {
  readonly past: number;
  readonly onBoard: number;
  readonly record: boolean;
  readonly points: number;
  readonly onCard: boolean;
}

async function look(world: TestWorld, name: string): Promise<Found> {
  const show = world.server.modules.use('show');
  const dog = await world.bot(name);
  const card = show.card(dog.self().id as EntityId);
  const board = show.board(NURSERY, 'lone');
  return { past: show.today().past, onBoard: board.today.length, record: board.record !== null, points: card.points, onCard: card.courses[NURSERY] !== undefined };
}

/** The game on a database in a file, and what a server would find that starts after a crash at any write while `act` runs. */
async function crashes(t: ScenarioContext, before: (world: TestWorld) => Promise<void>, act: (world: TestWorld) => Promise<void>): Promise<Found[]> {
  const dir = mkdtempSync(join(tmpdir(), 'herdwise-crash-'));
  const live = join(dir, 'live.db');
  const storage = new SqliteStorage({ path: live });
  const world = await startNursery(t, { storage });
  await before(world);
  const copies: string[] = [];
  /** The files as they are on disk now. What is not committed is lost, as in a crash. */
  const crash = (): void => {
    const copy = join(dir, `${copies.length}.db`);
    for (const end of ['', '-wal']) if (existsSync(live + end)) copyFileSync(live + end, copy + end);
    copies.push(copy);
  };
  const kvSet = storage.kvSet.bind(storage);
  storage.kvSet = (module, key, value) => {
    kvSet(module, key, value);
    crash();
  };
  await act(world);
  crash();
  world.close();
  storage.close();
  const found: Found[] = [];
  for (const copy of copies) {
    const saved = new SqliteStorage({ path: copy });
    const after = await startNursery(t, { storage: saved });
    found.push(await look(after, 'gyp'));
    after.close();
    saved.close();
  }
  rmSync(dir, { recursive: true });
  return found;
}

scenario('A crash while a run is written leaves it on the board and on the card, or on neither', async (t) => {
  let dogs: readonly Bot[] = [];
  const found = await crashes(
    t,
    async (world) => {
      dogs = await team(world, ['gyp']);
      world.command('save');
    },
    (world) => endRun(world, dogs, { course: NURSERY, score: 740 }),
  );
  expect(found.length).toBeGreaterThan(3);
  for (const { onBoard, record, onCard } of found) expect([onBoard, record]).toEqual(onCard ? [1, true] : [0, false]);
  // It is saved at once, and not only at the next interval.
  expect(found.at(-1)).toMatchObject({ onBoard: 1, onCard: true });
});

scenario("R33, R34: a crash while a show day ends leaves the day unpaid and still on, or paid and over", async (t) => {
  const found = await crashes(
    t,
    async (world) => {
      await endRun(world, await team(world, ['gyp']), { course: NURSERY, score: 740 });
      world.command('save');
    },
    async (world) => {
      world.command('show:day-end');
      await world.advance({ ticks: 1 });
    },
  );
  expect(found.length).toBeGreaterThan(3);
  for (const one of found) expect(one).toEqual({ ...(one.past === 0 ? { past: 0, onBoard: 1, points: 0 } : { past: 1, onBoard: 0, points: 8 }), record: true, onCard: true });
  expect(found.at(-1)).toMatchObject({ past: 1, points: 8 });
});
