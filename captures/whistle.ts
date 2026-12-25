import { capture } from '@flagstone-engine/cli';

/**
 * A team-mate marks a tile by the ducks, then the player marks one. Saves
 * whistle.gif and whistle.png.
 */
export const whistle = capture(async (c) => {
  const moss = await c.bot('moss');
  await c.admin(`teleport ${c.player.name} 10 28`);
  await c.admin('teleport moss 13 27');
  await c.wait(1000);
  await moss.intent('parties:invite', { name: c.player.name });
  await c.wait(500);
  // The eighth button of the page is the invitation's Join. The plain Enter key opens the chat (issue #92).
  for (let i = 0; i < 8; i++) await c.player.press('Tab');
  await c.player.press('NumpadEnter');
  await c.wait(1000);
  c.record({ fps: 8 });
  await c.wait(400);
  const answer = await moss.intent('flock:whistle', { x: 7, y: 27 });
  c.expect(answer.ok, 'moss could not whistle');
  await c.wait(1200);
  await c.shot('whistle');
  await c.wait(1500);
  await c.player.click(11, 30);
  await c.player.press('q');
  await c.wait(4500);
  await c.stop('whistle');
});
