import type { FloorPoint } from '@flagstone-engine/sim';

/** The arithmetic of the flock: pure functions, so that a rule can be read next to its number. */

export interface Vector {
  readonly x: number;
  readonly y: number;
}

/** The eight neighbours of a tile, in a fixed order. */
export const NEIGHBOURS: readonly Vector[] = [
  { x: 0, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: 0 },
  { x: -1, y: -1 },
];

/** Straight-line distance in tiles: the flight distance is a circle, as the ring drawn round a dog is. */
export const distance = (a: Vector, b: Vector): number => Math.hypot(a.x - b.x, a.y - b.y);

/** R3: the push of the dogs an animal can see. Each pushes directly away with weight F - distance + 1; pushes add up. */
export function pressure(animal: Vector, dogs: readonly Vector[], flightDistance: number): Vector {
  let x = 0;
  let y = 0;
  for (const dog of dogs) {
    const d = distance(animal, dog);
    if (d === 0 || d > flightDistance) continue;
    const weight = flightDistance - d + 1;
    x += ((animal.x - dog.x) / d) * weight;
    y += ((animal.y - dog.y) / d) * weight;
  }
  return { x, y };
}

/** Two directions this close count as equally good. */
const TIE = 1e-9;

/**
 * The free neighbouring tile that best matches a direction, or null when
 * none leads that way. `pick` breaks ties: it returns an index below `n`.
 */
export function bestStep(
  from: FloorPoint,
  toward: Vector,
  canStep: (from: FloorPoint, step: Vector) => boolean,
  pick: (n: number) => number,
): FloorPoint | null {
  let best = TIE;
  let choices: Vector[] = [];
  for (const step of NEIGHBOURS) {
    const match = (step.x * toward.x + step.y * toward.y) / Math.hypot(step.x, step.y);
    if (match < best - TIE || match <= TIE || !canStep(from, step)) continue;
    if (match > best + TIE) choices = [];
    best = Math.max(best, match);
    choices.push(step);
  }
  const step = choices.length > 1 ? choices[pick(choices.length)] : choices[0];
  return step === undefined ? null : { x: from.x + step.x, y: from.y + step.y, floor: from.floor };
}
