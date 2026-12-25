/**
 * The placeholder ground tiles that every map shares, until the fell tileset
 * of M6. The order of the tiles is the template's (map-scripts/world.ts).
 *
 *   node art-scripts/ground.mjs    -> content/tilesets/placeholder-tileset.png
 */
import { scaleFor, tileSheet } from './lib/pixelkit.mjs';

const TILE = 32; // flagstone.config.ts tileSize
const GRID = 16;

const GRASS = ['#64a043', '#71ab4f', '#5a943b'];
const DIRT = ['#b8965e', '#c5a46e', '#a6864f'];
const SAND = ['#dcc68c', '#e6d3a0', '#cdb679'];
const STRAW = ['#dfc56a', '#ecd787', '#c6a94f'];
const STONE = ['#9a9c9e', '#b4b6b6', '#7c7e82'];
const MORTAR = '#4f5156';
const WATER = ['#4f8fc0', '#6aa6d2', '#437fae'];
const LEAF = ['#3f7a35', '#528f44', '#30632a'];
const WOOD = '#8a5a34';
const WOOD_DARK = '#5f3b20';
const WOOD_LIGHT = '#b07a48';
const GLOW = '#f7df8d';
const INK = '#24482f';

const { canvas, tile } = tileSheet({ size: GRID, columns: 4, rows: 3 });
const grass = (t, seed) => t.speckle(GRASS[0], GRASS[1], GRASS[2], seed);
const dirt = (t, seed) => t.speckle(DIRT[0], DIRT[1], DIRT[2], seed);

// 0: grass
tile((t) => grass(t, 1));
// 1: trodden dirt
tile((t) => dirt(t, 2));
// 2: sand
tile((t) => t.speckle(SAND[0], SAND[1], SAND[2], 3));
// 3: straw, the floor of a pen
tile((t) => {
  t.speckle(STRAW[0], STRAW[1], STRAW[2], 4, 0.12);
  for (const [x, y] of [[2, 3], [9, 1], [6, 7], [12, 9], [1, 12], [8, 13]]) t.rect(x, y, 3, 1, STRAW[2]);
});
// 4: drystone wall
tile((t) => {
  t.rect(0, 0, 16, 16, MORTAR);
  for (const [x, y, w, h] of [[0, 0, 5, 3], [6, 0, 6, 3], [13, 0, 3, 3], [0, 4, 3, 3], [4, 4, 5, 3], [10, 4, 6, 3], [0, 8, 6, 3], [7, 8, 4, 3], [12, 8, 4, 3], [0, 12, 4, 3], [5, 12, 6, 3], [12, 12, 4, 3]]) {
    t.rect(x, y, w, h, STONE[0]);
    t.rect(x, y, w, 1, STONE[1]);
    t.rect(x, y + h - 1, w, 1, STONE[2]);
  }
});
// 5: water
tile((t) => {
  t.speckle(WATER[0], WATER[1], WATER[2], 6);
  for (const [x, y] of [[2, 4], [9, 7], [4, 12]]) t.rect(x, y, 4, 1, WATER[1]);
});
// 6: tree
tile((t) => {
  grass(t, 7);
  t.rect(7, 11, 2, 5, WOOD_DARK);
  t.ellipse(7.5, 6, 6, 6, LEAF[2]);
  t.ellipse(7, 5, 5, 4, LEAF[0]);
  t.ellipse(6, 4, 2, 2, LEAF[1]);
});
// 7: door
tile((t) => {
  t.rect(0, 0, 16, 16, WOOD_DARK);
  for (const x of [2, 6, 10]) t.rect(x, 1, 4, 15, x === 6 ? WOOD_LIGHT : WOOD);
  t.rect(11, 8, 2, 2, GLOW);
});
// 8 and 9: stairs up and down
for (const up of [true, false])
  tile((t) => {
    t.rect(0, 0, 16, 16, MORTAR);
    for (let i = 0; i < 4; i++) t.rect(0, i * 4, 16, 3, STONE[up ? [1, 0, 0, 2][i] : [2, 0, 0, 1][i]]);
  });
// 10: the way back to the showground, which is always west of a ring
tile((t) => {
  t.speckle(DIRT[1], GLOW, DIRT[0], 8, 0.2);
  t.art(['..a...', '.aa...', 'aaaaaa', 'aaaaaa', '.aa...', '..a...'], { a: INK }, 5, 5);
});
// 11: hurdle, the fence of a ring and the gate of a pen
tile((t) => {
  grass(t, 9);
  for (const x of [1, 13]) t.rect(x, 3, 2, 12, WOOD_DARK);
  for (const y of [4, 8, 12]) t.rect(0, y, 16, 2, WOOD_LIGHT);
  for (const y of [5, 9, 13]) t.rect(0, y, 16, 1, WOOD);
});

canvas.save('content/tilesets/placeholder-tileset.png', scaleFor(TILE, GRID));
