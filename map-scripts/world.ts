import type { MapBuilder } from '@flagstone-engine/schema';

/**
 * Builds the maps from nothing, on placeholder tiles: the showground and
 * the courses, joined by portals (docs/content.md, "Maps").
 *
 * The files in content/maps/ are this script's output. To change the maps,
 * edit this script, delete content/maps/ and run:
 *   flagstone map script map-scripts/world.ts
 */

/** Global tile IDs of the placeholder tileset (`flagstone docs content`). */
const GRASS = 1;
const DIRT = 2;
const FLOOR = 4;
/** Drystone wall: blocks movement and sight. */
const WALL = 5;
const PORTAL = 11;
/** The placeholder roof tile stands in for a fence: it blocks movement, not sight. */
const FENCE = 12;

/** The first tile of the second tileset, drawn for the fell: the first one has 12. */
const FELL = 13;
const BOG = FELL;
const BRACKEN = FELL + 1;
const FORD = FELL + 2;
const POND = FELL + 3;
const BECK = FELL + 4;
const BRIDGE = FELL + 5;
const MOOR = FELL + 6;
const TARN = FELL + 7;

/** The tiles of the crags, after the fell's on their own course (art-scripts/crag.mjs). */
const CRAG = FELL + 8;
const ROCK = CRAG + 1;

/** The first tile of the showground's own tileset, after the 8 of the fell's (art-scripts/showground.mjs). */
const SHOW = FELL + 8;
const TURF = SHOW;
const PATH = SHOW + 1;
const TENT_ROOF = SHOW + 2;
const TENT_FRONT = SHOW + 3;
const TABLE = SHOW + 4;
const GRANDSTAND = SHOW + 5;
const BOX = SHOW + 6;
const HURDLE = SHOW + 7;
const GATE_POST = SHOW + 8;
const SHIELD = SHOW + 9;
const WAY_OUT = SHOW + 10;
const CUP_STAND = SHOW + 11;

const layers = [{ id: 'ground', pass: 'ground' }] as const;
const tilesets = ['herdwise:placeholder'];
const fellTilesets = [...tilesets, 'herdwise:fell_placeholder'];
const cragTilesets = [...fellTilesets, 'herdwise:crag_placeholder'];
const showTilesets = [...fellTilesets, 'herdwise:showground_placeholder'];

/** The course gates round the edge of the showground. */
const COURSE_GATES = [
  { x: 36, y: 38, posts: 'beside', to: { map: 'herdwise:nursery_field', x: 4, y: 24 }, id: 'to_nursery' },
  { x: 54, y: 22, posts: 'above', to: { map: 'herdwise:tarn_fell', x: 4, y: 41 }, id: 'to_tarn_fell' },
  { x: 54, y: 10, posts: 'above', to: { map: 'herdwise:drove_road', x: 4, y: 18 }, id: 'to_drove_road' },
  { x: 44, y: 1, posts: 'beside', to: { map: 'herdwise:crag_end', x: 4, y: 41 }, id: 'to_crag_end' },
  { x: 28, y: 1, posts: 'beside', to: { map: 'herdwise:champions_class', x: 4, y: 3 }, id: 'to_champions_class' },
  { x: 12, y: 1, posts: 'beside', to: { map: 'herdwise:shedding_ring', x: 4, y: 3 }, id: 'to_shedding_ring' },
  { x: 1, y: 14, posts: 'above', to: { map: 'herdwise:beck_side', x: 4, y: 33 }, id: 'to_beck_side' },
] as const;

type Course = ReturnType<MapBuilder['newMap']>;
interface Spot {
  readonly x: number;
  readonly y: number;
}

/**
 * The handlers' ring of a course, 7 x 7 inside, against the west wall with its top row at `top`: with its
 * fence, a 2-tile mouth on the east, the start post, the arrival point and the way back to the showground.
 */
