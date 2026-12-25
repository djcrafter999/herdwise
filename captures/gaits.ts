import { capture } from '@flagstone-engine/cli';
import { aloneOnTheNursery } from './start.ts';

/** One dog keeps after the flock, which walks, then trots, then bolts. Saves gaits.gif. */
export const gaits = capture(async (c) => {
  await aloneOnTheNursery(c, { x: 33, y: 11 });
  await c.wait(500);
  c.record({ fps: 8 });
  for (const [x, y] of [[31, 9], [29, 8], [27, 7], [25, 6], [23, 6], [21, 6]] as const) {
    await c.player.click(x, y);
    await c.wait(2200);
  }
  await c.stop('gaits');
});
