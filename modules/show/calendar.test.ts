import { type MapInstance, Position } from '@flagstone-engine/sim';
import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { finishRun, onTheField, putAt, runOf, startNursery, startRun, team } from '../trial/field.ts';

const NURSERY = 'herdwise:nursery_field';
/** A show day of 24 hours at 20 ticks a second (docs/design.md, R33). */
const DAY = 1_728_000;

const today = (world: TestWorld) => world.server.modules.use('show').today();
const savedTicks = (world: TestWorld): number => (world.storage.kvGet('show', 'calendar') as { ticks: number } | undefined)?.ticks ?? 0;

scenario("R33: a day's end clears the Today boards and keeps the records, and the seventh ends the season", async (t) => {
  const world = await startNursery(t);
  await runOf(world, ['gyp', 'moss'], 6);
  const board = () => world.server.modules.use('show').board(NURSERY, 'brace');
  const { record } = board();
  expect(board().today).toEqual([record]);
  expect(today(world)).toEqual({ season: 1, day: 1, past: 0 });

  expect(world.command('show:day-end')).toEqual({ ok: true, output: 'Season 1, day 2 of 7, with 24 h 0 min left.' });
  expect(board()).toMatchObject({ today: [], record });
  for (let day = 3; day <= 7; day++) world.command('show:day-end');
  expect(today(world)).toEqual({ season: 1, day: 7, past: 6 });
  world.command('show:day-end');
  expect(today(world)).toEqual({ season: 2, day: 1, past: 7 });
  world.command('show:day-end');
  expect(world.command('show:season-end')).toMatchObject({ ok: true, output: expect.stringContaining('Season 3, day 1 of 7') });
  expect(today(world)).toEqual({ season: 3, day: 1, past: 9 });
  expect(board()).toMatchObject({ today: [], record });
});

scenario('R33: the calendar goes on after a restart from at most 10 seconds before the stop', async (t) => {
  const world = await startNursery(t);
  world.command('show:day-end');
  await world.advance({ seconds: 25 });
  const before = world.tick;
  world.restart();
  await world.advance({ ticks: 1 });
  expect(today(world)).toEqual({ season: 1, day: 2, past: 1 });
  expect(savedTicks(world)).toBeGreaterThanOrEqual(before - 200);
  // And counts on from there, not from 0.
  await world.advance({ seconds: 11 });
  expect(savedTicks(world)).toBeGreaterThanOrEqual(before);
});

scenario('R33: a show day ends by itself after 1,728,000 ticks', async (t) => {
  const world = await startNursery(t);
  world.storage.kvSet('show', 'calendar', { version: 1, season: 1, day: 7, past: 6, ticks: DAY - 100 });
  world.restart();
  await world.advance({ ticks: 98 });
  expect(today(world)).toEqual({ season: 1, day: 7, past: 6 });
  await world.advance({ ticks: 4 });
  expect(today(world)).toEqual({ season: 2, day: 1, past: 7 });
});

scenario('R31: two teams meet the same flock on one day and another the next day, also on a course where a team is waiting', async (t) => {
  const world = await startNursery(t);
  const flockOn = (copy: MapInstance): string[] =>
    world.server.modules
      .use('flock')
      .animals(copy)
      .map((id) => {
        const at = copy.entities.get(id, Position);
        return `${at?.x},${at?.y}`;
      });
  const [gyp] = await team(world, ['gyp']);
  const [moss] = await team(world, ['moss']);
  const hers = await onTheField(world, gyp);
  const his = await onTheField(world, moss);
  expect(hers).not.toBe(his);
  const first = flockOn(hers);
  expect(first).toHaveLength(12);
  expect(flockOn(his)).toEqual(first);

  // Moss has begun a run when the day ends; Gyp still waits.
  await startRun(world, moss);
  world.command('show:day-end');
  await world.advance({ ticks: 2 });
  const second = flockOn(hers);
  expect(second).toHaveLength(12);
  expect(second).not.toEqual(first);
  expect(world.server.modules.use('trial').run(his)?.phase).toBe('running');

  // His next run has the new draw too.
  await finishRun(world, his, moss, 6);
  putAt(his, moss, 5, 24);
  expect(await moss.intent('trial:use', {})).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(flockOn(his)).toEqual(second);
});
