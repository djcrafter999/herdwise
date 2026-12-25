import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { startRun } from '../trial/field.ts';
import { field } from './field.ts';

const game = fileURLToPath(new URL('../..', import.meta.url));

scenario('R3: a sheep 3 tiles from a dog moves directly away', async (t) => {
  const f = await field(t, [
    '##############',
    '#............#',
    '#.D..S.......#',
    '#............#',
    '##############',
  ]);
  await f.world.advance({ ticks: 10 });
  expect(f.at(f.sheep[0])).toEqual({ x: 6, y: 2 });
  // It walks: a step, then two beats of rest. It stops once the dog is more than 5 tiles off.
  await f.world.advance({ ticks: 6 });
  expect(f.at(f.sheep[0])).toEqual({ x: 6, y: 2 });
  await f.world.advance({ ticks: 6 });
  expect(f.at(f.sheep[0])).toEqual({ x: 7, y: 2 });
  await f.world.advance({ ticks: 100 });
  expect(f.at(f.sheep[0])).toEqual({ x: 8, y: 2 });
});

scenario('R3: a sheep 6 tiles from a dog stays', async (t) => {
  const f = await field(t, [
    '##############',
    '#............#',
    '#.D.....S....#',
    '#............#',
    '##############',
  ]);
  await f.world.advance({ ticks: 100 });
  expect(f.at(f.sheep[0])).toEqual({ x: 8, y: 2 });
});

scenario('R6, R7: a sheep right on the edge of a dog\'s ring stays and frets, and a step inside it walks', async (t) => {
  const f = await field(t, [
    '##############',
    '#............#',
    '#.D....S.....#',
    '#............#',
    '##############',
  ]);
  await f.world.advance({ ticks: 100 });
  expect(f.at(f.sheep[0])).toEqual({ x: 7, y: 2 });
  expect(f.alarm(f.sheep[0])).toBeGreaterThan(0);
  expect(await f.dogs[0]?.moveTo(3, 2)).toEqual({ ok: true });
  await f.world.advance({ ticks: 40 });
  expect(f.at(f.sheep[0]).x).toBeGreaterThan(7);
});

scenario('R3: the pushes of two dogs at right angles add up to a diagonal', async (t) => {
  const f = await field(t, [
    '##########',
    '#...D....#',
    '#........#',
    '#........#',
    '#D..S....#',
    '#........#',
    '#........#',
    '##########',
  ]);
  await f.world.advance({ ticks: 10 });
  expect(f.at(f.sheep[0])).toEqual({ x: 5, y: 5 });
});

scenario('R4: a dog 2 tiles away behind a wall moves nothing', async (t) => {
  const rows = ['#########', '#...#...#', '#..D#S..#', '#...#...#', '#########'];
  const behind = await field(t, rows);
  await behind.world.advance({ ticks: 100 });
  expect(behind.at(behind.sheep[0])).toEqual({ x: 5, y: 2 });
  // The same field without the wall, to show that the wall is what stops it.
  const open = await field(t, rows.map((row, y) => (y === 0 || y === 4 ? row : `${row.slice(0, 4)}.${row.slice(5)}`)));
  await open.world.advance({ ticks: 100 });
  expect(open.at(open.sheep[0])).not.toEqual({ x: 5, y: 2 });
});

// What Wilf says about a sheep in the corner beside a gap (content/lines/lines_shepherd.json).
for (const [where, y, freed] of [['square behind the gap', 3, false], ['level with the sheep', 2, true]] as const)
  scenario(`a sheep in the corner beside a one-tile gap ${freed ? 'goes through it' : 'stays there'} with the dog ${where}`, async (t) => {
    const rows = ['##############', '#.....########', '#.....S#.....#', '#............#', '#......#.....#', '#.....########', '##############'];
    const f = await field(t, rows.map((row, at) => (at === y ? `${row.slice(0, 3)}D${row.slice(4)}` : row)));
    await f.world.advance({ ticks: 40 });
    if (freed) expect(f.at(f.sheep[0]).x).toBeGreaterThan(6);
    else expect(f.at(f.sheep[0])).toEqual({ x: 6, y: 2 });
  });

scenario('a dog cannot step onto a sheep, even one with nowhere to go', async (t) => {
  const f = await field(t, ['#####', '#SD.#', '#####']);
  const [dog] = f.dogs;
  expect(f.instance.isOccupied(1, 1, 0)).toBe(true);
  expect(await dog?.intent('core:step', { dir: 'west' })).toMatchObject({ ok: false, code: 'occupied' });
  expect(dog?.self()).toMatchObject({ x: 2, y: 1 });
  expect(f.at(f.sheep[0])).toEqual({ x: 1, y: 1 });
});

scenario('sheep pressed together never share a tile', async (t) => {
  const f = await field(t, ['##########', '#D.SSS...#', '#..SSS...#', '#..SSS...#', '##########']);
  for (let i = 0; i < 100; i++) {
    await f.world.advance({ ticks: 1 });
    expect(new Set(f.sheep.map((id) => JSON.stringify(f.at(id)))).size).toBe(9);
  }
});

scenario('R2: the same seed and the same dog give the same sheep positions after 200 beats', async (t) => {
  const run = async (): Promise<string[]> => {
    const world = await t.startGame(game, { seed: 7 });
    const dog = await world.bot('gyp');
    expect(await dog.intent('core:moveTo', { x: 36, y: 38, floor: 0 })).toEqual({ ok: true });
    await dog.waitFor(() => dog.mapId() === 'herdwise:nursery_field', { what: 'the field', timeoutTicks: 400 });
    const copy = world.server.world.instanceOf(dog.self().id as EntityId);
    if (copy === undefined) throw new Error('no copy');
    const flockApi = world.server.modules.use('flock');
    const positions = () =>
      flockApi.animals(copy).map((id) => {
        const p = copy.entities.get(id, Position);
        return `${p?.x},${p?.y}`;
      });
    const start = positions();
    await startRun(world, dog);
    expect(await dog.intent('core:moveTo', { x: 26, y: 12, floor: 0 })).toEqual({ ok: true });
    await world.advance({ ticks: 800 });
    const end = positions();
    expect(end).not.toEqual(start);
    return end;
  };
  expect(await run()).toEqual(await run());
});
