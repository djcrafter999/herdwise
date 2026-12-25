import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { putAt } from '../trial/field.ts';
import { field } from './field.ts';
import { Animal } from './shared.ts';

const BEAT = 4;
/** A dog that is felt from far off and alarms nobody. */
const DRIVEN = { flightDistance: 30, alarmGainNear: 0, alarmGainFar: 0 };

scenario('R20: a trotting sheep goes round a bog', async (t) => {
  const f = await field(t, [
    '####################',
    '#..................#',
    '#.......bb.........#',
    '#D...S..bb.........#',
    '#.......bb.........#',
    '#..................#',
    '####################',
  ], { ...DRIVEN, alarmDecay: 0 });
  const [sheep] = f.sheep as [EntityId];
  f.flock.setAlarm(f.instance, sheep, 40);
  const seen = new Set<string>();
  for (let i = 0; i < 60; i++) {
    await f.world.advance({ ticks: BEAT });
    const { x, y } = f.at(sheep);
    seen.add(`${x},${y}`);
  }
  expect(f.instance.entities.get(sheep, Animal)?.gait).toBe('trot');
  for (const y of [2, 3, 4]) for (const x of [8, 9]) expect(seen).not.toContain(`${x},${y}`);
  expect(f.at(sheep).x).toBeGreaterThan(10);
});

scenario('R20: a bolting sheep runs into a bog, is stuck for 8 seconds, and has an alarm of 20 afterwards', async (t) => {
  const f = await field(t, ['####################', '#D...S..bb.........#', '####################'], { ...DRIVEN, alarmDecay: 0 });
  const [sheep] = f.sheep as [EntityId];
  const status = () => f.instance.entities.get(sheep, Animal)?.status;
  f.flock.setAlarm(f.instance, sheep, 90);
  await f.dogs[0]?.waitFor(() => status() === 'bogged', { what: 'the bog', timeoutTicks: 60 });
  const began = f.world.tick;
  await f.world.advance({ ticks: 155 });
  expect(status()).toBe('bogged');
  expect(f.at(sheep)).toEqual({ x: 8, y: 1 });
  expect(f.alarm(sheep)).toBe(90);
  await f.dogs[0]?.waitFor(() => status() !== 'bogged', { what: 'the end of it', timeoutTicks: 10 });
  expect(f.world.tick - began).toBeGreaterThanOrEqual(156);
  expect(f.world.tick - began).toBeLessThanOrEqual(164);
  expect(f.alarm(sheep)).toBe(20);
  // Calm now, it doesn't go on into the next bog tile.
  await f.world.advance({ ticks: 20 * BEAT });
  expect(f.at(sheep)).toEqual({ x: 8, y: 1 });
  expect(status()).toBe(null);
});

/** A calm sheep that has stood in bracken for 3 seconds, and a dog out of reach. */
async function gone(t: Parameters<Parameters<typeof scenario>[1]>[0]) {
  const f = await field(t, [
    '######################',
    '#.........fff........#',
    '#D........fsf........#',
    '#.........fff........#',
    '######################',
  ]);
  const [sheep] = f.sheep as [EntityId];
  const [dog] = f.dogs;
  if (dog === undefined) throw new Error('no dog');
  const status = () => f.instance.entities.get(sheep, Animal)?.status;
  await f.world.advance({ ticks: 50 });
  expect(status()).toBe(null);
  await f.world.advance({ ticks: 20 });
  expect(status()).toBe('gone_to_ground');
  return { ...f, id: sheep, dog, status };
}

scenario('R21: a calm sheep goes to ground after 3 seconds in bracken and ignores a dog 4 tiles away', async (t) => {
  const f = await gone(t);
  putAt(f.instance, f.dog, 7, 2);
  await f.world.advance({ ticks: 40 * BEAT });
  expect(f.at(f.id)).toEqual({ x: 11, y: 2 });
  expect(f.alarm(f.id)).toBe(0);
  expect(f.status()).toBe('gone_to_ground');
});

scenario('R21: a standing dog 2 tiles away flushes it', async (t) => {
  const f = await gone(t);
  putAt(f.instance, f.dog, 9, 2);
  await f.world.advance({ ticks: 4 * BEAT });
  expect(f.status()).toBe(null);
  expect(f.at(f.id).x).toBeGreaterThan(11);
});

scenario('R21: a bark flushes it', async (t) => {
  const f = await gone(t);
  putAt(f.instance, f.dog, 6, 2);
  await f.world.advance({ ticks: 2 * BEAT });
  expect(f.status()).toBe('gone_to_ground');
  expect(await f.dog.intent('flock:bark', {})).toEqual({ ok: true });
  await f.world.advance({ ticks: 4 * BEAT });
  expect(f.status()).toBe(null);
  expect(f.at(f.id).x).toBeGreaterThan(11);
  expect(f.alarm(f.id)).toBeGreaterThan(30);
});

scenario('R22: nothing enters a beck, a dog sees across it, and a ford takes it 8 ticks', async (t) => {
  const f = await field(t, ['##############', '#S.D.w.......#', '##############'], { flightDistance: 1 });
  const [dog] = f.dogs;
  expect(await dog?.moveTo(4, 1)).toEqual({ ok: true });
  expect(await dog?.intent('core:step', { dir: 'east' })).toMatchObject({ ok: false, code: 'blocked' });
  expect(f.instance.canSee({ x: 4, y: 1, floor: 0 }, { x: 7, y: 1 })).toBe(true);
  // A bolting sheep that is driven at the beck stops there too.
  const driven = await field(t, ['##############', '#D.S.w.......#', '##############'], { ...DRIVEN, alarmDecay: 0 });
  driven.flock.setAlarm(driven.instance, driven.sheep[0] as EntityId, 100);
  await driven.world.advance({ ticks: 30 * BEAT });
  expect(driven.at(driven.sheep[0])).toEqual({ x: 4, y: 1 });

  const ford = await field(t, ['##############', '#Doo.........#', '##############']);
  const [wader] = ford.dogs;
  expect(await wader?.intent('core:step', { dir: 'east' })).toEqual({ ok: true });
  const began = ford.world.tick;
  await wader?.waitFor(() => wader.self().x === 2, { what: 'the far side of the tile' });
  expect(ford.world.tick - began).toBe(8);
});

test('the tiles of the game carry the tags and costs that the rules read', () => {
  const file = fileURLToPath(new URL('../../content/tilesets/fell_placeholder.tileset.json', import.meta.url));
  const { tiles } = JSON.parse(readFileSync(file, 'utf8')) as { tiles: Record<string, { tags?: string[]; moveCost?: number; blocksMove?: boolean }> };
  const of = (tag: string) => Object.values(tiles).filter((tile) => tile.tags?.includes(tag));
  expect(of('bog').map((tile) => tile.moveCost)).toEqual([3]);
  expect(of('bracken')).toHaveLength(1);
  for (const tag of ['ford', 'pond']) expect(of(tag).map((tile) => tile.moveCost), tag).toEqual([2]);
  expect(of('beck').length).toBeGreaterThan(0);
  for (const tile of of('beck')) expect(tile).toMatchObject({ blocksMove: true });
  for (const tile of of('beck')) expect(tile).not.toHaveProperty('blocksSight');
});
