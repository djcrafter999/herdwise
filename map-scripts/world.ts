import type { MapBuilder } from '@flagstone-engine/schema';

/**
 * Builds the maps from nothing, on placeholder tiles: a stub showground and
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
const BRACKEN = FELL + 1;
const BECK = FELL + 4;
const BRIDGE = FELL + 5;
const MOOR = FELL + 6;
const TARN = FELL + 7;

const layers = [{ id: 'ground', pass: 'ground' }] as const;
const tilesets = ['herdwise:placeholder'];
const fellTilesets = [...tilesets, 'herdwise:fell_placeholder'];

export default (b: MapBuilder): string => {
  const showground = b.newMap('showground', { width: 24, height: 18, tilesets, layers });
  showground.fill(GRASS).rect(0, 0, 24, 18, WALL, { outline: true });
  showground.rect(12, 9, 10, 1, DIRT).set(22, 9, PORTAL);
  showground.place({ id: 'start', type: 'spawn_point', x: 12, y: 9 });
  showground.place({
    id: 'to_nursery',
    type: 'portal',
    x: 22,
    y: 9,
    props: { to: { map: 'herdwise:nursery_field', x: 4, y: 24 } },
  });

  // The way to Tarn Fell, in the north.
  showground.rect(12, 2, 1, 7, DIRT).set(12, 1, PORTAL);
  showground.place({
    id: 'to_tarn_fell',
    type: 'portal',
    x: 12,
    y: 1,
    props: { to: { map: 'herdwise:tarn_fell', x: 4, y: 41 } },
  });

  // Wilf stands by the Nursery gate.
  showground.place({
    id: 'shepherd',
    type: 'herdwise:show_folk',
    x: 20,
    y: 7,
    props: { name: 'Wilf Dobson', sprite: 'herdwise:character', lines: 'herdwise:lines_shepherd' },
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
    props: { to: { map: 'herdwise:showground', x: 20, y: 9 } },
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
    props: { to: { map: 'herdwise:showground', x: 12, y: 3 } },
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

  return 'Built the stub showground, the Nursery Field and Tarn Fell.';
};
