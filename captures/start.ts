import type { CaptureContext } from '@flagstone-engine/cli';

/** Takes the browser player alone to the Nursery Field, starts a run and puts it on a tile of the field. */
export async function aloneOnTheNursery(c: CaptureContext, at: { readonly x: number; readonly y: number }): Promise<void> {
  await c.admin(`teleport ${c.player.name} 21 9`);
  await c.player.walkTo(21, 9);
  await c.player.click(22, 9);
  await c.waitFor(async () => (await c.player.at()).y > 20, {
    message: 'The player is not on the field.',
  });
  // The view follows.
  await c.wait(500);
  await c.player.walkTo(5, 24);
  await c.player.press('e');
  // The bell rings for 3 seconds.
  await c.wait(4000);
  await c.admin(`teleport ${c.player.name} ${at.x} ${at.y}`);
  await c.wait(500);
}
