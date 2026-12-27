/**
 * The sheep, plain and marked, the duck, the goose, the goat and Old Clegg, the ram. Placeholders until M6.
 *
 *   node art-scripts/animals.mjs    -> content/sprites/<name>.png
 *
 * Rows: south, west, east, north, each idle, step, step.
 */
import { frameSheet, mirror, scaleFor } from './lib/pixelkit.mjs';

const TILE = 32; // flagstone.config.ts tileSize
const GRID = 16;

/** Three frames from a body and its legs. The body rocks up by a pixel on the first step. */
const gait = (body, legs) => [
  [body, legs[0]],
  [body.slice(1), [...legs[1], '.'.repeat(GRID)]],
  [body, legs[2]],
].map(([top, bottom]) => {
  const rows = [...top, ...bottom];
  return [...Array(GRID - rows.length).fill('.'.repeat(GRID)), ...rows];
});

/** Swaledale: white fleece, black face with a white nose, dark legs. */
const SHEEP = { w: '#f4efe2', s: '#d3cbb8', k: '#2b2a33', n: '#f4efe2', e: '#e8b84a', h: '#b8a888', l: '#4a4450' };
const sheepSouth = gait(
  ['................', '....wwwwwwww....', '...wwwwwwwwww...', '...whkkkkkkhw...', '..whwkkkkkkwhw..', '..wwwkekkekwww..', '..wwwkkkkkkwww..', '..swwknnnnkwws..', '..swwwknnkwwws..', '...sswwwwwwss...', '....ssssssss....'],
  [['....ll....ll....', '....ll....ll....'], ['....ll....ll....', '....ll..........'], ['....ll....ll....', '..........ll....']],
);
const sheepNorth = gait(
  ['................', '.....hkkkkh.....', '....wwkkkkww....', '...wwwwwwwwww...', '..wwwwwwwwwwww..', '..wwwwwwwwwwww..', '..wwwwwsswwwww..', '..swwwwsswwwws..', '..swwwwsswwwws..', '...sswwwwwwss...', '....ssssssss....'],
  [['....ll....ll....', '....ll....ll....'], ['....ll....ll....', '....ll..........'], ['....ll....ll....', '..........ll....']],
);
const sheepWest = gait(
  ['................', '......wwwwwww...', '..hk.wwwwwwwww..', '.hkkkwwwwwwwwww.', '.kekkwwwwwwwwww.', 'nkkkkwwwwwwwwww.', 'nnkk.swwwwwwwws.', '.....swwwwwwwws.', '.....sswwwwwsss.', '......ssssssss..'],
  [['......ll...ll...', '......ll...ll...'], ['.....ll.....ll..', '.....l.......l..'], ['.......ll.ll....', '.......l...l....']],
);

/** The same sheep with a red mark on the fleece, its top left pixel at [x, y] of the first frame. The second frame stands a pixel higher. */
const CROSS = ['mm.mm', '.mmm.', 'mm.mm'];
const marked = (frames, [x, y], mark = CROSS) =>
  frames.map((rows, i) => {
    return rows.map((row, at) => {
      const line = mark[at - y + (i === 1 ? 1 : 0)];
      return line === undefined ? row : [...row].map((c, cx) => (line[cx - x] === 'm' && 'ws'.includes(c) ? 'm' : c)).join('');
    });
  });
/** From the front the cross is half hidden by the dark face, so the top of the head is red too. */
const POLL = ['mmmmmm', 'mmmmmm'];
const MARKED = { ...SHEEP, m: '#cf2f2a' };

/** Dot's ducks: white, with an orange bill. Small, so that a goose can be bigger. */
const DUCK = { w: '#fbf8ee', s: '#cfd6da', o: '#f0922b', k: '#2b2a33' };
const duckSouth = gait(
  ['......www.......', '.....wwwww......', '.....kwowk......', '.....woooww.....', '....wwwwwww.....', '....swwwwws.....', '....sswwwss.....', '.....sssss......'],
  [['.....oo.oo......'], ['.....oo.........'], ['........oo......']],
);
const duckNorth = gait(
  ['......www.......', '.....wwwww......', '.....wwwww......', '.....wwwww......', '....wwwwwww.....', '....swsswws.....', '....sswwwss.....', '.....sssss......'],
  [['.....oo.oo......'], ['.....oo.........'], ['........oo......']],
);
const duckWest = gait(
  ['....www.........', '...wwwww........', '...wkwww........', '.oowwwww....w...', '....wwwwwwwww...', '....wwwsssww....', '....swwwwwss....', '.....ssssss.....'],
  [['......o..o......'], ['.....o....o.....'], ['.......oo.......']],
);

