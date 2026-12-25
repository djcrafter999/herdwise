import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import goose from '../../content/stock/goose.json' with { type: 'json' };
import { putAt } from '../trial/field.ts';
import { field } from './field.ts';

const BEAT = 4;
/** Open ground inside a wall, with some rows drawn on it. */
const open = (width: number, above: number, rows: readonly string[], below = above): string[] => {
  const row = (text = '') => `#${text.padEnd(width - 2, '.')}#`;
  return ['#'.repeat(width), ...Array<string>(above).fill(row()), ...rows.map(row), ...Array<string>(below).fill(row()), '#'.repeat(width)];
};

/** From the first to the last, along x. */
const length = (places: readonly { x: number }[]): number => Math.max(...places.map(({ x }) => x)) - Math.min(...places.map(({ x }) => x)) + 1;

/** The most that walk side by side anywhere along a file that goes east. */
const abreast = (places: readonly { x: number }[]): number => Math.max(...places.map(({ x }) => places.filter((other) => other.x === x).length));

scenario('R23: 14 geese pressed from behind string out in a file, nowhere more than 2 wide, within 10 seconds', async (t) => {
  const f = await field(t, open(60, 9, ['.......SSSSS', '..D....SSSSS', '........SSSS']), goose);
  const [dog] = f.dogs;
  const places = () => f.sheep.map((id) => f.at(id) as { x: number; y: number });
  expect(places()).toHaveLength(14);
  expect(abreast(places())).toBe(3);
  const inFile = (): boolean => abreast(places()) <= 2 && length(places()) >= 14;
  for (let beats = 0; beats < 50 && !inFile(); beats++) {
    // The dog keeps 3 tiles behind the last goose, in the middle.
    const x = Math.min(...places().map((at) => at.x)) - 3;
    const y = Math.round(places().reduce((sum, at) => sum + at.y, 0) / 14);
    void dog?.intent('core:moveTo', { x: Math.max(1, x), y, floor: 0 });
    await f.world.advance({ ticks: BEAT });
  }
  expect(abreast(places())).toBeLessThanOrEqual(2);
  expect(length(places())).toBeGreaterThanOrEqual(14);
});

scenario('R23: a goose that a dog has made bolt adds 5 alarm a beat to the goose beside it, and to none farther than 2 tiles', async (t) => {
  const f = await field(t, open(30, 6, ['D............SS...S']), goose);
  const [wild, near, far] = f.sheep as [EntityId, EntityId, EntityId];
  f.flock.setAlarm(f.instance, wild, 100);
  for (const id of [near, far]) f.flock.setAlarm(f.instance, id, 20);
  await f.world.advance({ ticks: BEAT });
  const before = f.alarm(near) - f.alarm(far);
  await f.world.advance({ ticks: 2 * BEAT });
  expect(f.alarm(near) - f.alarm(far)).toBe(before + 2 * 5);
  // Panic doesn't feed itself: with no dog about they all calm down again.
  await f.world.advance({ seconds: 40 });
  expect([wild, near, far].map(f.alarm)).toEqual([0, 0, 0]);
});

scenario('R23: a goose 3 tiles from a pond walks onto it, stays for one dog and leaves for two', async (t) => {
  const f = await field(t, open(24, 4, ['.D........pppp', '.D.....S..pppp', '..........pppp']), goose);
  const [id] = f.sheep as [EntityId];
  const [one, two] = f.dogs as [(typeof f.dogs)[number], (typeof f.dogs)[number]];
  const wet = (): boolean => f.at(id).x as number >= 11 && (f.at(id).x as number) <= 14 && (f.at(id).y as number) >= 5 && (f.at(id).y as number) <= 7;
  expect(wet()).toBe(false);
  await f.world.advance({ seconds: 5 });
  expect(wet()).toBe(true);
  const { x, y } = f.at(id) as { x: number; y: number };
  putAt(f.instance, one, x + 2, y);
  await f.world.advance({ seconds: 5 });
  expect(f.at(id)).toEqual({ x, y });
  expect(f.alarm(id)).toBe(0);
  putAt(f.instance, two, x + 2, y + 1);
  await one.waitFor(() => !wet(), { what: 'the goose to leave the pond', timeoutTicks: 200 });
  // Every step into the water splashes, a dog's too.
  await f.world.advance({ ticks: 1 });
  const splashes = one.events().filter((e) => e.name === 'flock:splashed').map((e) => e.data as { entity: number; water: string });
  expect(splashes.length).toBeGreaterThan(0);
  expect(splashes.every(({ water }) => water === 'pond')).toBe(true);
});
