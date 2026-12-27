/**
 * What the `flock` client draws over the field: the rings round a dog, and the signs and marks. As sprites, because
 * lines and shapes are slow on weak computers.
 *
 *   node art-scripts/marks.mjs    -> content/sprites/rings.png and marks.png
 *
 * One pixel here is one pixel of a tile. The frames are listed in modules/flock/marks.ts.
 */
import { Canvas } from './lib/pixelkit.mjs';

const TILE = 32; // flagstone.config.ts tileSize
const EDGE = '#1f3324';
const SIGN = '#fff6d8';
const MARK = '#ffd35c';

const hex = (n) => Math.round(n).toString(16).padStart(2, '0');
/** Shapes in tiles from the middle of a frame, the later ones on top. Each has `has(x, y)`, a colour and an alpha. */
const drawFrame = (sheet, size, col, row, shapes) => {
  const SUB = 4;
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      let [r, g, b, a] = [0, 0, 0, 0];
      for (const { has, color, alpha = 1 } of shapes) {
        let hits = 0;
        for (let i = 0; i < SUB * SUB; i++) {
          const x = (px + ((i % SUB) + 0.5) / SUB - size / 2) / TILE;
          const y = (py + (Math.floor(i / SUB) + 0.5) / SUB - size / 2) / TILE;
          if (has(x, y)) hits++;
        }
        const over = (alpha * hits) / (SUB * SUB);
        if (over === 0) continue;
        const [cr, cg, cb] = [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));
        const sum = over + a * (1 - over);
        [r, g, b] = [[cr, r], [cg, g], [cb, b]].map(([top, under]) => (top * over + under * a * (1 - over)) / sum);
        a = sum;
      }
      if (a > 0) sheet.set(col * size + px, row * size + py, `#${hex(r)}${hex(g)}${hex(b)}${hex(a * 255)}`);
    }
};
const disc = (x, y, r, color) => ({ has: (px, py) => Math.hypot(px - x, py - y) <= r, color });
const box = (x, y, w, h, color) => ({ has: (px, py) => px >= x && px < x + w && py >= y && py < y + h, color });
/** Part of a circle's line; `part` goes from 0 to 1 clockwise from the top. */
const arc = (r, width, color, alpha, isDrawn = () => true) => ({
  has: (x, y) => Math.abs(Math.hypot(x, y) - r) <= width / 2 && isDrawn((Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1),
  color,
  alpha,
});

// Rings: whole for the radius at which a standing dog presses, 2 to 7 tiles, and broken for the one at which a
// crouched dog holds, so that the colour isn't all that tells them apart. Those are the ranges in docs/design.md.
const RADII = [2, 3, 4, 5, 6, 7];
const RING = 2 * 7 * TILE + 8;
const rings = new Canvas(4 * RING, 3 * RING);
for (const [kind, color] of ['#ffffff', '#9ad0ff'].entries())
  for (const [i, radius] of RADII.entries()) {
    const at = kind * RADII.length + i;
    const drawn = (part) => kind === 0 || (part * 16) % 1 < 2 / 3;
    drawFrame(rings, RING, at % 4, Math.floor(at / 4), [arc(radius, 0.12, EDGE, 0.45, drawn), arc(radius, 0.05, color, 0.85, drawn)]);
  }
rings.save('content/sprites/rings.png', 1);

/** Four corners that close in on a tile, each drawn from its own point inward. */
const corner = (dx, dy) =>
  [[EDGE, 0.16], [MARK, 0.08]].flatMap(([color, w]) => [
    box(Math.min(0, -dx * 0.25) - w / 2, -w / 2, 0.25 + w, w, color),
    box(-w / 2, Math.min(0, -dy * 0.25) - w / 2, w, 0.25 + w, color),
  ]);
/** An alarm sign with its strokes: one for a bolt, two for the ram. */
const alarm = (back, ink, strokes) => [
  disc(0, 0, 0.27, EDGE),
  disc(0, 0, 0.21, back),
  ...strokes.flatMap((x) => [box(x - 1 / 32, -5 / 32, 2 / 32, 6 / 32, ink), box(x - 1 / 32, 2 / 32, 2 / 32, 2 / 32, ink)]),
];
/** Rows of pixels, each shorter than the one above it. */
const arrow = [[EDGE, 2 / 32], [SIGN, 0]].flatMap(([color, grow]) =>
  [4, 3, 2, 1].map((half, row) => box(-half / 32 - grow, (row - 2) / 16 - grow, half / 16 + 2 * grow, 1 / 16 + 2 * grow, color)),
);
/** The turf that a goat kicks up on both sides. */
const dug = [-1, 1].flatMap((side) =>
  [0.32, 0.46].map((out) => ({
    has: (x, y) => y >= -0.13 && y <= 0.13 && Math.abs(x - side * (out + ((0.13 - y) / 0.26) * 0.1)) <= 0.045,
    color: '#5f3b20',
  })),
);
const BREATHS = 24;
const breath = (done) => [arc(0.62, 0.1, '#24482f', 0.6, (part) => part >= done), arc(0.62, 0.1, '#f4ecd2', 0.95, (part) => part < done)];

const FRAMES = [
  corner(-1, -1), corner(1, -1), corner(-1, 1), corner(1, 1),
  [disc(0, 0, 0.14, EDGE), disc(0, 0, 0.09, MARK)],
  alarm('#f2a33a', EDGE, [0]),
  alarm('#cf2f2a', SIGN, [-2.5 / 32, 2.5 / 32]),
  [disc(0, 0, 0.09, MARK)],
  dug,
  arrow,
  [disc(0, 0, 0.12, EDGE), disc(0, 0, 0.07, SIGN)],
  // To fill the row of 12.
  [],
  ...Array.from({ length: BREATHS }, (_, i) => breath(i / BREATHS)),
];
const SIZE = 48;
const marks = new Canvas(12 * SIZE, 3 * SIZE);
for (const [i, shapes] of FRAMES.entries()) drawFrame(marks, SIZE, i % 12, Math.floor(i / 12), shapes);
marks.save('content/sprites/marks.png', 1);
