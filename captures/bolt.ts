import { capture } from '@flagstone-engine/cli';
import { aloneOnTheNursery } from './start.ts';

/** A dog runs into the flock, which bolts and scatters. Saves bolt.gif. */
export const bolt = capture(async (c) => {
  await aloneOnTheNursery(c, { x: 27, y: 13 });
  c.record({ fps: 8 });
  for (const [x, y] of [[26, 8], [25, 6], [23, 5], [21, 6], [19, 7]] as const) {
    await c.player.click(x, y);
    await c.wait(1800);
  }
  await c.wait(2000);
  await c.stop('bolt');
});
