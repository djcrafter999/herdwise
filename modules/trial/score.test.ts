import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import tarnFell from '../../content/courses/tarn_fell.json' with { type: 'json' };
import { course } from './ascii.ts';
import { rosetteOf, scoreOf } from './score.ts';
import { TrialConfigSchema } from './shared.ts';

const rules = TrialConfigSchema.parse({ postSprite: 'test:post' });
const good = { gatePoints: 12 * 3 * 5, penned: 12, wrong: 0, total: 12, lost: 0, secondsLeft: 100, calm: 90, strays: 1 };

test('R27: every line of the sum', () => {
  expect(scoreOf(good, rules)).toEqual({
    gatePoints: 180,
    penPoints: 480,
    timePoints: 200,
    calm: 90,
    strayPoints: -15,
    wrongPoints: 0,
    score: 935,
  });
});

test('R27: the time counts only when every animal that is not lost is penned', () => {
  expect(scoreOf({ ...good, penned: 11 }, rules).timePoints).toBe(0);
  expect(scoreOf({ ...good, penned: 11, lost: 1 }, rules).timePoints).toBe(200);
  expect(scoreOf({ ...good, penned: 10, lost: 1 }, rules).timePoints).toBe(0);
});

test('R26: an animal in the wrong pen scores nothing and takes 20, and the time counts only when all are right', () => {
  const all = scoreOf(good, rules);
  expect(scoreOf({ ...good, penned: 11, wrong: 1 }, rules)).toMatchObject({ penPoints: all.penPoints - 40, wrongPoints: -20, timePoints: 0 });
});

test('R27: a score stops at 0', () => {
  expect(scoreOf({ ...good, gatePoints: 0, penned: 0, calm: 0, strays: 12 }, rules).score).toBe(0);
});

test('R28: the rosettes on Tarn Fell', () => {
  const rosette = (score: number, penned: number) => rosetteOf({ score, penned, total: 12 }, tarnFell);
  expect(rosette(400, 5)).toBeNull();
  expect(rosette(400, 6)).toBe('white');
  expect(rosette(749, 12)).toBe('white');
  expect(rosette(750, 12)).toBe('blue');
  expect(rosette(899, 12)).toBe('blue');
  expect(rosette(900, 12)).toBe('red');
});

scenario('R27, R28: the end of a run gives the whole sum and the rosette', async (t) => {
  const f = await course(t, ['########', '#..S..S#', '#......#', '#pD....#', '#PPO...#', '########']);
  const [ewe] = f.sheep as [EntityId];
  f.put(ewe, 1, 4);
  expect(await f.dog.intent('trial:use', {})).toEqual({ ok: true });
  await f.world.advance({ ticks: 1 });
  const ended = f.dog.events().find((e) => e.name === 'trial:ended')?.data;
  expect(ended).toEqual(f.run()?.result);
  // One of two is out, so the seconds left earn nothing.
  expect(ended).toMatchObject({ reason: 'pen', penned: 1, total: 2, penPoints: 40, timePoints: 0, calm: 100, score: 140 });
  expect(f.run()?.result?.secondsLeft).toBeGreaterThan(200);
  expect(ended).toMatchObject({ rosette: 'blue' });
});
