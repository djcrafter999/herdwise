import { add, bestStep, centre, distance, pressure, pull, type Vector } from '../flock/think.ts';

/**
 * Two dogs that pen a flock by standing and walking only: the brain of the
 * bot dogs in `run.test.ts` and in the captures. It knows what a player can
 * see (the walls, the animals and the dogs) and the rules a player learns: an
 * animal walks away from a dog and toward its flock.
 */

/** What the brain needs to know of a course. */
export interface Ground {
  readonly width: number;
  readonly height: number;
  /** Walls, fences, posts and portals: tiles nobody should walk on. */
  blocked(x: number, y: number): boolean;
  canSee(from: Vector, to: Vector): boolean;
  /** Where the flock should end: a tile at the back of the pen. */
  readonly pen: Vector;
  inPen(tile: Vector): boolean;
  /** The animals' numbers (docs/design.md, R3 and R5). */
  readonly flightDistance: number;
  readonly cohesionWeight: number;
  readonly cohesionRange: number;
  readonly comfortRadius: number;
  readonly stayThreshold: number;
}

/** Dogs keep this far from the animals when they walk round. */
const BERTH = 5;
/** What a tile of walking costs against a tile that an animal gains. */
const WALK_COST = 0.05;
/** How much more the last animal counts than the first, so that the flock stays together. */
const REAR = 0.6;

/** Tiles behind the first animal past which being last counts no more, so that one stray doesn't draw both dogs away. */
const TAIL = 5;
/** Turns without progress before the dogs push the front of the flock instead of its rear. */
const PATIENCE = 10;
/** Turns they keep that up. */
const SHOVE = 16;
/** How much more the first animals count then. */
const FRONT = 1;

const STEPS: readonly Vector[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
];

const same = (a: Vector, b: Vector): boolean => a.x === b.x && a.y === b.y;

export class Drovers {
  readonly #ground: Ground;
  /** The length of the way to the pen, from every tile. */
  readonly #toPen: Float64Array;
  /** The way the whole flock had left when it last got nearer, and the turns since then. */
  #left = Number.POSITIVE_INFINITY;
  #stalled = 0;

  constructor(ground: Ground) {
    this.#ground = ground;
    this.#toPen = this.#wayTo(ground.pen, () => 1);
  }