function handlersRing(course: Course, top: number, back: Spot): void {
  course.rect(1, top, 7, 7, DIRT).rect(1, top - 1, 8, 1, FENCE).rect(8, top, 1, 7, FENCE).rect(8, top + 2, 1, 2, DIRT);
  course.set(1, top + 3, PORTAL);
  course.place({ id: 'arrival', type: 'spawn_point', x: 4, y: top + 1 });
  course.place({ id: 'to_showground', type: 'portal', x: 1, y: top + 3, props: { to: { map: 'herdwise:showground', ...back } } });
  const mouth = [2, 3].map((dy) => ({ x: 8, y: top + dy }));
  course.place({ id: 'ring', type: 'herdwise:handlers_ring', x: 1, y: top, props: { width: 7, height: 7, mouth, fence: FENCE } });
  course.place({ id: 'start_post', type: 'herdwise:start_post', x: 6, y: top + 1 });
}

/** A numbered gate: its tiles, laid with `floor`, and the way through. */
function gate(course: Course, number: number, { x, y }: Spot, width: number, height: number, direction: string, floor = DIRT): void {
  course.rect(x, y, width, height, floor);
  course.place({ id: `gate_${number}`, type: 'herdwise:gate', x, y, props: { number, width, height, direction } });
}

export default (b: MapBuilder): string => {
  const showground = b.newMap('showground', { width: 56, height: 40, tilesets: showTilesets, layers });
  showground.fill(TURF).rect(0, 0, 56, 40, WALL, { outline: true });
  // The paths: from the arrival gate in the south to the square in the middle, and from there to every gate.
  showground.rect(28, 25, 2, 14, PATH).rect(22, 16, 14, 9, PATH);
  showground.rect(30, 34, 7, 2, PATH).rect(36, 36, 1, 2, PATH);
  showground.rect(36, 22, 18, 1, PATH).rect(48, 10, 1, 12, PATH).rect(49, 10, 5, 1, PATH);
  showground.rect(28, 2, 1, 14, PATH).rect(29, 4, 16, 1, PATH).rect(44, 2, 1, 2, PATH).rect(12, 4, 16, 1, PATH).rect(12, 2, 1, 2, PATH);
  showground.rect(2, 14, 21, 1, PATH).rect(22, 15, 1, 1, PATH).rect(17, 28, 11, 1, PATH);
  for (const gate of COURSE_GATES) {
    const [dx, dy] = gate.posts === 'beside' ? [1, 0] : [0, 1];
    showground.set(gate.x - dx, gate.y - dy, GATE_POST).set(gate.x + dx, gate.y + dy, GATE_POST);
    showground.set(gate.x, gate.y, 'to' in gate ? WAY_OUT : HURDLE);
    if ('to' in gate) showground.place({ id: gate.id, type: 'portal', x: gate.x, y: gate.y, props: { to: gate.to } });
  }
  // The arrival gate, where every new dog comes in.
  showground.set(27, 38, GATE_POST).set(30, 38, GATE_POST);
  showground.place({ id: 'start', type: 'spawn_point', x: 28, y: 35 });
  // The square: the main board, the Shield, the stand for the Valley Cup, the secretary's table and a rail to lean on.
  showground.set(24, 17, SHIELD).set(23, 17, CUP_STAND).set(32, 18, TABLE).rect(34, 19, 1, 4, HURDLE);
  showground.place({ id: 'valley_cup', type: 'herdwise:valley_cup', x: 23, y: 17, props: { name: 'The Cup', sprite: 'herdwise:valley_cup' } });
  // The main board, in three parts. Each opens it at its own page.
  for (const [x, name, page] of [[26, 'Courses', 'courses'], [28, 'Points', 'season'], [30, 'Shield', 'shield']] as const)
    showground.place({ id: `main_board_${page}`, type: 'herdwise:noticeboard', x, y: 17, props: { name, sprite: 'herdwise:noticeboard', page } });
  for (const [id, x, y, name, course] of [
    ['board_nursery', 38, 36, 'Nursery Field', 'herdwise:nursery_field'],
    ['board_tarn_fell', 52, 20, 'Tarn Fell', 'herdwise:tarn_fell'],
    ['board_beck_side', 3, 16, 'Beck Side', 'herdwise:beck_side'],
    ['board_drove_road', 52, 8, 'The Drove Road', 'herdwise:drove_road'],
    ['board_champions_class', 30, 3, 'The Champions Class', 'herdwise:champions_class'],
    ['board_crag_end', 46, 3, 'Crag End', 'herdwise:crag_end'],
    ['board_shedding_ring', 14, 3, 'The Shedding Ring', 'herdwise:shedding_ring'],
  ] as const)
    showground.place({ id, type: 'herdwise:noticeboard', x, y, props: { name, sprite: 'herdwise:noticeboard', course } });
  // The commentary box, the grandstand and the tea tent.
  showground.rect(38, 13, 3, 2, BOX).rect(15, 7, 9, 3, GRANDSTAND);
  showground.rect(19, 30, 6, 2, TENT_ROOF).rect(19, 32, 6, 1, TENT_FRONT);
  // The practice paddock, 12 x 10 inside, with a pond. Its way in is on the east.
  showground.rect(3, 23, 14, 12, HURDLE, { outline: true }).rect(16, 28, 1, 2, PATH);
  showground.rect(5, 30, 4, 3, POND);
  showground.place({ id: 'paddock', type: 'herdwise:paddock', x: 4, y: 24, props: { width: 12, height: 10, stock: 'herdwise:duck', count: 5 } });

  // The show folk, each at their post.
  for (const [id, name, x, y] of [
    ['steward', 'Mrs Garside', 26, 36],
    ['shepherd', 'Wilf Dobson', 34, 36],
    ['commentator', 'Hartley Throstle', 39, 14],
    ['secretary', 'Miss Aske', 32, 17],
    ['tea_lady', 'Dot Mossop', 22, 33],
    ['rival', 'Corbett Strang', 33, 20],
    ['goose_wife', 'Nan Peascod', 3, 12],
    ['goatherd', 'Tibby Ullock', 42, 3],
    ['judge', 'Colonel Fenwick-Hale', 10, 3],
  ] as const)
    showground.place({
      id,
      type: 'herdwise:show_folk',
      x,
      y,
      props: { name, sprite: 'herdwise:folk', animation: id, lines: `herdwise:lines_${id}` },
    });

  // The Nursery Field.
  const field = b.newMap('nursery_field', { width: 40, height: 30, tilesets, layers });
  field.props({ instancePolicy: 'perParty' });
  field.fill(GRASS).rect(0, 0, 40, 30, WALL, { outline: true });
  // The cross wall, with the one gate, 2 tiles wide. The flock comes south through it.
  field.rect(1, 15, 38, 1, WALL).rect(22, 15, 2, 1, DIRT);
  // The handlers' ring in the south-west corner, 7 x 7 inside. Its mouth is on
  // the east; the trial module shuts it until the clock starts.
  field.rect(1, 22, 7, 7, DIRT).rect(1, 21, 8, 1, FENCE).rect(8, 22, 1, 7, FENCE).rect(8, 24, 1, 2, DIRT);
  // The pen in the south-east corner, 5 x 4 inside, with a 2-tile mouth on the west.
  field.rect(34, 25, 5, 4, FLOOR).rect(33, 24, 6, 1, WALL).rect(33, 25, 1, 4, WALL).rect(33, 26, 1, 2, FLOOR);
  field.set(1, 25, PORTAL);
  field.place({ id: 'arrival', type: 'spawn_point', x: 4, y: 24 });
  field.place({
    id: 'to_showground',
    type: 'portal',
    x: 1,
    y: 25,
    props: { to: { map: 'herdwise:showground', x: 36, y: 35 } },
  });

  field.place({
    id: 'ring',
    type: 'herdwise:handlers_ring',
    x: 1,
    y: 22,
    props: {
      width: 7,
      height: 7,
      mouth: [
        { x: 8, y: 24 },
        { x: 8, y: 25 },
      ],
      fence: FENCE,
    },
  });
  field.place({ id: 'start_post', type: 'herdwise:start_post', x: 6, y: 23 });
  field.place({
    id: 'gate_1',
    type: 'herdwise:gate',
    x: 22,
    y: 15,
    props: { number: 1, width: 2, height: 1, direction: 'south' },
  });
  field.place({
    id: 'pen',
    type: 'herdwise:pen',
    x: 34,
    y: 25,
    props: {
      width: 5,
      height: 4,
      mouth: [
        { x: 33, y: 26 },
        { x: 33, y: 27 },
      ],
      fence: FENCE,
    },
  });
  field.place({ id: 'pen_post', type: 'herdwise:pen_post', x: 32, y: 24 });
  // The flock grazes 22 tiles north-east of the ring's middle.
  field.place({
    id: 'release',
    type: 'herdwise:release_point',
    x: 26,
    y: 6,
    props: { stock: 'herdwise:sheep', count: 12, radius: 3 },
  });

  // Tarn Fell: from the tarn in the north, over the beck, to the pen in the south-east.
  const fell = b.newMap('tarn_fell', { width: 64, height: 48, tilesets: fellTilesets, layers });
  fell.props({ instancePolicy: 'perParty' });
  fell.fill(GRASS).rect(0, 0, 64, 48, WALL, { outline: true });
  fell.rect(9, 3, 11, 5, TARN).rect(11, 2, 7, 1, TARN).rect(11, 8, 6, 1, TARN);
  // The intake wall with gate 1, 2 tiles wide.
  fell.rect(1, 14, 62, 1, WALL).rect(30, 14, 2, 1, DIRT);
  // The beck, with a bridge 2 tiles wide, which is gate 2.
  fell.rect(1, 25, 62, 2, BECK).rect(26, 25, 2, 2, BRIDGE);
  // A bank of bracken, 10 x 6, beside the way to the bridge. Behind it the fell is open.
  fell.rect(33, 18, 10, 6, BRACKEN).rect(57, 17, 6, 7, MOOR);
  // The bottom wall with gate 3, 1 tile wide.
  fell.rect(1, 35, 62, 1, WALL).set(38, 35, DIRT);
  // The handlers' ring in the south-west corner, 7 x 7 inside, as on the Nursery Field.
  fell.rect(1, 40, 7, 7, DIRT).rect(1, 39, 8, 1, FENCE).rect(8, 40, 1, 7, FENCE).rect(8, 42, 1, 2, DIRT);
  fell.set(1, 43, PORTAL);
  // The pen in the south-east corner, 5 x 4 inside, with a 1-tile mouth on the west.
  fell.rect(58, 43, 5, 4, FLOOR).rect(57, 42, 6, 1, WALL).rect(57, 43, 1, 4, WALL).set(57, 44, FLOOR);
  fell.place({ id: 'arrival', type: 'spawn_point', x: 4, y: 41 });
  fell.place({
    id: 'to_showground',
    type: 'portal',
    x: 1,
    y: 43,
    props: { to: { map: 'herdwise:showground', x: 51, y: 22 } },
  });
  fell.place({
    id: 'ring',
    type: 'herdwise:handlers_ring',
    x: 1,
    y: 40,
    props: {
      width: 7,
      height: 7,
      mouth: [
        { x: 8, y: 42 },
        { x: 8, y: 43 },
      ],
      fence: FENCE,
    },
  });
  fell.place({ id: 'start_post', type: 'herdwise:start_post', x: 6, y: 41 });
  for (const [number, x, y, width, height] of [
    [1, 30, 14, 2, 1],
    [2, 26, 25, 2, 2],
    [3, 38, 35, 1, 1],
  ] as const)
    fell.place({ id: `gate_${number}`, type: 'herdwise:gate', x, y, props: { number, width, height, direction: 'south' } });
  fell.place({
    id: 'pen',
    type: 'herdwise:pen',
    x: 58,
    y: 43,
    props: { width: 5, height: 4, mouth: [{ x: 57, y: 44 }], fence: FENCE },
  });
  fell.place({ id: 'pen_post', type: 'herdwise:pen_post', x: 56, y: 42 });
  fell.place({ id: 'open_fell', type: 'herdwise:escape_edge', x: 62, y: 17, props: { width: 1, height: 7 } });
  fell.place({
    id: 'release',
    type: 'herdwise:release_point',
    x: 31,
    y: 6,
    props: { stock: 'herdwise:sheep', count: 12, radius: 3 },
  });

  // Beck Side: from the yard in the west, along a lane with two bends and over a ford, past the pond to the pen.
  const beck = b.newMap('beck_side', { width: 60, height: 40, tilesets: fellTilesets, layers });
  beck.props({ instancePolicy: 'perParty' });
  beck.fill(WALL).rect(1, 10, 14, 29, GRASS);
  handlersRing(beck, 32, { x: 4, y: 14 });
  // The lane, 3 tiles wide, and gate 1 at its end.
  beck.rect(15, 11, 10, 3, DIRT).rect(22, 14, 3, 12, DIRT).rect(25, 23, 10, 3, DIRT);
  gate(beck, 1, { x: 35, y: 24 }, 1, 1, 'east');
  // The near bank is a few tiles only, so that no goose is lost along it. The ford over the beck is 4 tiles long.
  beck.rect(36, 23, 3, 3, GRASS).rect(43, 11, 16, 28, GRASS).rect(39, 1, 4, 38, BECK).rect(39, 23, 4, 3, FORD);
  beck.rect(45, 15, 8, 6, POND);
  beck.rect(43, 29, 16, 1, WALL);
  gate(beck, 2, { x: 50, y: 29 }, 1, 1, 'south');
  // The pen, 6 x 4 inside, straight on from gate 2. Its mouth, 1 tile wide, is on the north.
  beck.rect(43, 34, 16, 5, WALL).rect(48, 35, 6, 4, FLOOR).set(50, 34, FLOOR);
  beck.place({ id: 'pen', type: 'herdwise:pen', x: 48, y: 35, props: { width: 6, height: 4, mouth: [{ x: 50, y: 34 }], fence: FENCE } });
  beck.place({ id: 'pen_post', type: 'herdwise:pen_post', x: 52, y: 33 });
  beck.place({ id: 'release', type: 'herdwise:release_point', x: 8, y: 21, props: { stock: 'herdwise:goose', count: 14, radius: 2 } });

  // Crag End: from a slope under the open fell, down through a zigzag of walls, to the pen in the south.
  const crag = b.newMap('crag_end', { width: 56, height: 48, tilesets: cragTilesets, layers });
  crag.props({ instancePolicy: 'perParty' });
  crag.fill(ROCK).rect(0, 0, 56, 48, WALL, { outline: true });
  crag.rect(1, 1, 54, 2, MOOR).rect(1, 3, 54, 16, GRASS);
  crag.place({ id: 'open_fell', type: 'herdwise:escape_edge', x: 1, y: 1, props: { width: 54, height: 1 } });
  // The two fields between the walls, not wide, so that a goat that keeps to a wall soon comes to a corner.
  crag.rect(22, 20, 16, 7, GRASS).rect(20, 28, 17, 7, GRASS);
  // The last field, with the way to the ring.
  crag.rect(9, 36, 32, 4, GRASS).rect(9, 40, 6, 7, GRASS);
  handlersRing(crag, 40, { x: 44, y: 5 });
  // Three walls, each with a gate 1 tile wide. They come down to the gate in steps.
  for (const [number, x, y, left, right, run] of [[1, 30, 19, 1, 54, 4], [2, 27, 27, 22, 37, 3], [3, 32, 35, 20, 36, 3]] satisfies [number, number, number, number, number, number][]) {
    for (let at = left; at <= right; at++) {
      const up = Math.min(5, Math.floor((Math.abs(at - x) - 1) / run));
      if (at !== x) crag.rect(at, y - up, 1, up + 1, WALL);
    }
    gate(crag, number, { x, y }, 1, 1, 'south');
  }
  // The crags: ledges in the rock, 3 to 5 tiles deep, each with a way in 1 tile wide.
  crag.rect(9, 5, 5, 5, ROCK);
  for (const [ledge, way] of [
    [{ x: 10, y: 6, width: 3, height: 3 }, { x: 13, y: 7 }],
    [{ x: 39, y: 21, width: 4, height: 3 }, { x: 38, y: 22 }],
    [{ x: 15, y: 29, width: 4, height: 3 }, { x: 19, y: 30 }],
  ] as const) {
    const { x, y, width, height } = ledge;
    crag.rect(x, y, width, height, CRAG).set(way.x, way.y, CRAG);
  }
  // A bog on the way to gate 2, and one on the way to gate 3.
  crag.rect(33, 23, 3, 3, BOG).rect(24, 30, 3, 3, BOG);
  // The pen, 5 x 4 inside, with a 1-tile mouth on the north.
  crag.rect(31, 40, 7, 7, WALL).rect(32, 41, 5, 4, FLOOR).set(34, 40, FLOOR);
  crag.place({ id: 'pen', type: 'herdwise:pen', x: 32, y: 41, props: { width: 5, height: 4, mouth: [{ x: 34, y: 40 }], fence: FENCE } });
  crag.place({ id: 'pen_post', type: 'herdwise:pen_post', x: 36, y: 39 });
  crag.place({ id: 'release', type: 'herdwise:release_point', x: 30, y: 9, props: { stock: 'herdwise:goat', count: 10, radius: 5 } });

  // The Shedding Ring: a round ring, 24 tiles across, before the grandstand. A cross wall with the one gate, and two pens.
  const shed = b.newMap('shedding_ring', { width: 36, height: 30, tilesets: showTilesets, layers });
  shed.props({ instancePolicy: 'perParty' });
  shed.fill(GRANDSTAND).rect(0, 0, 36, 30, WALL, { outline: true });
  const middle = { x: 21.5, y: 13.5 };
  for (let y = 1; y < 29; y++)
    for (let x = 1; x < 35; x++) {
      const far = Math.hypot(x - middle.x, y - middle.y);
      if (far < 12) shed.set(x, y, TURF);
      else if (far < 13.2) shed.set(x, y, WALL);
    }
  shed.rect(10, 13, 24, 1, WALL);
  gate(shed, 1, { x: 21, y: 13 }, 2, 1, 'south');
  // The way in from the handlers' ring.
  shed.rect(9, 4, 9, 2, PATH).rect(9, 3, 9, 1, WALL).rect(9, 6, 5, 1, WALL);
  handlersRing(shed, 2, { x: 12, y: 5 });
  // Pen A for the marked sheep on the west, pen B for the others on the east, each 4 x 3 inside with a 1-tile mouth.
  for (const [side, x, mouth, post] of [['A', 11, 15, 16], ['B', 29, 28, 27]] as const) {
    shed.rect(x - 1, 15, 6, 5, WALL).rect(x, 16, 4, 3, FLOOR).set(mouth, 17, FLOOR);
    shed.place({ id: `pen_${side.toLowerCase()}`, type: 'herdwise:pen', x, y: 16, props: { width: 4, height: 3, mouth: [{ x: mouth, y: 17 }], fence: FENCE, side } });
    shed.place({ id: `pen_post_${side.toLowerCase()}`, type: 'herdwise:pen_post', x: post, y: 15, props: { side } });
  }
  for (const [id, stock] of [['release', 'herdwise:sheep'], ['release_marked', 'herdwise:marked_sheep']] as const)
    shed.place({ id, type: 'herdwise:release_point', x: 21, y: id === 'release' ? 7 : 8, props: { stock, count: 5, radius: 2 } });

  // The Drove Road: a walled road, 5 tiles wide, from the fold in the west over the beck to the pen in the east.
  const drove = b.newMap('drove_road', { width: 96, height: 40, tilesets: cragTilesets, layers });
  drove.props({ instancePolicy: 'perParty' });
  drove.fill(ROCK).rect(0, 0, 96, 40, WALL, { outline: true }).rect(64, 1, 2, 38, BECK);
  // The fold, which narrows to gate 1.
  drove.rect(8, 11, 21, 19, WALL).rect(9, 14, 15, 13, GRASS).rect(24, 16, 2, 9, GRASS).rect(26, 18, 2, 5, GRASS);
  handlersRing(drove, 17, { x: 51, y: 10 });
  drove.rect(1, 24, 8, 1, WALL);
  // The road, its walls, and the walls across it with the gates.
  drove.rect(28, 17, 60, 7, WALL).rect(29, 18, 53, 5, DIRT).rect(83, 18, 4, 5, GRASS);
  drove.rect(45, 18, 1, 5, WALL).rect(64, 18, 2, 5, BECK);
  // The road narrows before the gates that are 1 tile wide.
  for (const x of [43, 80]) for (const y of [18, 22]) drove.rect(x, y, 2, 1, WALL);
  gate(drove, 1, { x: 28, y: 20 }, 1, 2, 'east');
  gate(drove, 2, { x: 45, y: 20 }, 1, 1, 'east');
  gate(drove, 3, { x: 64, y: 20 }, 2, 2, 'east', BRIDGE);
  gate(drove, 4, { x: 82, y: 20 }, 1, 1, 'east');
  drove.rect(73, 18, 6, 2, BRACKEN);
  // Three gaps in the walls, 2 tiles wide, each onto a corner of moor that is open at its far end.
  for (const [n, gap, x, wall, top, edge] of [[1, 31, 29, 17, 7, 7], [2, 49, 47, 23, 24, 33], [3, 70, 68, 17, 7, 7]] as const) {
    drove.rect(x - 1, top - 1, 16, 12, WALL).rect(x, top, 14, 10, MOOR).rect(gap, wall, 2, 1, MOOR);
    drove.place({ id: `moor_${n}`, type: 'herdwise:escape_edge', x, y: edge, props: { width: 14, height: 1 } });
  }
  // The pen, 7 x 5 inside, at the end of the road. Its mouth, 2 tiles wide, is on the west.
  drove.rect(86, 17, 9, 7, WALL).rect(87, 18, 7, 5, FLOOR).rect(86, 20, 1, 2, FLOOR);
  drove.place({ id: 'pen', type: 'herdwise:pen', x: 87, y: 18, props: { width: 7, height: 5, mouth: [{ x: 86, y: 20 }, { x: 86, y: 21 }], fence: FENCE } });
  drove.place({ id: 'pen_post', type: 'herdwise:pen_post', x: 85, y: 18 });
  drove.place({ id: 'release', type: 'herdwise:release_point', x: 17, y: 20, props: { stock: 'herdwise:sheep', count: 20, radius: 3 } });

  // The Champions Class: from a knoll in the north, past a bog and a bank of bracken, over the beck and down to the pen.
  const best = b.newMap('champions_class', { width: 64, height: 52, tilesets: cragTilesets, layers });
  best.props({ instancePolicy: 'perParty' });
  best.fill(ROCK).rect(0, 0, 64, 52, WALL, { outline: true });
  // Each field narrows to its gate: the rows with their first and last tile.
  const fields = [
    [[2, 11, 14, 44], [12, 12, 20, 38], [13, 13, 25, 32], [14, 14, 27, 30]],
    [[16, 25, 16, 44], [26, 26, 21, 38], [27, 27, 24, 35], [28, 28, 26, 32], [29, 29, 27, 31], [30, 30, 28, 30]],
    [[33, 37, 24, 35], [38, 38, 26, 32], [39, 39, 27, 31], [40, 40, 28, 30], [42, 44, 26, 32]],
  ] as const;
  for (const rows of fields) {
    for (const [top, bottom, left, right] of rows) best.rect(left - 1, top - 1, right - left + 3, bottom - top + 3, WALL);
    for (const [top, bottom, left, right] of rows) best.rect(left, top, right - left + 1, bottom - top + 1, GRASS);
  }
  handlersRing(best, 2, { x: 28, y: 5 });
  best.rect(9, 3, 5, 1, WALL).rect(9, 4, 5, 2, GRASS).rect(9, 6, 5, 1, WALL).rect(1, 9, 8, 1, WALL);
  // The open side: moor in the west, with the edge of the course at its far end.
  best.rect(1, 17, 15, 9, WALL).rect(1, 18, 15, 7, MOOR);
  best.place({ id: 'open_moor', type: 'herdwise:escape_edge', x: 1, y: 18, props: { width: 1, height: 7 } });
  best.rect(33, 18, 5, 3, BOG).rect(17, 19, 5, 5, BRACKEN);
  best.rect(1, 31, 62, 2, BECK);
  gate(best, 1, { x: 28, y: 15 }, 2, 1, 'south');
  gate(best, 2, { x: 29, y: 31 }, 1, 2, 'south', BRIDGE);
  gate(best, 3, { x: 29, y: 41 }, 1, 1, 'south');
  // The pen, 6 x 4 inside, straight on from gate 3, with a 1-tile mouth on the north.
  best.rect(25, 45, 9, 6, WALL).rect(26, 46, 6, 4, FLOOR).set(29, 45, FLOOR);
  best.place({ id: 'pen', type: 'herdwise:pen', x: 26, y: 46, props: { width: 6, height: 4, mouth: [{ x: 29, y: 45 }], fence: FENCE } });
  best.place({ id: 'pen_post', type: 'herdwise:pen_post', x: 31, y: 44 });
  best.place({ id: 'clegg', type: 'herdwise:release_point', x: 28, y: 5, props: { stock: 'herdwise:ram', count: 1, radius: 0 } });
  best.place({ id: 'release', type: 'herdwise:release_point', x: 28, y: 7, props: { stock: 'herdwise:sheep', count: 12, radius: 2 } });

  return 'Built the showground and the courses.';
};
