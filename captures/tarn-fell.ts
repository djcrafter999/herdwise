import { capture } from '@flagstone-engine/cli';
import { aloneOn } from './start.ts';

/** On Tarn Fell a dog runs into the flock, which bolts, and lies down, which settles it. Saves tarn-fell.gif and tarn-fell.png. */
export const tarnFell = capture(async (c) => {
  await aloneOn(c, 'tarnFell', { x: 31, y: 12 });
  c.record({ fps: 8 });
  for (const [x, y] of [[31, 8], [31, 6], [30, 5]] as const) {
    await c.player.click(x, y);
    await c.wait(1100);
  }
  await c.player.press('Space');
  await c.wait(1800);
  await c.shot('tarn-fell');
  await c.player.press('c');
  await c.wait(7000);
  await c.stop('tarn-fell');
});
