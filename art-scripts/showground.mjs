/**
 * The showground's placeholder tiles and its noticeboard, until the fell tileset of M6.
 *
 *   node art-scripts/showground.mjs    -> content/tilesets/showground-placeholder.png and content/sprites/noticeboard.png and valley-cup.png
 */
import { Canvas, scaleFor, tileSheet } from './lib/pixelkit.mjs';

const TILE = 32; // flagstone.config.ts tileSize
const GRID = 16;

const TURF = ['#6fae4a', '#7dba56', '#64a242'];
const PATH = ['#c9ab72', '#d6ba84', '#b8995f'];
const CANVAS = '#f4ecd2';
const SHADE = '#d8c99c';
const STRIPE = '#c0453a';
const INK = '#24482f';
const WOOD = '#8a5a34';
const WOOD_DARK = '#5f3b20';
const WOOD_LIGHT = '#b07a48';
const GOLD = '#e8b84a';
const STONE = '#8d8f94';
const PORTAL = '#f7df8d';

const { canvas, tile } = tileSheet({ size: GRID, columns: 4, rows: 3 });
const turf = (t, seed) => t.speckle(TURF[0], TURF[1], TURF[2], seed);
const path = (t, seed) => t.speckle(PATH[0], PATH[1], PATH[2], seed);

// 0: mown turf
tile((t) => turf(t, 1));
// 1: trodden path
tile((t) => path(t, 2));
// 2: tent roof, striped canvas
tile((t) => {
  t.rect(0, 0, 16, 16, CANVAS);
  for (const x of [0, 8]) t.rect(x, 0, 4, 16, STRIPE);
  t.rect(0, 15, 16, 1, SHADE);
});
// 3: tent front, with a scalloped edge
tile((t) => {
  t.rect(0, 0, 16, 16, SHADE);
  for (let x = 0; x < 16; x += 4) {
    const colour = x % 8 === 0 ? STRIPE : CANVAS;
    t.rect(x, 0, 4, 4, colour);
    t.rect(x + 1, 4, 2, 1, colour);
  }
  t.rect(0, 14, 16, 2, WOOD);
});
// 4: table with a cloth and papers
tile((t) => {
  path(t, 4);
  t.rect(1, 4, 14, 9, INK);
  t.rect(1, 4, 14, 7, CANVAS);
  t.rect(3, 5, 4, 5, '#ffffff');
  t.rect(4, 6, 2, 1, STONE);
  t.rect(4, 8, 2, 1, STONE);
  t.rect(10, 6, 3, 3, GOLD);
});
// 5: grandstand bench with people on it
tile((t) => {
  t.rect(0, 0, 16, 16, WOOD);
  for (const y of [7, 15]) t.rect(0, y, 16, 1, WOOD_DARK);
  for (const y of [6, 14]) t.rect(0, y, 16, 1, WOOD_LIGHT);
  for (const [x, y, coat] of [[1, 0, '#4a6fa5'], [6, 0, '#7a5b8f'], [11, 0, '#5e7d4a'], [3, 8, '#a5564a'], [9, 8, '#8a7a4a']]) {
    t.rect(x + 1, y, 2, 2, '#e8bd94');
    t.rect(x, y + 2, 4, 4, coat);
  }
});
// 6: commentary box
tile((t) => {
  t.rect(0, 0, 16, 16, INK);
  t.rect(1, 1, 14, 5, '#35653f');
  t.rect(1, 7, 14, 5, '#a9cfe0');
  t.rect(7, 7, 2, 5, INK);
  t.rect(1, 13, 14, 2, WOOD);
});
// 7: hurdle, shut across a gate or round the paddock
tile((t) => {
  turf(t, 5);
  for (const x of [1, 13]) t.rect(x, 3, 2, 12, WOOD_DARK);
  for (const y of [4, 8, 12]) t.rect(0, y, 16, 2, WOOD_LIGHT);
  for (const y of [5, 9, 13]) t.rect(0, y, 16, 1, WOOD);
});
// 8: gate post with bunting
tile((t) => {
  turf(t, 6);
  t.rect(5, 1, 6, 15, WOOD_DARK);
  t.rect(6, 1, 4, 14, WOOD_LIGHT);
  t.rect(4, 0, 8, 2, WOOD);
  t.art(['rrr..ccc..rrr..c', '.r....c....r....'], { r: STRIPE, c: CANVAS }, 0, 3);
});
// 9: the Shield on its stand
tile((t) => {
  path(t, 7);
  t.rect(6, 12, 4, 4, WOOD_DARK);
  t.rect(3, 1, 10, 7, GOLD);
  t.rect(4, 8, 8, 2, GOLD);
  t.rect(6, 10, 4, 2, GOLD);
  t.rect(5, 3, 6, 4, '#c98a2e');
  t.rect(7, 4, 2, 2, CANVAS);
});
// 10: the way out to a course
tile((t) => {
  t.speckle(PATH[1], PORTAL, PATH[0], 8, 0.2);
  t.art(['..aa..', '.aaaa.', 'aaaaaa', '..aa..', '..aa..', '..aa..'], { a: INK }, 5, 4);
});

// 11: the empty stand for the Valley Cup
tile((t) => {
  path(t, 9);
  t.rect(3, 9, 10, 7, WOOD);
  t.rect(3, 9, 10, 1, WOOD_LIGHT);
  t.rect(2, 7, 12, 2, INK);
  t.rect(5, 11, 6, 3, GOLD);
  t.rect(6, 12, 4, 1, WOOD_DARK);
});

canvas.save('content/tilesets/showground-placeholder.png', scaleFor(TILE, GRID));

// A painted show board. A module puts it on the map, so it is a sprite.
const board = new Canvas(GRID, GRID);
board.rect(2, 11, 2, 5, WOOD_DARK);
board.rect(12, 11, 2, 5, WOOD_DARK);
board.rect(0, 1, 16, 11, INK);
board.rect(1, 2, 14, 9, CANVAS);
board.rect(3, 3, 10, 1, INK);
for (const y of [5, 7, 9]) {
  board.rect(3, y, 7, 1, STONE);
  board.rect(11, y, 2, 1, STRIPE);
}
board.save('content/sprites/noticeboard.png', scaleFor(TILE, GRID));

// The Valley Cup, for its stand (tile 11). It comes and goes, so it is a sprite.
const cup = new Canvas(GRID, GRID);
cup.rect(4, 0, 8, 5, GOLD);
cup.rect(5, 0, 2, 4, '#fbe39a');
cup.rect(5, 5, 6, 1, GOLD);
cup.rect(2, 1, 2, 1, GOLD);
cup.rect(2, 1, 1, 3, GOLD);
cup.rect(3, 3, 1, 1, GOLD);
cup.rect(12, 1, 2, 1, GOLD);
cup.rect(13, 1, 1, 3, GOLD);
cup.rect(12, 3, 1, 1, GOLD);
cup.rect(7, 6, 2, 1, '#c98a2e');
cup.rect(5, 7, 6, 1, '#c98a2e');
cup.save('content/sprites/valley-cup.png', scaleFor(TILE, GRID));
