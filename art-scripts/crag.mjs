/**
 * Placeholder tiles for the crags of Crag End, until the fell tileset of M6.
 *
 *   node art-scripts/crag.mjs    -> content/tilesets/crag-placeholder.png
 */
import { scaleFor, tileSheet } from './lib/pixelkit.mjs';

const TILE = 32; // flagstone.config.ts tileSize
const GRID = 16;

const LEDGE = ['#a39e93', '#b3aea2', '#8f8a80'];
const ROCK = ['#5d5a5e', '#6b686c', '#4a474c'];
const MOSS = '#7f9a55';

const { canvas, tile } = tileSheet({ size: GRID, columns: 2, rows: 1 });
// 0: a ledge that goats like, bare stone with a little moss
tile((t) => {
  t.speckle(LEDGE[0], LEDGE[1], LEDGE[2], 1);
  t.art(['kk......', '..kkk...', '.....kk.'], { k: LEDGE[2] }, 4, 6);
  t.rect(2, 12, 3, 1, MOSS);
  t.rect(3, 11, 1, 1, MOSS);
});
// 1: the rock face round it
tile((t) => {
  t.speckle(ROCK[0], ROCK[1], ROCK[2], 2);
  t.art(['....ll....', '...llkk...', '..llkkkk..', '.llkkkkkk.', 'llkkkkkkkk'], { l: ROCK[1], k: ROCK[2] }, 0, 1);
  t.art(['...ll...', '..llkk..', '.llkkkk.', 'llkkkkkk'], { l: LEDGE[2], k: ROCK[2] }, 7, 9);
});
canvas.save('content/tilesets/crag-placeholder.png', scaleFor(TILE, GRID));
