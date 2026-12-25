import { capture } from '@flagstone-engine/cli';
import { aloneOnTheNursery } from './start.ts';

/** A dog runs into the flock, which bolts, and lies down, which settles it. Saves crouch.gif and crouch.png. */
export const crouch = capture(async (c) => {
  await aloneOnTheNursery(c, { x: 27, y: 13 });
  c.record({ fps: 8 });
  for (const [x, y] of [[26, 8], [25, 7], [24, 7]] as const) {
    await c.player.click(x, y);
    await c.wait(1500);
  }
  await c.player.press('c');
  await c.wait(1500);
  await c.shot('crouch');
  await c.wait(2500);
  // One click stands it up and walks it off.
  await c.player.walkTo(27, 10);
  await c.wait(1000);
  await c.stop('crouch');
});