/** Nan's geese: upright, with a long neck and a grey back. */
const GOOSE = { w: '#fdfcf6', s: '#c9ced6', g: '#9aa3ad', o: '#f0922b', k: '#2b2a33' };
const gooseSouth = gait(
  ['......www.......', '.....kwwwk......', '.....wooow......', '......ooo.......', '......www.......', '......www.......', '......www.......', '....gwwwwwg.....', '...ggwwwwwgg....', '...ggwwwwwgg....', '...gswwwwwsg....', '....sswwwss.....', '.....sssss......'],
  [['.....oo.oo......'], ['.....oo.........'], ['........oo......']],
);
const gooseNorth = gait(
  ['......www.......', '.....wwwww......', '.....wwwww......', '......www.......', '......www.......', '......www.......', '......www.......', '....ggwwwgg.....', '...gggwwwggg....', '...ggggwgggg....', '...gsggggggg....', '....sswwwss.....', '.....sssss......'],
  [['.....oo.oo......'], ['.....oo.........'], ['........oo......']],
);
const gooseWest = gait(
  ['...www..........', '..wwwww.........', '..wkwww.........', 'ooowwww.........', '....www.........', '....www.........', '....www......g..', '....wwwggggggg..', '....wwwwgggggg..', '....wwwwwggggs..', '....swwwwwwwss..', '.....sswwwwss...', '......ssssss....'],
  [['.......o..o.....'], ['......o....o....'], ['........oo......']],
);

/** Tibby's goats: brown and shaggy, with horns swept back, a beard and yellow eyes. */
const GOAT = { b: '#9b6b43', s: '#77502f', c: '#e9ddc4', h: '#d8cdb6', d: '#a99c82', k: '#2b2a33', e: '#ffd35c', l: '#3f2c20' };
const goatSouth = gait(
  ['....h......h....', '....hd....dh....', '.....hdccdh.....', '....bbbccbbb....', '...bsbbccbbsb...', '...bbekccekbb...', '...bbbbccbbbb...', '...bbbckkcbbb...', '...sbbbccbbbs...', '...ssbbccbbss...', '....ssscssss....'],
  [['....ll.c..ll....', '....ll....ll....'], ['....ll.c..ll....', '....ll..........'], ['....ll.c..ll....', '..........ll....']],
);
const goatNorth = gait(
  ['....h......h....', '....hd....dh....', '.....hdbbdh.....', '....sbbbbbbs....', '...bbbbbbbbbb...', '...bbbbssbbbb...', '...bbbbssbbbb...', '...bbbbccbbbb...', '...sbbbccbbbs...', '...ssbbbbbbss...', '....ssssssss....'],
  [['....ll....ll....', '....ll....ll....'], ['....ll....ll....', '....ll..........'], ['....ll....ll....', '..........ll....']],
);
const goatWest = gait(
  ['....hh..........', '...dhhhd.....c..', '..bbbhd.....cb..', '.bbebb.bbbbbbb..', 'cbbbbbbbbbbbbbb.', 'cccbbbbbbbbbbbb.', '..c.bbbbbbbbbbb.', '..c.sbbbbbbbbbs.', '....ssbbbbbbbss.', '.....sscccccss..'],
  [['.....ll....ll...', '.....ll....ll...', '.....ll....ll...'], ['....ll......ll..', '....l........l..', '....l........l..'], ['......ll..ll....', '......l....l....', '......l....l....']],
);