  /** The next tile for each of two dogs; its own tile to stand. */
  next(dogs: readonly [Vector, Vector], animals: readonly Vector[]): readonly [Vector, Vector] {
    let [a, b] = this.#spots(dogs, animals);
    // Each dog takes the spot that makes the two ways shortest together.
    if (distance(dogs[0], a) + distance(dogs[1], b) > distance(dogs[0], b) + distance(dogs[1], a)) [a, b] = [b, a];
    return [this.#walk(dogs[0], a, animals), this.#walk(dogs[1], b, animals)];
  }

  /** The two tiles from which the dogs would move the flock best. */
  #spots(dogs: readonly [Vector, Vector], animals: readonly Vector[]): [Vector, Vector] {
    const ground = this.#ground;
    const { flightDistance } = ground;
    const taken = new Set(animals.map((animal) => this.#index(animal)));
    const ways = animals.map((animal) => this.#far(animal));
    const nearest = Math.min(...ways.filter((_, i) => !ground.inPen(animals[i] as Vector)));
    const left = ways.reduce((sum, way) => sum + way, 0);
    this.#stalled += 1;
    if (left < this.#left - 1 || this.#stalled > PATIENCE + SHOVE) {
      this.#left = left;
      this.#stalled = 0;
    }
    // A flock that is stuck in a gap needs its front pushed first.
    const weight = (way: number): number =>
      this.#stalled > PATIENCE ? 1 / (1 + FRONT * (way - nearest)) : 1 + REAR * Math.min(way - nearest, TAIL);
    const flock = animals.map((animal, i) => {
      const mates = animals.filter((mate) => mate !== animal && distance(animal, mate) <= ground.cohesionRange);
      const middle = centre(mates);
      const drawn =
        middle === null || distance(animal, middle) <= ground.comfortRadius || !ground.canSee(animal, middle)
          ? { x: 0, y: 0 }
          : pull(animal, middle, ground.cohesionWeight);
      return { at: animal, way: ways[i] ?? 0, drawn, weight: weight(ways[i] ?? 0), penned: ground.inPen(animal) };
    });
    const canStep = (at: Vector, step: Vector): boolean => {
      const free = (x: number, y: number) => !ground.blocked(x, y) && !taken.has(y * ground.width + x);
      return free(at.x + step.x, at.y + step.y) && (step.x === 0 || step.y === 0 || (free(at.x + step.x, at.y) && free(at.x, at.y + step.y)));
    };

    // Every tile near enough to press an animal, and what a dog there would do to each.
    const candidates = new Map<number, { tile: Vector; pushes: (Vector | undefined)[] }>();
    const weigh = (tile: Vector) => ({
      tile,
      pushes: flock.map(({ at }) =>
        distance(at, tile) <= flightDistance && ground.canSee(tile, at) ? pressure(at, [tile], flightDistance) : undefined,
      ),
    });
    for (const { at } of flock)
      for (let y = Math.max(1, at.y - flightDistance); y <= at.y + flightDistance; y++)
        for (let x = Math.max(1, at.x - flightDistance); x <= at.x + flightDistance; x++) {
          const index = y * ground.width + x;
          if (x >= ground.width || y >= ground.height || candidates.has(index) || taken.has(index)) continue;
          if (ground.blocked(x, y) || ground.inPen({ x, y }) || distance(at, { x, y }) > flightDistance) continue;
          candidates.set(index, weigh({ x, y }));
        }

    type Candidate = ReturnType<typeof weigh>;
    const gain = (one: Candidate, two: Candidate): number => {
      let sum = 0;
      for (const [i, animal] of flock.entries()) {
        const push = add(one.pushes[i] ?? { x: 0, y: 0 }, two.pushes[i] ?? { x: 0, y: 0 });
        const total = add(push, animal.drawn);
        if (Math.hypot(total.x, total.y) < ground.stayThreshold) continue;
        const to = bestStep({ ...animal.at, floor: 0 }, total, canStep, () => 0, push.x !== 0 || push.y !== 0);
        if (to === null) continue;
        // One in the pen that moves up makes room for the next. One that is let out costs more than it was worth.
        if (animal.penned && !ground.inPen(to)) sum -= 5;
        else sum += (animal.way - this.#far(to)) * (animal.penned ? 1 : animal.weight);
      }
      return sum;
    };
    const spots = [weigh(dogs[0]), weigh(dogs[1])] as [Candidate, Candidate];
    for (let round = 0; round < 4; round++) {
      const mine = round % 2 === 0 ? 0 : 1;
      const mate = spots[1 - mine] as Candidate;
      let best = Number.NEGATIVE_INFINITY;
      for (const candidate of [spots[mine] as Candidate, ...candidates.values()]) {
        if (same(candidate.tile, mate.tile)) continue;
        const score = gain(candidate, mate) - WALK_COST * distance(dogs[mine] as Vector, candidate.tile);
        if (score <= best + 1e-9) continue;
        best = score;
        spots[mine] = candidate;
      }
    }
    return [spots[0].tile, spots[1].tile];
  }

  /** The next tile on the way to a spot, round the flock and not through it. */
  #walk(dog: Vector, spot: Vector, animals: readonly Vector[]): Vector {
    if (same(dog, spot)) return dog;
    const way = this.#wayTo(spot, (tile) => {
      const near = Math.min(...animals.map((animal) => distance(animal, tile)));
      return near < BERTH ? 1 + (BERTH - near) * 2 : 1;
    });
    let best = dog;
    for (const step of STEPS) {
      const to = add(dog, step);
      if (!this.#open(dog, step) || animals.some((animal) => same(animal, to))) continue;
      if ((way[this.#index(to)] ?? 0) < (way[this.#index(best)] ?? 0)) best = to;
    }
    return best;
  }

  #index(tile: Vector): number {
    return tile.y * this.#ground.width + tile.x;
  }

  #far(tile: Vector): number {
    return this.#toPen[this.#index(tile)] ?? Number.POSITIVE_INFINITY;
  }

  /** Whether a step from a tile leads onto open ground, past no corner. */
  #open(at: Vector, step: Vector): boolean {
    const { blocked } = this.#ground;
    const x = at.x + step.x;
    const y = at.y + step.y;
    return !blocked(x, y) && (step.x === 0 || step.y === 0 || (!blocked(x, at.y) && !blocked(at.x, y)));
  }

  /** The cost of the way from every tile to `goal`; Infinity where there is none. */
  #wayTo(goal: Vector, cost: (tile: Vector) => number): Float64Array {
    const total = new Float64Array(this.#ground.width * this.#ground.height).fill(Number.POSITIVE_INFINITY);
    const costs = new Map<number, number>();
    total[this.#index(goal)] = 0;
    let queue: Vector[] = [goal];
    while (queue.length > 0) {
      const next: Vector[] = [];
      for (const at of queue) {
        const index = this.#index(at);
        const each = costs.get(index) ?? cost(at);
        costs.set(index, each);
        for (const step of STEPS) {
          if (!this.#open(at, step)) continue;
          const to = add(at, step);
          const sum = (total[index] ?? 0) + each * Math.hypot(step.x, step.y);
          if (sum >= (total[this.#index(to)] ?? 0) - 1e-9) continue;
          total[this.#index(to)] = sum;
          next.push(to);
        }
      }
      queue = next;
    }
    return total;
  }
}
