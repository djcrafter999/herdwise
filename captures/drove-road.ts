import { capture } from '@flagstone-engine/cli';
import { aloneOn } from './start.ts';

/** On the Drove Road a dog starts twenty sheep out of the fold and along the road. Saves drove-road.gif and drove-road.png. */
export const droveRoad = capture(async (c) => {
  await aloneOn(c, 'droveRoad', { x: 11, y: 20 });
  c.record({ fps: 8 });
  for (const [x, y, ms] of [[13, 20, 1500], [15, 22, 1800], [17, 19, 1800], [19, 21, 2000], [21, 20, 2000], [23, 19, 2500], [24, 21, 2500]] as const) {
    // A sheep may stand there by now, and then the dog stops beside it.
    await c.player.click(x, y).catch(() => undefined);
    await c.wait(ms);
  }
  await c.shot('drove-road');
  await c.stop('drove-road');
});
