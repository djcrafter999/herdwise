/**
 * The nine show folk, standing. Placeholders until M6.
 *
 *   node art-scripts/folk.mjs    -> content/sprites/folk.png
 *
 * One column for each figure, in the order of FOLK, and two rows: breathing in, breathing out.
 */
import { frameSheet, scaleFor } from './lib/pixelkit.mjs';

const TILE = 32; // flagstone.config.ts tileSize
const GRID = 16;

const HATS = {
  cap: ['................', '.....hhhhhh.....', '....hhhhhhhh....', '....HHHHHHHHH...'],
  bowler: ['......hhhh......', '.....hhhhhh.....', '.....HHHHHH.....', '...hhhhhhhhhh...'],
  top: ['.....hhhhhh.....', '.....hhhhhh.....', '.....HHHHHH.....', '...hhhhhhhhhh...'],
  bun: ['......hhhh......', '......hhhh......', '.....hhhhhh.....', '....hhhhhhhh....'],
  hair: ['................', '.....hhhhhh.....', '....hhhhhhhh....', '....hhhhhhhh....'],
};
const FACES = {
  plain: ['.....ffffff.....', '.....fkffkf.....', '.....ffffff.....'],
  framed: ['....hffffffh....', '....hfkffkfh....', '....hffffffh....'],
  beard: ['.....ffffff.....', '.....fkffkf.....', '.....mmmmmm.....'],
  moustache: ['.....ffffff.....', '.....fkffkf.....', '.....fmmmmf.....'],
};
const COATS = {
  coat: ['....cccxxccc....', '...ccccxxcccc...', '...cdccxxccdc...', '...fdccccccdf...', '....cccccccc....'],
  apron: ['....ccxxxxcc....', '...cccxxxxccc...', '...cdxxxxxxdc...', '...fdxxxxxxdf...', '....cxxxxxxc....'],
};
const LEGS = {
  trousers: ['....tttttttt....', '....ttt..ttt....', '....ttt..ttt....', '....bbb..bbb....'],
  skirt: ['....tttttttt....', '...tttttttttt...', '...tttttttttt...', '....bbb..bbb....'],
};

const SKIN = '#e8bd94';
const FOLK = {
  steward: ['bun', 'framed', 'coat', 'skirt', { h: '#b9b9c0', c: '#2f4470', d: '#22335a', x: '#c0453a', t: '#3d3b49' }],
  shepherd: ['cap', 'beard', 'coat', 'trousers', { h: '#7a6242', H: '#5f4a30', m: '#ece7da', c: '#8a7a4a', d: '#6b5d36', x: '#d8c99c', t: '#5a4a3a' }],
  commentator: ['bowler', 'moustache', 'coat', 'trousers', { h: '#2b2a33', H: '#c0453a', m: '#8a8a90', c: '#b0392f', d: '#852820', x: '#f2c22e', t: '#e6dfc8' }],
  secretary: ['hair', 'framed', 'coat', 'skirt', { h: '#4a2f22', c: '#3f7a4a', d: '#2d5a36', x: '#f4ecd2', t: '#6b5140' }],
  tea_lady: ['bun', 'plain', 'apron', 'skirt', { h: '#f6f3ea', c: '#5b8fc4', d: '#44709c', x: '#f6f3ea', t: '#5b8fc4' }],
  rival: ['top', 'plain', 'coat', 'trousers', { h: '#33303c', H: '#6a2a4a', c: '#5b5566', d: '#443f4e', x: '#6a2a4a', t: '#33303c' }],
  goose_wife: ['hair', 'framed', 'apron', 'skirt', { h: '#d98a3a', c: '#7a5b8f', d: '#5d4470', x: '#ece7da', t: '#7a5b8f' }],
  goatherd: ['hair', 'framed', 'coat', 'trousers', { h: '#b5502a', c: '#6f8a3a', d: '#54692b', x: '#d8c99c', t: '#4a4a55' }],
  judge: ['bowler', 'moustache', 'coat', 'trousers', { h: '#8a7a5a', H: '#5f4a30', m: '#f6f3ea', c: '#a08a5a', d: '#7d6b44', x: '#24482f', t: '#7d6b44' }],
};

/** Breathing out, the head and shoulders sink by one pixel. */
const sink = (rows) => ['.'.repeat(GRID), ...rows.slice(0, 11), ...rows.slice(12)];

const figures = Object.values(FOLK).map(([hat, face, coat, legs, colours]) => {
  const rows = [...HATS[hat], ...FACES[face], ...COATS[coat], ...LEGS[legs]];
  const palette = { f: SKIN, k: '#2b2a33', b: '#3b2a20', ...colours };
  return frameSheet([[rows], [sink(rows)]], palette, { size: GRID });
});
const sheet = frameSheet([figures.map(() => []), []], {}, { size: GRID });
figures.forEach((figure, i) => sheet.blit(figure, 0, 0, GRID, GRID * 2, i * GRID, 0));
sheet.save('content/sprites/folk.png', scaleFor(TILE, GRID));
