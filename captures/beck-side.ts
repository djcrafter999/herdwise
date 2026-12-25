import { capture } from '@flagstone-engine/cli';
import { aloneOn } from './start.ts';

/** A dog walks the geese of Beck Side out of their yard and into the lane, in file. Saves beck-side.gif and beck-side.png. */
export const beckSide = capture(async (c) => {
  await aloneOn(c, 'beckSide', { x: 4, y: 24 });
  c.record({ fps: 8 });
  for (const [x, y, ms] of [[5, 23, 2500], [6, 22, 2500], [7, 21, 2500], [8, 19, 2500], [9, 17, 2500]] as const) {
    // A goose may stand there by now, and then the dog stops beside it.
    await c.player.click(x, y);
    await c.wait(ms);
  }
  await c.shot('beck-side');
  await c.wait(1500);
  await c.stop('beck-side');
});
