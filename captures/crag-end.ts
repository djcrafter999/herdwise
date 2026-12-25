import { capture } from '@flagstone-engine/cli';
import { aloneOn } from './start.ts';

/** On Crag End a dog walks up to a goat, which digs in after three seconds and gives way to a bark. Saves crag-end.gif and crag-end.png. */
export const cragEnd = capture(async (c) => {
  await aloneOn(c, 'cragEnd', { x: 22, y: 14 });
  c.record({ fps: 8 });
  for (const [x, y, ms] of [[24, 12, 1200], [26, 11, 1200], [27, 11, 1200], [28, 11, 4200]] as const) {
    // A goat may stand there by now, and then the dog stops beside it.
    await c.player.click(x, y);
    await c.wait(ms);
  }
  await c.shot('crag-end');
  await c.player.press('Space');
  await c.wait(3000);
  await c.stop('crag-end');
});
