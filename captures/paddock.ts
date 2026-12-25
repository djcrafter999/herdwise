import { capture } from '@flagstone-engine/cli';

/** A dog walks into the paddock, goes round Dot's ducks and barks at them. Saves paddock.gif and paddock.png. */
export const paddock = capture(async (c) => {
  const go = async (x: number, y: number, ms: number): Promise<void> => {
    // The ducks are in the way as often as not, so a click will do: nobody has to get there.
    await c.player.click(x, y);
    await c.wait(ms);
  };
  await c.admin(`teleport ${c.player.name} 17 28`);
  await c.wait(800);
  c.record({ fps: 8 });
  await c.wait(400);
  await go(14, 30, 1200);
  await go(11, 32, 1500);
  await c.shot('paddock');
  await c.player.press('Space');
  await c.wait(2500);
  await go(8, 27, 2000);
  await c.stop('paddock');
});
