import type { FloorPoint } from '@flagstone-engine/sim';
import type { Stock } from './shared.ts';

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

/** A dog as an animal sees it. A crouched one presses at 1 tile and alarms nobody (R12). */
export interface Dog extends Vector {
  readonly crouched?: boolean;
}

/** The distance at which a dog presses an animal. */
const reachOf = (dog: Dog, flightDistance: number): number => (dog.crouched === true ? 1 : flightDistance);

/** R3: the push of the dogs an animal can see. Each pushes directly away with weight F - distance + 1; pushes add up. */
export function pressure(animal: Vector, dogs: readonly Dog[], flightDistance: number): Vector {
  let x = 0;
  let y = 0;
  for (const dog of dogs) {
    const d = distance(animal, dog);
    const reach = reachOf(dog, flightDistance);
    if (d === 0 || d > reach) continue;
    const weight = reach - d + 1;
    x += ((animal.x - dog.x) / d) * weight;
    y += ((animal.y - dog.y) / d) * weight;
  }
  return { x, y };
}

/** Alarm never goes over this (R7). */
export const MOST_ALARM = 100;

/** How far off the standing dogs within an animal's flight distance are. */
export const standingNear = (animal: Vector, dogs: readonly Dog[], flightDistance: number): number[] =>
  dogs.flatMap((dog) => (dog.crouched === true || distance(animal, dog) > flightDistance ? [] : [distance(animal, dog)]));

/**
 * R7: an animal's alarm a beat later. `dogs` are the ones it can see. Each
 * standing one within its flight distance adds alarm, more within half of it; with none
 * there alarm falls, `calmer` times as fast as usual.
 */
export function alarmAfter(alarm: number, animal: Vector, dogs: readonly Dog[], stock: Stock, calmer = 1): number {
  const near = standingNear(animal, dogs, stock.flightDistance);
  if (near.length === 0) return Math.max(0, alarm - stock.alarmDecay * calmer);
  const gain = near.reduce((sum, d) => sum + (d <= stock.flightDistance / 2 ? stock.alarmGainNear : stock.alarmGainFar), 0);
  return Math.min(MOST_ALARM, alarm + gain);
}

/** R10: the push of a bark, straight away from where the dog barked. */
export const barkPush = (animal: Vector, bark: Vector, weight: number): Vector => pull(bark, animal, weight);

export const add = (a: Vector, b: Vector): Vector => ({ x: a.x + b.x, y: a.y + b.y });

/** A pull of `weight` from one point toward another; none between a point and itself. */
export function pull(from: Vector, to: Vector, weight: number): Vector {
  const d = distance(from, to);
  return d === 0 ? { x: 0, y: 0 } : { x: ((to.x - from.x) / d) * weight, y: ((to.y - from.y) / d) * weight };
}

/** The middle of some tiles, or null for none. */
export function centre(points: readonly Vector[]): Vector | null {
  if (points.length === 0) return null;
  const sum = points.reduce<Vector>(add, { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}

/**
 * The next tile to make for on a planned path, from wherever the animal is
 * now: the one after its own tile, or the path's nearest tile when it was
 * pushed off it. Null at the path's end.
 */
export function nextOnPath(at: Vector, path: readonly Vector[]): Vector | null {
  let nearest = 0;
  for (const [i, tile] of path.entries()) {
    if (tile.x === at.x && tile.y === at.y) return path[i + 1] ?? null;
    const best = path[nearest];
    if (best !== undefined && distance(at, tile) < distance(at, best)) nearest = i;
  }
  return path[nearest] ?? null;
}

/** Two directions this close count as equally good. */
const TIE = 1e-9;

/**
 * R6: the free neighbouring tile that best matches a direction, or null when
 * none leads that way. With `sideways` a tile square to the direction will
 * do too; one that leads back never does. `pick` breaks ties: it returns an index below `n`.
 */
export function bestStep(
  from: FloorPoint,
  toward: Vector,
  canStep: (from: FloorPoint, step: Vector) => boolean,
  pick: (n: number) => number,
  sideways: boolean,
): FloorPoint | null {
  const least = sideways ? -TIE : TIE;
  let best = least;
  let choices: Vector[] = [];
  for (const step of NEIGHBOURS) {
    const match = (step.x * toward.x + step.y * toward.y) / Math.hypot(step.x, step.y);
    if (match < best - TIE || match < least || !canStep(from, step)) continue;
    if (match > best + TIE) choices = [];
    best = Math.max(best, match);
    choices.push(step);
  }
  const step = choices.length > 1 ? choices[pick(choices.length)] : choices[0];
  return step === undefined ? null : { x: from.x + step.x, y: from.y + step.y, floor: from.floor };
}
