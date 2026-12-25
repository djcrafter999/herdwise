import type { FloorPoint } from '@flagstone-engine/sim';
import type { Stock } from './shared.ts';

/** The arithmetic of the flock: pure functions, so that a rule can be read next to its number. */

export interface Vector {
  readonly x: number;
  readonly y: number;
}

/** Two directions this close count as equally good. */
const TIE = 1e-9;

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

const FACING: Readonly<Record<string, Vector>> = {
  north: { x: 0, y: -1 },
  northeast: { x: 1, y: -1 },
  east: { x: 1, y: 0 },
  southeast: { x: 1, y: 1 },
  south: { x: 0, y: 1 },
  southwest: { x: -1, y: 1 },
  west: { x: -1, y: 0 },
  northwest: { x: -1, y: -1 },
};
/** R25: whether a tile is in front of an animal: less than 90 degrees off the way it faces. */
export const isAhead = (animal: Vector, facing: string, tile: Vector): boolean => {
  const way = FACING[facing] ?? { x: 0, y: 1 };
  return (tile.x - animal.x) * way.x + (tile.y - animal.y) * way.y > 0;
};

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

/** An animal that can walk in file. */
export interface Filer extends Vector {
  /** The step it took last, if it was in a file then and that was a moment ago. */
  readonly step: Vector | null;
  /** What dogs and barks push it with now. */
  readonly push: Vector;
  /** The way it went as the first of its file on the last beat; null for all others. */
  readonly bound: Vector | null;
  /** Whether it is first and has found no way on for a while. */
  readonly stuck: boolean;
  /** Whether it has a free tile beside it. */
  readonly room: boolean;
}

/** An animal's place in a file: right behind another one, or first, on its way in some direction. */
export type Place = { readonly ahead: Filer } | { readonly way: Vector };

const HERE: Vector = { x: 0, y: 0 };
const isSome = ({ x, y }: Vector): boolean => x !== 0 || y !== 0;
const dot = (a: Vector, b: Vector): number => a.x * b.x + a.y * b.y;
const less = (a: Vector, b: Vector): Vector => ({ x: a.x - b.x, y: a.y - b.y });

/**
 * R23: the places in file, in the order of `flock`. A file moves only while a dog drives some of it. Then its
 * first animal goes on the way it went, or was pushed, and every other one follows the nearest that is not
 * followed yet: a thread that is pulled off a ball. A first one that is stuck, as in the bend of a lane, gives way to
 * the one with room to walk that is farthest from the dogs. Null for an animal that nobody drives.
 */
export function fileOrder(flock: readonly Filer[], range: number): readonly (Place | null)[] {
  const places = new Map<Filer, Place>();
  const left = new Set(flock);
  for (const start of flock) {
    if (!left.has(start)) continue;
    // Everyone that is within range of one another, from the first to the last.
    const group = new Set([start]);
    for (const animal of group) for (const other of left) if (distance(animal, other) <= range) group.add(other);
    for (const animal of group) left.delete(animal);
    const push = [...group].reduce<Vector>((sum, animal) => add(sum, animal.push), HERE);
    if (![...group].some((animal) => isSome(animal.push))) continue;
    const wayOf = (animal: Filer): Vector => {
      const own = add(animal.push, pull(HERE, animal.step ?? animal.bound ?? HERE, 1));
      return pull(HERE, isSome(own) ? own : push, 1);
    };
    /** How many of the others are ahead of an animal, less those behind it. */
    const passed = (animal: Filer): number => {
      const way = wayOf(animal);
      return [...group].reduce((sum, other) => sum + (distance(animal, other) > range ? 0 : Math.sign(dot(less(other, animal), way))), 0);
    };
    let first = [...group].find((animal) => animal.bound !== null && (animal.stuck || passed(animal) <= 0));
    let way = first === undefined ? HERE : wayOf(first);
    if (first?.stuck === true) {
      const pressed = centre([...group].filter((animal) => isSome(animal.push))) ?? first;
      const others = [...group].filter((animal) => animal.room && animal !== first);
      if (others.length > 0) first = others.reduce((a, b) => (distance(b, pressed) > distance(a, pressed) ? b : a));
      way = pull(pressed, first, 1);
    } else if (first === undefined) {
      first = [...group].reduce((a, b) => (dot(less(b, a), push) > 0 ? b : a));
      way = wayOf(first);
    }
    if (!isSome(way)) continue;
    places.set(first, { way });
    group.delete(first);
    for (let last = first; group.size > 0; ) {
      const next = [...group].reduce((a, b) => (distance(last, b) < distance(last, a) ? b : a));
      places.set(next, { ahead: last });
      group.delete(next);
      last = next;
    }
  }
  return flock.map((animal) => places.get(animal) ?? null);
}

/**
 * R23: where an animal in a file makes for: the tile that the one ahead of it came from. One that is
 * level with that goes only sideways, into line behind it.
 */
export function inTrack(animal: Vector, ahead: Filer): Vector {
  const step = ahead.step ?? HERE;
  const track = less(ahead, step);
  const lead = dot(less(track, animal), step) / (dot(step, step) || 1);
  return lead < 0 ? { x: track.x - lead * step.x, y: track.y - lead * step.y } : track;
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