/** Old Clegg: half as big again as a ewe, shaggy and grey, with a black face and horns that curl. Drawn from ovals on a grid of 24. */
const RAM_GRID = 24;
const RAM = { w: '#b9b6ae', s: '#8e8a84', d: '#6c6862', k: '#26242c', n: '#d9d5cb', e: '#e8b84a', h: '#d8b878', c: '#9c7a44', l: '#3a3540' };
const ramFrame = (parts, step) => {
  const grid = Array.from({ length: RAM_GRID }, () => Array(RAM_GRID).fill('.'));
  const lift = step === 1 ? 1 : 0;
  const dot = (x, y, c) => {
    if (grid[y]?.[x] !== undefined) grid[y][x] = c;
  };
  for (const [kind, x, y, w, h, c] of parts) {
    if (kind === 'leg') for (let i = 0; i < (step !== 0 && (x < 12) === (step === 2) ? h - 2 : h); i++) for (let j = 0; j < w; j++) dot(x + j, y + i, c);
    if (kind === 'dot') for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) dot(x + j, y + i - lift, c);
    if (kind !== 'oval') continue;
    for (let py = 0; py < RAM_GRID; py++)
      for (let px = 0; px < RAM_GRID; px++) if (((px - x) / w) ** 2 + ((py - y) / h) ** 2 <= 1) dot(px, py - lift, c);
  }
  // The fleece hangs in locks.
  for (let y = 1; y < RAM_GRID; y++) for (let x = 0; x < RAM_GRID; x++) if (grid[y][x] === 'w' && (x * 5 + y * 3) % 11 === 0) grid[y][x] = 's';
  return grid.map((row) => row.join(''));
};
const ram = (parts) => [0, 1, 2].map((step) => ramFrame(parts, step));
const curl = (x, y) => [['oval', x, y, 3.1, 3.1, 'h'], ['oval', x, y, 1.7, 1.7, 'c'], ['oval', x, y, 0.8, 0.8, 'h']];
const ramSouth = ram([
  ['leg', 6, 18, 3, 6, 'l'], ['leg', 15, 18, 3, 6, 'l'],
  ['oval', 11.5, 13, 8.2, 7.2, 's'], ['oval', 11.5, 12, 7.8, 6.6, 'w'],
  ['oval', 11.5, 11, 3.4, 5.2, 'k'], ['dot', 10, 14, 4, 2, 'n'], ['dot', 9, 9, 1, 1, 'e'], ['dot', 14, 9, 1, 1, 'e'],
  ...curl(6, 8), ...curl(17, 8), ['dot', 9, 5, 6, 2, 'w'],
]);
const ramNorth = ram([
  ['leg', 6, 18, 3, 6, 'l'], ['leg', 15, 18, 3, 6, 'l'],
  ...curl(6, 6), ...curl(17, 6), ['oval', 11.5, 6, 3.4, 3.4, 'k'],
  ['oval', 11.5, 13, 8.2, 7.2, 's'], ['oval', 11.5, 12, 7.8, 6.6, 'w'], ['dot', 11, 14, 2, 4, 'd'],
]);
const ramWest = ram([
  ['leg', 8, 17, 2, 7, 'l'], ['leg', 11, 17, 2, 6, 'l'], ['leg', 17, 17, 2, 6, 'l'], ['leg', 20, 17, 2, 7, 'l'],
  ['oval', 14.5, 13, 8.4, 6.6, 's'], ['oval', 14.5, 12, 8.2, 6, 'w'],
  ['oval', 4.5, 10.5, 4, 3, 'k'], ['dot', 0, 11, 3, 2, 'n'], ['dot', 3, 9, 1, 1, 'e'],
  ...curl(8, 8.5),
]);

const flip = (frames) => frames.map((rows) => mirror(rows));
for (const [name, palette, south, west, north] of [
  ['sheep', SHEEP, sheepSouth, sheepWest, sheepNorth],
  ['marked-sheep', MARKED, marked(marked(sheepSouth, [5, 11]), [5, 4], POLL), marked(sheepWest, [8, 7]), marked(sheepNorth, [5, 8])],
  ['duck', DUCK, duckSouth, duckWest, duckNorth],
  ['goose', GOOSE, gooseSouth, gooseWest, gooseNorth],
  ['goat', GOAT, goatSouth, goatWest, goatNorth],
])
  frameSheet([south, west, flip(west), north], palette, { size: GRID }).save(`content/sprites/${name}.png`, scaleFor(TILE, GRID));
frameSheet([ramSouth, ramWest, flip(ramWest), ramNorth], RAM, { size: RAM_GRID }).save('content/sprites/ram.png', scaleFor(TILE * 1.5, RAM_GRID));
