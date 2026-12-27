import { capture } from '@flagstone-engine/cli';
import { aloneOn } from './start.ts';

/** A dog stands in front of Clegg, who snorts under a sign with two strokes before he charges. Saves ram-sign.gif. */
export const ramSign = capture(async (c) => {
  await aloneOn(c, 'championsClass', { x: 27, y: 6 });
  // The sheep leave the tile in front of him.
  await c.wait(3000);
  await c.admin(`teleport ${c.player.name} 27 6`);
  c.record({ fps: 10 });
  await c.wait(2500);
  await c.stop('ram-sign');
});
