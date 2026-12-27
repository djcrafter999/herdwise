import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import rings from '../../content/sprites/rings.sprite.json' with { type: 'json' };
import signs from '../../content/sprites/marks.sprite.json' with { type: 'json' };
import { breath, mark, ring } from './marks.ts';

/** How many frames a sheet has, from the size in the head of its PNG. */
const framesOf = ({ image, frameWidth, frameHeight }: typeof rings): number => {
  const png = readFileSync(new URL(`../../content/sprites/${image}`, import.meta.url));
  return Math.floor(png.readUInt32BE(16) / frameWidth) * Math.floor(png.readUInt32BE(20) / frameHeight);
};
const at = { floor: 0 };

test('R3, R12: a ring reaches exactly as far as the dog does, and one that holds has a look of its own', () => {
  const frames = new Set<number>();
  for (const holds of [false, true])
    for (const tiles of [1, 2, 3, 4, 4.4, 5, 7, 9]) {
      const item = ring(tiles, holds, 3.5, 4.5, at);
      if (item.kind !== 'sprite') throw new Error('not a sprite');
      // Frames 0 to 5 are drawn at 2 to 7 tiles, and 6 to 11 again.
      expect(((item.frame % 6) + 2) * (item.scale ?? 1)).toBeCloseTo(tiles);
      expect(item.frame).toBeLessThan(framesOf(rings));
      expect(item.frame >= 6).toBe(holds);
      frames.add(item.frame);
    }
  expect(frames.size).toBe(10);
});

test('R11: the arc goes on from an empty one, and every sign is on the sheet', () => {
  const frame = (done: number) => (breath(done, 0, 0, at) as { frame: number }).frame;
  expect([0, 0.5, 0.999, 1].map(frame)).toEqual([12, 24, 35, 35]);
  expect(frame(1)).toBeLessThan(framesOf(signs));
  expect(mark('mate', 1, 2, at)).toEqual({ kind: 'sprite', sprite: 'herdwise:marks', frame: 10, x: 1, y: 2, floor: 0 });
});
