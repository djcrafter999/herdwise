import { capture } from '@flagstone-engine/cli';
import { aloneOn } from './start.ts';

/** On the Shedding Ring a dog brings ten sheep, five of them marked, down to the gate. Saves shedding-ring.gif and shedding-ring.png. */
export const sheddingRing = capture(async (c) => {
  await aloneOn(c, 'sheddingRing', { x: 21, y: 3 });
  c.record({ fps: 8 });
  for (const [x, y, ms] of [[20, 4, 1500], [22, 5, 1800], [21, 6, 2000], [20, 7, 2000], [22, 8, 2500], [21, 9, 2500]] as const) {
    // A sheep may stand there by now, and then the dog stops beside it.
    await c.player.click(x, y);
    await c.wait(ms);
  }
  await c.shot('shedding-ring');
  await c.stop('shedding-ring');
});
