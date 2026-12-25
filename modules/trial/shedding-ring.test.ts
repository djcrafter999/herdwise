import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { driveHome, onTheClock, shutPen } from './bots.ts';
import { sheddingRingDrovers } from './drovers.ts';
import { startNursery } from './field.ts';

scenario('Three dogs part the flock of the Shedding Ring into its two pens and earn a rosette', async (t) => {
  const world = await startNursery(t);
  const { dogs, copy } = await onTheClock(world, ['gyp', 'moss', 'nell'], 'sheddingRing');
  const trial = world.server.modules.use('trial');
  const flock = world.server.modules.use('flock');
  const marked = flock.animals(copy).filter((id) => flock.stockOf(copy, id)?.traits.includes('marked'));
  expect(marked).toHaveLength(5);
  expect(flock.animals(copy)).toHaveLength(10);
  await driveHome(world, copy, dogs, sheddingRingDrovers(copy.grid));
  await shutPen(dogs[0], [[17, 15], [17, 16], [16, 16]]);
  await shutPen(dogs[1] ?? dogs[0], [[26, 15], [26, 16], [27, 16]]);
  const result = trial.run(copy)?.result;
  expect(result?.reason).toBe('pen');
  expect(result?.penned).toBeGreaterThanOrEqual(5);
  expect(['white', 'blue', 'red']).toContain(result?.rosette);
}, 180_000);
