/**
 * The dog with each of the five bandanas (R42). Placeholders until M6.
 *
 *   node art-scripts/dogs.mjs    -> content/sprites/dog-<colour>.png
 *
 * Rows: south, west, east, north, each idle, step, step; then crouched south,
 * west and east, and crouched north.
 */
import { frameSheet, mirror, scaleFor } from './lib/pixelkit.mjs';

const TILE = 32; // flagstone.config.ts tileSize
const GRID = 16;

/** Coat black, white, nose, eye and shade; `b` and `d` are the bandana. */
const COAT = { k: '#23222b', g: '#3d3b49', w: '#f6f3ea', s: '#cfc9ba', n: '#4a2f2f', e: '#e8b84a' };
const BANDANAS = {
  red: { b: '#d8392f', d: '#a02822' },
  blue: { b: '#2f7be0', d: '#2257a5' },
  green: { b: '#37a34a', d: '#267535' },
  yellow: { b: '#f2c22e', d: '#bd9120' },
  white: { b: '#ffffff', d: '#b9c4d2' },
};

const south = [
  '....kk....kk....',
  '....kkkkkkkk....',
  '....kkkwwkkk....',
  '....kekwwkek....',
  '....kkwwwwkk....',
  '.....wwnnww.....',
  '...bbbbbbbbbb...',
  '...dbbbbbbbbd...',
  '....kdbbbbdk....',
  '....kkwbbwkk....',
  '....kkwwwwkk....',
];
const north = [
  '....kk....kk....',
  '....kkkkkkkk....',
  '....kkkkkkkk....',
  '....kkkkkkkk....',
  '....gkkkkkkg....',
  '.....gkkkkg.....',
  '...bbbbbbbbbb...',
  '...dbbbbbbbbd...',
  '....kkkkkkkk....',
  '....kkkgkkkk....',
  '....kkwwwkkk....',
];
const west = [
  '...k.k..........',
  '...kkkk.........',
  '..kekkkk......k.',
  '.wwwkkkk.....kk.',
  'nwwwwkbb....kkw.',
  '...bbbbbb..kkk..',
  '...dbbbbbkkkkk..',
  '....dbbbkkkkkk..',
  '....wddkkkkkkk..',
  '....wwwkkkkkkk..',
  '.....wwwwwsskk..',
];
/** White spots on the green one, which looks like the red one to those who can't tell the two colours apart. */
const spotted = (rows) => rows.map((row, y) => [...row].map((c, x) => (c === 'b' && (x + y * 2) % 4 === 0 ? 'w' : c)).join(''));

const legsFront = [
  ['....kk....kk....', '....ww....ww....'],
  ['....ww....kk....', '..........ww....'],
  ['....kk....ww....', '....ww..........'],
];
const legsSide = [
  ['.....ww....kk...', '.....ww....kk...', '.....ww....ww...'],
  ['....ww......kk..', '...ww........kk.', '...w.........w..'],
  ['......ww..kk....', '......ww.kk.....', '.......w.w......'],
];
const blank = '.'.repeat(GRID);
const pad = (rows) => [...Array.from({ length: GRID - rows.length }, () => blank), ...rows];

const front = (body) => legsFront.map((legs) => pad([...body, ...legs]));
const side = legsSide.map((legs) => pad([...west, ...legs]));
/** Lying down: the body on the ground, with the paws out in front. */
const down = (body, paws) => pad([...body.slice(0, -1), paws]);
const downWest = down(west, 'wwwwwwwwwwkkkk..');

for (const [colour, bandana] of Object.entries(BANDANAS)) {
  const cloth = colour === 'green' ? spotted : (rows) => rows;
  const sheet = frameSheet(
    [
      front(south),
      side,
      side.map(mirror),
      front(north),
      [down(south, '..kwwkwwwwkwwk..'), downWest, mirror(downWest)],
      [down(north, '....kkwwwkkk....')],
    ].map((frames) => frames.map(cloth)),
    { ...COAT, ...bandana },
    { size: GRID },
  );
  sheet.save(`content/sprites/dog-${colour}.png`, scaleFor(TILE, GRID));
}
