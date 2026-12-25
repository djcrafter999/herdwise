import { capture } from '@flagstone-engine/cli';
import { aloneOn } from './start.ts';

/** On the Champions Class a dog barks beside Clegg, who takes exception and bowls it over. Saves champions-class.gif and champions-class.png. */
export const championsClass = capture(async (c) => {
  await aloneOn(c, 'championsClass', { x: 26, y: 3 });
  // Hartley says at most one thing every 6 seconds, and the charge is worth his next.
  await c.wait(6500);
  c.record({ fps: 8 });
  await c.wait(1500);
  await c.player.press('Space');
  await c.wait(1100);
  await c.shot('champions-class');
  await c.wait(3500);
  await c.stop('champions-class');
});
