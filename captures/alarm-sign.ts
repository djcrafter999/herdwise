import { capture } from '@flagstone-engine/cli';
import { aloneOnTheNursery } from './start.ts';

/** A dog runs through the flock: the sheep that bolt have an alarm sign, the others don't. Saves alarm-sign.png. */
export const alarmSign = capture(async (c) => {
  await aloneOnTheNursery(c, { x: 27, y: 13 });
  await c.player.click(26, 8);
  await c.wait(1500);
  await c.player.press('Space');
  await c.player.click(25, 6);
  await c.wait(2500);
  await c.shot('alarm-sign');
});
