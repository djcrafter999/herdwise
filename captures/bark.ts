import { capture } from '@flagstone-engine/cli';
import { aloneOnTheNursery } from './start.ts';

/** A dog barks at the flock, tries again too soon and waits for its breath. Saves bark.gif and bark.png. */
export const bark = capture(async (c) => {
  await aloneOnTheNursery(c, { x: 28, y: 12 });
  await c.wait(400);
  c.record({ fps: 8 });
  await c.wait(600);
  await c.player.press('Space');
  await c.wait(1500);
  await c.player.press('Space');
  await c.wait(400);
  await c.shot('bark');
  await c.wait(6500);
  await c.stop('bark');
});
