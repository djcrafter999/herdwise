/**
 * The sheep, plain and marked, the duck, the goose and the goat. Placeholders until M6.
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
const marked = (frames, [x, y]) =>
  frames.map((rows, i) => {
    const mark = ['mm.mm', '.mmm.', 'mm.mm'];
    return rows.map((row, at) => {
      const line = mark[at - y + (i === 1 ? 1 : 0)];
      return line === undefined ? row : [...row].map((c, cx) => (line[cx - x] === 'm' && 'ws'.includes(c) ? 'm' : c)).join('');
    });
  });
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

const flip = (frames) => frames.map((rows) => mirror(rows));
for (const [name, palette, south, west, north] of [
  ['sheep', SHEEP, sheepSouth, sheepWest, sheepNorth],
  ['marked-sheep', MARKED, marked(sheepSouth, [5, 11]), marked(sheepWest, [8, 7]), marked(sheepNorth, [5, 8])],
  ['duck', DUCK, duckSouth, duckWest, duckNorth],
  ['goose', GOOSE, gooseSouth, gooseWest, gooseNorth],
  ['goat', GOAT, goatSouth, goatWest, goatNorth],
])
  frameSheet([south, west, flip(west), north], palette, { size: GRID }).save(`content/sprites/${name}.png`, scaleFor(TILE, GRID));
