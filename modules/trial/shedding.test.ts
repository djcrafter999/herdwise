import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { course } from './ascii.ts';
import { putAt } from './field.ts';
import { Card } from './shared.ts';

/** Pen A on the west with its post `O`, pen B on the east with its post `R`, two marked sheep and two others far from the dog. */
const RING = ['##############', '#M.M......S.S#', '#............#', '#............#', '#PPpO....RqQQ#', '#PP###..###QQ#', '#............#', '#.....D......#'];
const BESIDE_A = [4, 3] as const;
const BESIDE_B = [9, 3] as const;

scenario('R26: a marked sheep in pen A scores 40, and in pen B it scores nothing and takes 20', async (t) => {
  const inA = await course(t, RING);
  const [first] = inA.marked as [EntityId];
  const [other] = inA.sheep as [EntityId];
  inA.put(first, 1, 5);
  inA.put(other, 12, 5);
  for (const [x, y] of [BESIDE_A, BESIDE_B]) {
    putAt(inA.copy, inA.dog, x, y);
    expect(await inA.dog.intent('trial:use', {})).toEqual({ ok: true });
  }
  expect(inA.run()?.result).toMatchObject({ penned: 2, wrong: 0, penPoints: 80, wrongPoints: 0 });

  const inB = await course(t, RING);
  inB.put(inB.marked[0] as EntityId, 12, 4);
  inB.put(inB.marked[1] as EntityId, 1, 5);
  for (const [x, y] of [BESIDE_A, BESIDE_B]) {
    putAt(inB.copy, inB.dog, x, y);
    expect(await inB.dog.intent('trial:use', {})).toEqual({ ok: true });
  }
  expect(inB.run()?.result).toMatchObject({ penned: 1, wrong: 1, penPoints: 40, wrongPoints: -20 });
});

scenario('R26: the run goes on after one pen is shut, and ends when the second one is', async (t) => {
  const f = await course(t, RING);
  f.put(f.marked[0] as EntityId, 1, 5);
  putAt(f.copy, f.dog, ...BESIDE_A);
  expect(await f.dog.intent('trial:use', {})).toEqual({ ok: true });
  expect(f.run()?.phase).toBe('running');
  expect(f.copy.grid.blocksMove(3, 4, 0)).toBe(true);
  expect(f.copy.grid.blocksMove(10, 4, 0)).toBe(false);
  expect(await f.dog.intent('trial:use', {})).toMatchObject({ ok: false, code: 'pen_shut' });
  await f.world.advance({ ticks: 1 });
  expect(f.copy.entities.get(f.dog.self().id as EntityId, Card)?.run?.pens).toEqual([
    { side: 'A', penned: 1, total: 2, wrong: 0, shut: true },
    { side: 'B', penned: 0, total: 2, wrong: 0, shut: false },
  ]);

  putAt(f.copy, f.dog, ...BESIDE_B);
  expect(await f.dog.intent('trial:use', {})).toMatchObject({ ok: false, code: 'pen_empty' });
  f.put(f.sheep[0] as EntityId, 12, 5);
  expect(await f.dog.intent('trial:use', {})).toEqual({ ok: true });
  expect(f.run()).toMatchObject({ phase: 'over', result: { reason: 'pen', penned: 2, wrong: 0 } });
  const closed = f.dog.events().flatMap((e) => (e.name === 'trial:penClosed' ? [(e.data as { side: string }).side] : []));
  expect(closed).toEqual(['A', 'B']);

  // R31: the next run finds both pens open.
  putAt(f.copy, f.dog, 2, 9);
  expect(await f.dog.intent('trial:use', {})).toEqual({ ok: true });
  for (const x of [3, 10]) expect(f.copy.grid.blocksMove(x, 4, 0)).toBe(false);
});

scenario('R26: with two pens the clock can still end the run', async (t) => {
  const f = await course(t, RING, { numbers: { clockS: 10 } });
  await f.world.advance({ seconds: 9 });
  f.put(f.sheep[0] as EntityId, 1, 5);
  await f.world.advance({ seconds: 2 });
  expect(f.run()?.result).toMatchObject({ reason: 'time', penned: 0, wrong: 1, wrongPoints: -20 });
});

scenario('R5: marked sheep and the others keep together as one flock', async (t) => {
  const f = await course(t, ['################', '#M......S......#', '#..............#', '#..............#', '#PPp...........#', '#PPO...........#', '#..............#']);
  const gap = (): number => Math.abs((f.at(f.marked[0] as EntityId)?.x ?? 0) - (f.at(f.sheep[0] as EntityId)?.x ?? 0));
  expect(gap()).toBe(7);
  await f.world.advance({ seconds: 8 });
  expect(gap()).toBeLessThanOrEqual(3);
});
