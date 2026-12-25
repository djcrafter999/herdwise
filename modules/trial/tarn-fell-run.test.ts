import { Position } from '@flagstone-engine/sim';
import { type ScenarioContext, scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import tarnFell from '../../content/courses/tarn_fell.json' with { type: 'json' };
import { drive, onTheClock, shutPen } from './bots.ts';
import { tarnFellDrovers } from './drovers.ts';
import { startNursery } from './field.ts';

/** Two dogs work Tarn Fell from the bell to the pen. One of them may bark whenever the flock is at the bridge. */
async function work(t: ScenarioContext, { barks }: { readonly barks: boolean }) {
  const world = await startNursery(t);
  const { dogs, copy } = await onTheClock(world, ['gyp', 'moss'], 'tarnFell');
  const flock = world.server.modules.use('flock');
  const trial = world.server.modules.use('trial');
  const drovers = tarnFellDrovers(copy.grid);
  const run = () => trial.run(copy);
  const atBridge = (): boolean =>
    flock.animals(copy).filter((id) => {
      const pos = copy.entities.get(id, Position);
      return pos !== undefined && pos.x >= 22 && pos.x <= 31 && pos.y >= 20 && pos.y <= 26;
    }).length >= 6;
  let barked = 0;
  while (run()?.phase === 'running' && trial.penned(copy) + (run()?.lost ?? 0) < 12) {
    if (barks && atBridge() && (await dogs[0].intent('flock:bark', {})).ok) barked += 1;
    await drive(world, copy, dogs, drovers);
  }
  if (run()?.phase === 'running') await shutPen(dogs[0], [[55, 42], [55, 41], [56, 41], [55, 43]]);
  return { result: run()?.result, barked };
}

scenario('Two quiet dogs earn blue on Tarn Fell, the same every time, and less when one barks at the bridge (R2, R28, R31)', async (t) => {
  const { result, barked } = await work(t, { barks: false });
  expect(barked).toBe(0);
  expect(result).toMatchObject({ reason: 'pen', penned: 12, gatePoints: 180 });
  expect(result?.score).toBeGreaterThanOrEqual(tarnFell.blueMark);
  expect(['blue', 'red']).toContain(result?.rosette);
  expect((await work(t, { barks: false })).result).toEqual(result);

  const loud = await work(t, { barks: true });
  expect(loud.barked).toBeGreaterThan(0);
  expect(loud.result?.score).toBeLessThan(result?.score ?? 0);
}, 120_000);
