import { capture } from '@flagstone-engine/cli';

/** Reads the main board and the Nursery's, both with the scores that are there. Saves main-board.png and nursery-board.png. */
export const boards = capture(async (c) => {
  await c.admin(`teleport ${c.player.name} 28 18`);
  await c.wait(500);
  await c.player.press('e');
  await c.wait(500);
  await c.shot('main-board');
  await c.player.press('e');
  await c.admin(`teleport ${c.player.name} 38 35`);
  await c.wait(500);
  await c.player.press('e');
  await c.wait(500);
  await c.shot('nursery-board');
});
