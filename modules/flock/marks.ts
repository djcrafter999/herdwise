import type { EffectCircle, EffectSprite } from '@flagstone-engine/client';

/**
 * What the client may draw over the field: a frame of a sheet or a soft circle. Never a line or a plain shape,
 * which are slow on weak computers. art-scripts/marks.mjs draws the sheets.
 */
export type Mark = EffectSprite | (EffectCircle & { readonly soft: true });

const RINGS = 'herdwise:rings';
const MARKS = 'herdwise:marks';
/** The radii that have a ring of their own, in tiles. Between two of them the nearest is stretched. */
const [LEAST, MOST] = [2, 7];

/** The frames of `herdwise:marks`; the breath's come after them. */
const FRAMES = { cornerNW: 0, cornerNE: 1, cornerSW: 2, cornerSE: 3, dot: 4, bolt: 5, angry: 6, star: 7, dug: 8, own: 9, mate: 10 } as const;
const BREATH = { first: 12, count: 24 };

type Look = Pick<EffectSprite, 'floor' | 'alpha'>;

/** A sign or mark with its middle at a place in tiles. */
export const mark = (which: keyof typeof FRAMES, x: number, y: number, look: Look): Mark => ({ kind: 'sprite', sprite: MARKS, frame: FRAMES[which], x, y, ...look });

/** The ring round a dog: whole where a standing one presses (R3), broken where a crouched one holds (R12). */
export function ring(tiles: number, holds: boolean, x: number, y: number, look: Look): Mark {
  const drawn = Math.min(MOST, Math.max(LEAST, Math.round(tiles)));
  return { kind: 'sprite', sprite: RINGS, frame: drawn - LEAST + (holds ? MOST - LEAST + 1 : 0), x, y, scale: tiles / drawn, ...look };
}

/** The arc that closes as a dog gets its breath back (R11). `done` goes from 0 to 1. */
export const breath = (done: number, x: number, y: number, look: Look): Mark => ({
  ...{ kind: 'sprite', sprite: MARKS, x, y, ...look },
  frame: BREATH.first + Math.min(BREATH.count - 1, Math.max(0, Math.floor(done * BREATH.count))),
});
