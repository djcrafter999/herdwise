import { capture } from '@flagstone-engine/cli';
import { aloneOnTheNursery } from './start.ts';

/** A dog barks among the sheep: the ring goes out as far as the bark, and the sheep that run raise dust. Saves effects.gif. */
export const effects = capture(async (c) => {
  await aloneOnTheNursery(c, { x: 26, y: 12 });
  await c.player.click(26, 8);
  await c.wait(1300);
  c.record({ fps: 10 });
  await c.wait(300);
  await c.player.press('Space');
  await c.wait(250);
  await c.shot('bark-ring');
  await c.player.click(25, 6);
  await c.wait(3500);
  await c.stop('effects');
});
