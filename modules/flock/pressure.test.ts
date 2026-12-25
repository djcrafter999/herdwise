import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import { type FloorPoint, type MapInstance, Position } from '@flagstone-engine/sim';
import { asciiGame, scenario, type ScenarioContext, type TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import sheep from '../../content/stock/sheep.json' with { type: 'json' };
import { flock } from './server.ts';

type Bot = Awaited<ReturnType<TestWorld['bot']>>;

const game = fileURLToPath(new URL('../..', import.meta.url));

/**
 * A field drawn as text: `S` a sheep, `D` a dog, `#` a wall. The sheep has
 * the numbers of content/stock/sheep.json.
 */
async function field(t: ScenarioContext, rows: readonly string[]) {
  const find = (mark: string): FloorPoint[] =>
    rows.flatMap((row, y) => [...row].flatMap((c, x) => (c === mark ? [{ x, y, floor: 0 }] : [])));
  const base = asciiGame(rows);
  const sprite = (base.config.player as { sprite: string }).sprite;
  const spec = asciiGame(rows, {
    config: { allowDiagonal: true, modules: [[flock, {}]] },
    files: { 'content/stock/sheep.json': { ...sheep, sprite } },
  });
  const world = await t.startGame(spec);
  let copy: MapInstance | undefined;
  const dogs: Bot[] = [];
  for (const [i, at] of find('D').entries()) {
    const dog = await world.bot(`dog${i}`);
    dogs.push(dog);
    const id = dog.self().id as EntityId;
    copy = world.server.world.instanceOf(id);
    // Put it on its mark before there are sheep to press on the way.
    const pos = copy?.entities.get(id, Position);
    if (pos !== undefined) copy?.entities.set(id, Position, { ...pos, ...at });
  }
  if (copy === undefined) throw new Error('the field needs a dog');
  const instance = copy;
  const ids = find('S').map((at) => {
    const id = world.server.modules.use('flock').spawn(instance, 'test:sheep', at);
    if (id === null) throw new Error('no room for a sheep');
    return id;
  });
  const at = (id: EntityId | undefined) => {
    const p = id === undefined ? undefined : instance.entities.get(id, Position);
    return { x: p?.x, y: p?.y };
  };
  return { world, instance, dogs, sheep: ids, at };
}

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
    expect(await dog.intent('core:moveTo', { x: 22, y: 9, floor: 0 })).toEqual({ ok: true });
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
    expect(await dog.intent('core:moveTo', { x: 26, y: 12, floor: 0 })).toEqual({ ok: true });
    await world.advance({ ticks: 800 });
    const end = positions();
    expect(end).not.toEqual(start);
    return end;
  };
  expect(await run()).toEqual(await run());
});
