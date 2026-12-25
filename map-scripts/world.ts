import type { MapBuilder } from '@flagstone-engine/schema';

/**
 * Builds the maps from nothing: for now a bare fenced field that stands in
 * for the showground, on placeholder tiles.
 *
 * The files in content/maps/ are this script's output. To change the maps,
 * edit this script, delete content/maps/ and run:
 *   flagstone map script map-scripts/world.ts
 */

/** Global tile IDs of the placeholder tileset (`flagstone docs content`). */
const GRASS = 1;
const WALL = 5;

export default (b: MapBuilder): string => {
  const showground = b.newMap('showground', {
    width: 24,
    height: 18,
    tilesets: ['herdwise:placeholder'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  showground.fill(GRASS).rect(0, 0, 24, 18, WALL, { outline: true });
  showground.place({ id: 'start', type: 'spawn_point', x: 12, y: 9 });
  return 'Built a bare showground.';
};
