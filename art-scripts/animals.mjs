/**
 * The sheep, the duck and the goose. Placeholders until M6.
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

const flip = (frames) => frames.map((rows) => mirror(rows));
for (const [name, palette, south, west, north] of [
  ['sheep', SHEEP, sheepSouth, sheepWest, sheepNorth],
  ['duck', DUCK, duckSouth, duckWest, duckNorth],
  ['goose', GOOSE, gooseSouth, gooseWest, gooseNorth],
])
  frameSheet([south, west, flip(west), north], palette, { size: GRID }).save(`content/sprites/${name}.png`, scaleFor(TILE, GRID));
