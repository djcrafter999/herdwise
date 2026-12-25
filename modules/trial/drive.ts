import type { Gait, Stock } from '../flock/shared.ts';
import { add, distance, fileOrder, inTrack, MOST_ALARM, NEIGHBOURS, type Place, pressure, pull, standingNear, type Vector } from '../flock/think.ts';

/**
 * Dogs that pen a flock by standing and walking only: the brain of the
 * bot dogs in the run tests and in the captures. It knows what a player can
 * see (the walls, the animals and their gaits, the dogs) and the rules a
 * player learns. On every turn it plays a few dozen plans forward in its head
 * for a couple of seconds, by those rules, and follows the best one.
 */

/** A place where animals should end. */
export interface Pen {
  /** A tile at its back. */
  readonly back: Vector;
  holds(tile: Vector): boolean;
}

/** What the brain needs to know of a course. */
export interface Ground {
  readonly width: number;
  readonly height: number;
  /** Walls, fences, water, posts and portals: tiles nobody should walk on. */
  blocked(x: number, y: number): boolean;
  canSee(from: Vector, to: Vector): boolean;
  /** The pen, or pen A and pen B on a course with two (R26). */
  readonly pens: readonly Pen[];
  /** Ground that draws a species: water one that swims (R23), crag one that climbs (R24). Without this there is none. */
  isHaven?(x: number, y: number): boolean;
  /** Where an animal is lost (R19). */
  isLost?(x: number, y: number): boolean;
}

/** The rules' numbers (docs/design.md, "The flock"). */
export interface Rules {
  readonly stock: Omit<Stock, 'name' | 'sprite' | 'barkAlarm' | 'traits'> & { readonly traits?: readonly string[] };
  readonly stayThreshold: number;
  readonly momentumWeight: number;
  readonly trotThreshold: number;
  readonly walkRestBeats: number;
  readonly trotRestBeats: number;
  readonly settleFactor: number;
  readonly panicRadius: number;
  readonly panicAlarm: number;
  readonly pondRange: number;
  readonly pondWeight: number;
  readonly cragRange: number;
  readonly cragWeight: number;
  readonly crowdTiles: number;
  readonly leadRange: number;
  readonly leadWeight: number;
  readonly digInAfterMs: number;
  readonly digInMs: number;
  readonly stepMs: number;
}

/** An animal as a player sees it. */
export interface Seen extends Vector {
  readonly id: number;
  readonly gait: Gait;
  /** Whether it has dug in (R24). */
  readonly dug: boolean;
  /** Whether it is for pen B (R26). */
  readonly other: boolean;
  /** Whether it is the ram (R25). */
  readonly ram?: boolean;
}

/** How the dogs work. A narrow course asks for other habits than an open one. */
export interface Habits {
  /** Beats that a plan is played forward. */
  readonly horizon: number;
  /** The cost of each gap that an animal still has to go through, the mouth of the pen among them. */
  readonly gap: number;
  /** The cost of each tile between the place behind the last animal and the dog that is nearer to it. */
  readonly dog: number;
  /** The most animals to drive at once. A species that doesn't bunch goes home a few at a time. Without this, all of them. */
  readonly few?: number;
  /** The cost of each beat of bolting, for an animal. Without this, `COST.bolt`. A big flock in a narrow road wants bolder dogs. */
  readonly bold?: number;
  /** Beats without headway after which the dogs hurry back behind the flock, and one there barks. Without this, never. */
  readonly patience?: number;
  /** The first throw of the dice. Another one makes another run. */
  readonly dice?: number;
}

/** Plans tried on one turn: at random round the flock, and then near the best. */
const SCOUTS = 26;
const PUSHES = 14;
const REFINES = 14;

/** What a plan costs, in tiles that one animal still has to go. */
const COST = {
  /** For the last animal, on top of its own way, so that the flock stays together. */
  last: 1.5,
  /** For each animal and beat of bolting. */
  bolt: 1.2,
  /** For each point of alarm over `UNEASY`, at the end of the plan. */
  alarm: 0.06,
  /** For each tile that an animal is farther than `APART` from the middle of the flock. */
  apart: 0.5,
  /** For an animal that stands in a gap one tile wide, or just behind it, where it is in the way of the next. */
  corks: 4,
  /** For each step that an animal in the pen has to its back, which makes room at the mouth. */
  room: 3,
  /** For a dog that has gone through a gap before the last animal. */
  early: 10,
  /** For an animal that is lost. */
  lost: 40,
  /** For an animal in the wrong pen of two. */
  wrong: 25,
  /** Steps from the back of the wrong pen within which an animal costs one more for each. */
  keep: 8,
  /** For an animal that leaves the pen. */
  escaped: 8,
  /** For each beat of a dog that crowds the ram. */
  crowd: 3,
  /** For each tile between the place behind the last animal and each other dog. */
  mate: 0.06,
};
/** Steps to a tile where there is no way. */
const FAR = 9999;
/** How near two dogs must be to move the ram (R25). */
const RAM_REACH = 4;
/** How far a bark reaches (R10). */
const BARK = 6;
/** How much more the way back behind a stuck flock counts. */
const HURRY = 8;
/** Nobody in the way. */
const NOBODY: ReadonlySet<number> = new Set();
/** Tiles side by side that still make a gap. */
const GAP = 2;
/** The alarm from which the next step nearer may make an animal bolt. */
const UNEASY = 35;
/** A step this many beats old still says which way a file goes (R23). */
const FRESH = 8;
/** How far an animal may be from the middle of the flock (tiles). */
const APART = 6;

/** A pen and the ways to it. */
interface Home extends Pen {
  readonly steps: Int16Array;
  /** The number of gaps on the way to it, from every tile. */
  readonly gaps: Uint8Array;
}

/** What the brain remembers of an animal from turn to turn. */
interface Memory extends Vector {
  readonly id: number;
  readonly home: Home;
  readonly ram: boolean;
  alarm: number;
  /** Beats it still rests. */
  rest: number;
  hx: number;
  hy: number;
  /** The last step it took, for a species that walks in file (R23). */
  step: Vector | null;
  /** Beats since that step. */
  still: number;
  bound: Vector | null;
  /** Whether a dog made it bolt, so that it frightens others (R23). */
  spooked: boolean;
  /** The lone dog that presses it, by its place in the team, and for how many beats (R24). */
  lone: number;
  pressed: number;
  /** Beats for which it is still dug in against that dog. */
  dug: number;
}

/** Every order of a few things, the given one first. */
function orders<T>(things: readonly T[]): readonly (readonly T[])[] {
  if (things.length < 2) return [things];
  return things.flatMap((first, i) => orders(things.filter((_, other) => other !== i)).map((rest) => [first, ...rest]));
}

export class Drovers {
  readonly #ground: Ground;
  readonly #rules: Rules;
  readonly #habits: Habits;
  readonly #climbs: boolean;
  readonly #digs: boolean;
  /** Beats of a lone dog after which an animal digs in, and for how many (R24). */
  readonly #stubbornAfter: number;
  readonly #digBeats: number;
  readonly #size: number;
  readonly #open: Uint8Array;
  readonly #homes: readonly Home[];
  /** Gaps one tile wide, and the tile behind each: 1 for a tile that must be kept clear. */
  readonly #clear: Uint8Array;
  /** Steps to a tile from every other one, worked out when first needed. */
  readonly #fields = new Map<number, Int16Array>();
  /** 0 not looked at yet, 1 hidden, 2 in sight. */
  readonly #sight: Uint8Array;
  readonly #memory = new Map<number, Memory>();
  /** For every tile of a course with ponds or crags: the nearest such tile that an animal there makes for, and null for none. */
  readonly #havens = new Map<number, Vector | null>();
  #plan: readonly Vector[] | null = null;
  /** The animals that are driven now, by id. */
  #party: ReadonlySet<number> = new Set();
  /** Whether a flock for two pens is still on the way that they share. */
  #together = false;
  /** The shortest way that the party has had left, all together, and the beats since. */
  #least = Number.POSITIVE_INFINITY;
  #stalled = 0;
  #dice: number;

  constructor(ground: Ground, rules: Rules, habits: Habits) {
    this.#ground = ground;
    this.#rules = rules;
    this.#habits = habits;
    this.#dice = habits.dice ?? 1;
    this.#climbs = rules.stock.traits?.includes('climbs') === true;
    this.#digs = rules.stock.traits?.includes('digs') === true;
    this.#stubbornAfter = Math.round(rules.digInAfterMs / rules.stepMs);
    this.#digBeats = Math.round(rules.digInMs / rules.stepMs);
    this.#size = ground.width * ground.height;
    this.#open = Uint8Array.from({ length: this.#size }, (_, i) =>
      ground.blocked(i % ground.width, Math.floor(i / ground.width)) ? 0 : 1,
    );
    this.#sight = new Uint8Array(this.#size * this.#size);
    this.#clear = new Uint8Array(this.#size);
    this.#homes = ground.pens.map((pen) => {
      const steps = this.#field(this.#index(pen.back.x, pen.back.y));
      return { ...pen, steps, gaps: this.#findGaps(pen.back, steps) };
    });
  }

  /** How many open tiles lie side by side across a tile, along x or y. */
  #across(x: number, y: number, dx: number, dy: number): number {
    let tiles = 1;
    for (const way of [1, -1]) for (let i = way; this.#isOpen(x + i * dx, y + i * dy); i += way) tiles += 1;
    return tiles;
  }

  /** Counts the gaps on the way from every tile, and marks the tiles where one animal stops all the others. */
  #findGaps(goal: Vector, steps: Int16Array): Uint8Array {
    const gaps = new Uint8Array(this.#size);
    const { width } = this.#ground;
    const tiles = Array.from({ length: this.#size }, (_, i) => i).filter((i) => this.#open[i] === 1);
    // From near to far, so that the next tile on the way is always done.
    tiles.sort((a, b) => (steps[a] ?? 0) - (steps[b] ?? 0));
    const narrow = new Set<number>();
    for (const i of tiles) {
      const at = { x: i % width, y: Math.floor(i / width) };
      const room = Math.min(this.#across(at.x, at.y, 1, 0), this.#across(at.x, at.y, 0, 1));
      if (room <= GAP) narrow.add(i);
      const next = this.#step(at, goal, NOBODY, []);
      const to = this.#index(next.x, next.y);
      gaps[i] = (gaps[to] ?? 0) + (narrow.has(i) && !narrow.has(to) ? 1 : 0);
      if (room === 1) {
        this.#clear[i] = 1;
        this.#clear[to] = 1;
      }
    }
    return gaps;
  }

  /** The next tile for each dog; its own tile to stand. `beats` have passed since the last turn. */
  next(dogs: readonly Vector[], animals: readonly Seen[], beats: number): readonly Vector[] {
    // One where the dogs don't go, past a gap in a wall, is left there.
    const within = animals.filter(({ x, y, other }) => (this.#homes[other ? 1 : 0]?.steps[this.#index(x, y)] ?? FAR) < FAR);
    this.#remember(dogs, within, beats);
    const flock = within.map((animal) => this.#memory.get(animal.id) as Memory);
    this.#pickParty(flock);
    const party = flock.filter((animal) => this.#party.has(animal.id));
    const behind = this.#behind(party);
    this.#watch(party, beats);
    let best = this.#plan ?? dogs;
    let least = this.#cost(dogs, best, flock, behind);
    const attempt = (plan: readonly Vector[]): void => {
      const cost = this.#cost(dogs, plan, flock, behind);
      if (cost >= least) return;
      least = cost;
      best = plan;
    };
    attempt(dogs);
    attempt(dogs.map(() => behind));
    for (let i = 0; i < SCOUTS; i++) attempt(dogs.map((dog) => this.#scout(party, dog)));
    for (let i = 0; i < PUSHES; i++) attempt(this.#pushers(party, dogs));
    for (let i = 0; i < REFINES; i++) {
      // One of the dogs goes somewhere else, or all of them do.
      const which = this.#roll(dogs.length + 1);
      attempt(best.map((goal, dog) => (which === dog || which === dogs.length ? this.#near(goal) : goal)));
    }
    this.#plan = best;
    return this.#walk(dogs, best, new Set(flock.map(({ x, y }) => this.#index(x, y))));
  }

  /** Whether the flock has made headway lately. */
  #watch(party: readonly Memory[], beats: number): void {
    const left = party.reduce((sum, { x, y, home }) => sum + (home.steps[this.#index(x, y)] ?? 0), 0);
    this.#stalled = left < this.#least ? 0 : this.#stalled + beats;
    this.#least = Math.min(this.#least, left);
  }

  get #isStuck(): boolean {
    return this.#stalled > (this.#habits.patience ?? Number.POSITIVE_INFINITY);
  }

  /** The dog that should bark, by its place in the team: one behind a few animals that are stuck. -1 for none. */
  barker(dogs: readonly Vector[]): number {
    if (!this.#isStuck) return -1;
    return dogs.findIndex((dog) => {
      const near = [...this.#memory.values()].filter((animal) => this.#party.has(animal.id) && distance(animal, dog) <= BARK && this.#sees(dog.x, dog.y, animal.x, animal.y));
      return near.length >= 3 && near.every(({ x, y, home }) => (home.steps[this.#index(x, y)] ?? 0) < (home.steps[this.#index(dog.x, dog.y)] ?? 0));
    });
  }

  /** The nearest few that are still out, all for the same pen, and then the next few when those are in or lost. */
  #pickParty(flock: readonly Memory[]): void {
    const out = flock.filter((animal) => !animal.home.holds(animal));
    // With two pens: all of them together to the parting of the ways, and then those for one pen at a time (R26).
    if (this.#homes.length > 1 && out.some(({ x, y, home }) => (home.gaps[this.#index(x, y)] ?? 0) > 1)) {
      this.#together = true;
      this.#party = new Set(flock.map((animal) => animal.id));
      return;
    }
    if (!this.#together && out.some((animal) => this.#party.has(animal.id))) return;
    this.#together = false;
    const way = ({ x, y, home }: Memory): number => home.steps[this.#index(x, y)] ?? 0;
    out.sort((a, b) => way(a) - way(b));
    const next = out.filter((animal) => animal.home === out[0]?.home);
    this.#least = Number.POSITIVE_INFINITY;
    this.#party = new Set(next.slice(0, this.#habits.few).map((animal) => animal.id));
  }

  /** A step of each dog toward its goal, one after the other. */
  #walk(dogs: readonly Vector[], goals: readonly Vector[], taken: ReadonlySet<number>): Vector[] {
    const now = [...dogs];
    for (const [i, dog] of dogs.entries()) now[i] = this.#step(dog, goals[i] ?? dog, taken, now.filter((_, other) => other !== i));
    return now;
  }

  /** A number below `n`, the same ones on every run. */
  #roll(n: number): number {
    this.#dice = (Math.imul(this.#dice, 1103515245) + 12345) & 0x7fffffff;
    return (this.#dice >> 8) % n;
  }

  #index(x: number, y: number): number {
    return y * this.#ground.width + x;
  }

  #isOpen(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.#ground.width && y < this.#ground.height && this.#open[this.#index(x, y)] === 1;
  }

  #sees(ax: number, ay: number, bx: number, by: number): boolean {
    const i = this.#index(ax, ay) * this.#size + this.#index(bx, by);
    if (this.#sight[i] === 0) this.#sight[i] = this.#ground.canSee({ x: ax, y: ay }, { x: bx, y: by }) ? 2 : 1;
    return this.#sight[i] === 2;
  }

  /** The steps from every tile to a goal; a big number where there is no way. A diagonal takes as long as a straight step. */
  #field(goal: number): Int16Array {
    const known = this.#fields.get(goal);
    if (known !== undefined) return known;
    const { width } = this.#ground;
    const steps = new Int16Array(this.#size).fill(FAR);
    const queue = [goal];
    steps[goal] = 0;
    for (const at of queue) {
      const x = at % width;
      const y = Math.floor(at / width);
      for (const step of NEIGHBOURS) {
        const to = this.#index(x + step.x, y + step.y);
        if (!this.#isOpen(x + step.x, y + step.y) || steps[to] !== FAR) continue;
        if (step.x !== 0 && step.y !== 0 && !(this.#isOpen(x + step.x, y) && this.#isOpen(x, y + step.y))) continue;
        steps[to] = (steps[at] ?? 0) + 1;
        queue.push(to);
      }
    }
    this.#fields.set(goal, steps);
    return steps;
  }

  /** Follows what each animal must feel by now: alarm can't be seen, but its gait and the dogs near it can. */
  #remember(dogs: readonly Vector[], animals: readonly Seen[], beats: number): void {
    const { stock, trotThreshold, walkRestBeats, trotRestBeats } = this.#rules;
    const ids = new Set(animals.map((animal) => animal.id));
    for (const id of this.#memory.keys()) if (!ids.has(id)) this.#memory.delete(id);
    for (const { id, x, y, gait, dug, other, ram = false } of animals) {
      const was = this.#memory.get(id);
      let alarm = was?.alarm ?? 0;
      const mood = { x, y, lone: was?.lone ?? -1, pressed: was?.pressed ?? 0, dug: dug ? Math.max(1, was?.dug ?? 0) : 0 };
      for (let i = 0; i < beats; i++) alarm = this.#alarmAfter(alarm, x, y, this.#digIn(mood, this.#pressing({ x, y, ram }, dogs), dogs, 1));
      // What it does is seen, not worked out.
      if (!dug) mood.dug = 0;
      else if (was === undefined || was.dug === 0) mood.dug = this.#digBeats;
      const [low, high] =
        gait === 'bolt'
          ? [stock.boltThreshold, MOST_ALARM]
          : gait === 'trot'
            ? [trotThreshold, stock.boltThreshold - 1]
            : [0, trotThreshold - 1];
      const moved = was !== undefined && (was.x !== x || was.y !== y);
      const rest = gait === 'bolt' ? 0 : gait === 'trot' ? trotRestBeats : walkRestBeats;
      this.#memory.set(id, {
        id,
        home: this.#homes[other ? 1 : 0] as Home,
        ram,
        ...mood,
        alarm: Math.min(Math.max(alarm, low), high),
        rest: moved ? rest : Math.max(0, (was?.rest ?? 0) - beats),
        hx: moved ? Math.sign(x - was.x) : 0,
        hy: moved ? Math.sign(y - was.y) : 0,
        step: moved ? { x: Math.sign(x - was.x), y: Math.sign(y - was.y) } : (was?.step ?? null),
        still: moved ? 0 : (was?.still ?? 0) + beats,
        bound: was?.bound ?? null,
        spooked: gait === 'bolt' && (was?.spooked === true || standingNear({ x, y }, dogs, stock.flightDistance).length > 0),
      });
    }
  }

  #inAnyPen(tile: Vector): boolean {
    return this.#homes.some((home) => home.holds(tile));
  }

  #isAfloat({ x, y }: Vector): boolean {
    return this.#rules.stock.traits?.includes('swims') === true && this.#ground.isHaven?.(x, y) === true;
  }

  /** The dogs that an animal takes notice of: on a pond, none if there is only one (R23), and nor does the ram mind only one (R25). */
  #pressing(animal: Vector & { readonly ram: boolean }, dogs: readonly Vector[]): readonly Vector[] {
    if (animal.ram) {
      const close = dogs.filter((dog) => distance(dog, animal) <= RAM_REACH && this.#sees(dog.x, dog.y, animal.x, animal.y));
      return close.length < 2 ? [] : close;
    }
    if (!this.#isAfloat(animal)) return dogs;
    const { flightDistance } = this.#rules.stock;
    const near = dogs.filter((dog) => distance(dog, animal) <= flightDistance && this.#sees(dog.x, dog.y, animal.x, animal.y));
    return near.length === 1 ? [] : dogs;
  }

  /** R24: a beat of a lone dog, for a species that digs in. Returns the dogs that the animal still takes notice of. */
  #digIn(animal: Vector & { lone: number; pressed: number; dug: number }, pressing: readonly Vector[], dogs: readonly Vector[], beats: number): readonly Vector[] {
    if (!this.#digs) return pressing;
    const { flightDistance } = this.#rules.stock;
    const near = dogs.flatMap((dog, i) =>
      distance(dog, animal) <= flightDistance && this.#sees(dog.x, dog.y, animal.x, animal.y) ? [i] : [],
    );
    if (animal.dug > 0) {
      animal.dug -= beats;
      if (animal.dug > 0 && near.every((i) => i === animal.lone)) return pressing.filter((dog) => dog !== dogs[animal.lone]);
      animal.dug = 0;
      animal.lone = -1;
    }
    const [lone = -1] = near.length === 1 ? near : [];
    animal.pressed = lone >= 0 && lone === animal.lone ? animal.pressed + beats : 0;
    animal.lone = lone;
    if (animal.pressed < this.#stubbornAfter) return pressing;
    animal.dug = this.#digBeats;
    animal.pressed = 0;
    return pressing.filter((dog) => dog !== dogs[animal.lone]);
  }

  /** The pond or crag tile that draws an animal, if it isn't on one (R23, R24). */
  #havenNear(animal: Vector): Vector | null {
    const { isHaven } = this.#ground;
    if (isHaven === undefined || isHaven(animal.x, animal.y)) return null;
    const range = this.#climbs ? this.#rules.cragRange : this.#rules.pondRange;
    const at = this.#index(animal.x, animal.y);
    const known = this.#havens.get(at);
    if (known !== undefined) return known;
    let best: Vector | null = null;
    for (let y = animal.y - range; y <= animal.y + range; y++)
      for (let x = animal.x - range; x <= animal.x + range; x++) {
        const far = distance(animal, { x, y });
        if (far > range || (best !== null && far >= distance(animal, best))) continue;
        if (this.#isOpen(x, y) && isHaven(x, y) && this.#sees(animal.x, animal.y, x, y)) best = { x, y };
      }
    this.#havens.set(at, best);
    return best;
  }

  /** R7 and R16. */
  #alarmAfter(alarm: number, x: number, y: number, dogs: readonly Vector[]): number {
    const { stock, settleFactor } = this.#rules;
    let gain = 0;
    for (const dog of dogs) {
      const d = Math.hypot(dog.x - x, dog.y - y);
      if (d > stock.flightDistance || !this.#sees(dog.x, dog.y, x, y)) continue;
      gain += d <= stock.flightDistance / 2 ? stock.alarmGainNear : stock.alarmGainFar;
    }
    if (gain > 0) return Math.min(MOST_ALARM, alarm + gain);
    return Math.max(0, alarm - stock.alarmDecay * (this.#inAnyPen({ x, y }) ? settleFactor : 1));
  }

  /** The place to be: some tiles behind the last animal, away from where it should go. */
  #behind(flock: readonly Memory[]): Vector {
    const out = flock.filter((animal) => !animal.home.holds(animal));
    const way = ({ x, y }: Vector, { steps }: Home): number => steps[this.#index(x, y)] ?? 0;
    const last = out.reduce<Memory | undefined>((a, b) => (a === undefined || way(b, b.home) > way(a, a.home) ? b : a), undefined);
    if (last === undefined) return this.#ground.pens[0]?.back ?? { x: 0, y: 0 };
    let best: Vector = last;
    for (let y = last.y - 5; y <= last.y + 5; y++)
      for (let x = last.x - 5; x <= last.x + 5; x++) {
        const d = distance(last, { x, y });
        if (d < 3 || d > 5 || !this.#isOpen(x, y) || !this.#sees(x, y, last.x, last.y)) continue;
        if (way({ x, y }, last.home) > way(best, last.home)) best = { x, y };
      }
    return best;
  }

  /** A tile near some animal that is still out, or near the dog. */
  #scout(flock: readonly Memory[], dog: Vector): Vector {
    const out = flock.filter((animal) => !animal.home.holds(animal));
    const animal = out[this.#roll(Math.max(1, out.length))];
    const from = animal === undefined || this.#roll(5) === 0 ? dog : animal;
    return this.#near(from, 6);
  }

  /** Tiles side by side from which all dogs push the same animal on its way. */
  #pushers(flock: readonly Memory[], dogs: readonly Vector[]): readonly Vector[] {
    const out = flock.filter((animal) => (animal.home.steps[this.#index(animal.x, animal.y)] ?? 0) > 1);
    const animal = out[this.#roll(Math.max(1, out.length))];
    if (animal === undefined) return dogs;
    let ahead: Vector = animal;
    for (let i = 0; i < 3; i++) ahead = this.#step(ahead, animal.home.back, NOBODY, []);
    const far = distance(ahead, animal) || 1;
    const back = 1.5 + this.#roll(6) / 2;
    const spot = {
      x: Math.round(animal.x - ((ahead.x - animal.x) / far) * back),
      y: Math.round(animal.y - ((ahead.y - animal.y) / far) * back),
    };
    if (!this.#isOpen(spot.x, spot.y) || this.#inAnyPen(spot)) return dogs;
    const spots = dogs.map((_, i) => (i === 0 ? spot : this.#near(spot, i)));
    // Each dog takes the spot that makes all the ways shortest together.
    const total = (order: readonly Vector[]): number => dogs.reduce((sum, dog, i) => sum + distance(dog, order[i] ?? dog), 0);
    return orders(spots).reduce((a, b) => (total(b) < total(a) ? b : a));
  }

  #near(at: Vector, reach = 2): Vector {
    for (let i = 0; i < 8; i++) {
      const x = at.x + this.#roll(2 * reach + 1) - reach;
      const y = at.y + this.#roll(2 * reach + 1) - reach;
      if (this.#isOpen(x, y) && !this.#inAnyPen({ x, y })) return { x, y };
    }
    return at;
  }

  /** One step of a dog on the shortest way to a tile, past animals and the other dogs. */
  #step(dog: Vector, to: Vector, taken: ReadonlySet<number>, mates: readonly Vector[]): Vector {
    if (dog.x === to.x && dog.y === to.y) return dog;
    const field = this.#field(this.#index(to.x, to.y));
    const free = (x: number, y: number): boolean =>
      this.#isOpen(x, y) && !taken.has(this.#index(x, y)) && !mates.some((mate) => x === mate.x && y === mate.y);
    let best = dog;
    let least = (field[this.#index(dog.x, dog.y)] ?? 0) + 0.5;
    for (const step of NEIGHBOURS) {
      const x = dog.x + step.x;
      const y = dog.y + step.y;
      if (!free(x, y)) continue;
      if (step.x !== 0 && step.y !== 0 && !(free(x, dog.y) && free(dog.x, y))) continue;
      // Straight on, where the way is as long.
      const steps = (field[this.#index(x, y)] ?? 0) + 0.01 * distance({ x, y }, to);
      if (steps >= least) continue;
      least = steps;
      best = { x, y };
    }
    return best;
  }

  /** Plays a plan forward by the flock's rules, and says what it costs. */
  #cost(start: readonly Vector[], plan: readonly Vector[], memory: readonly Memory[], behind: Vector): number {
    const { stock, stayThreshold, momentumWeight, trotThreshold, walkRestBeats, trotRestBeats } = this.#rules;
    const { panicAlarm, panicRadius, pondWeight, cragWeight } = this.#rules;
    const panics = stock.traits?.includes('panics') === true;
    const flock = memory.map((animal) => ({ ...animal }));
    const taken = new Set(flock.map(({ x, y }) => this.#index(x, y)));
    const ram = flock.find((animal) => animal.ram);
    let dogs = start;
    let cost = 0;
    for (let beat = 0; beat < this.#habits.horizon; beat++) {
      const before = flock.map(({ x, y }) => ({ x, y }));
      const places = this.#places(flock, dogs, taken);
      if (ram !== undefined) {
        const way = ram.step ?? { x: 0, y: 1 };
        for (const dog of dogs) if (distance(dog, ram) <= this.#rules.crowdTiles && (dog.x - ram.x) * way.x + (dog.y - ram.y) * way.y > 0) cost += COST.crowd;
      }
      for (const [i, animal] of flock.entries()) {
        const pressing = this.#digIn(animal, this.#pressing(animal, dogs), dogs, 1);
        animal.alarm = this.#alarmAfter(animal.alarm, animal.x, animal.y, pressing);
        // The ram never bolts.
        if (animal.ram) animal.alarm = Math.min(animal.alarm, stock.boltThreshold - 1);
        animal.still += 1;
        if (panics && animal.alarm < stock.boltThreshold) {
          animal.spooked = false;
          for (const [j, other] of flock.entries())
            if (j !== i && other.spooked && other.alarm >= stock.boltThreshold && distance(animal, other) <= panicRadius) animal.alarm += panicAlarm;
        } else if (panics) animal.spooked ||= standingNear(animal, pressing, stock.flightDistance).length > 0;
        const bolting = animal.alarm >= stock.boltThreshold;
        if (bolting) {
          cost += this.#habits.bold ?? COST.bolt;
          animal.rest = 0;
        } else if (animal.alarm >= trotThreshold) animal.rest = Math.min(animal.rest, trotRestBeats);
        if (animal.dug > 0) {
          animal.hx = 0;
          animal.hy = 0;
          continue;
        }
        if (animal.rest > 0) {
          animal.rest -= 1;
          continue;
        }
        // R3: the dogs' push.
        let px = 0;
        let py = 0;
        for (const dog of pressing) {
          const dx = animal.x - dog.x;
          const dy = animal.y - dog.y;
          const d = Math.hypot(dx, dy);
          if (d === 0 || d > stock.flightDistance || !this.#sees(dog.x, dog.y, animal.x, animal.y)) continue;
          px += (dx / d) * (stock.flightDistance - d + 1);
          py += (dy / d) * (stock.flightDistance - d + 1);
        }
        const pressed = px !== 0 || py !== 0;
        let tx = px + animal.hx * momentumWeight / (Math.hypot(animal.hx, animal.hy) || 1);
        let ty = py + animal.hy * momentumWeight / (Math.hypot(animal.hx, animal.hy) || 1);
        // One that only caught the panic keeps its place in the file.
        if (!animal.ram && ram !== undefined && !bolting) {
          const far = distance(animal, ram);
          if (far > stock.comfortRadius && far <= this.#rules.leadRange) {
            tx += ((ram.x - animal.x) / far) * this.#rules.leadWeight;
            ty += ((ram.y - animal.y) / far) * this.#rules.leadWeight;
          }
        }
        if (!animal.ram && (!bolting || (panics && !animal.spooked))) {
          const drawn = this.#isAfloat(animal) ? this.#drawn(before, i) : (this.#follow(animal, places[i] ?? null) ?? this.#drawn(before, i));
          const pond = bolting || this.#climbs ? null : this.#havenNear(animal);
          const water = pond === null ? drawn : add(drawn, pull(animal, pond, pondWeight));
          tx += water.x;
          ty += water.y;
        }
        const crag = this.#climbs && animal.alarm >= trotThreshold ? this.#havenNear(animal) : null;
        if (crag !== null) {
          const up = pull(animal, crag, cragWeight);
          tx += up.x;
          ty += up.y;
        }
        if (Math.hypot(tx, ty) < stayThreshold) {
          animal.hx = 0;
          animal.hy = 0;
          continue;
        }
        const free = (x: number, y: number): boolean => this.#isOpen(x, y) && !taken.has(this.#index(x, y));
        let best = pressed ? -1e-9 : 1e-9;
        let step: Vector | null = null;
        for (const to of NEIGHBOURS) {
          const match = (to.x * tx + to.y * ty) / (to.x !== 0 && to.y !== 0 ? Math.SQRT2 : 1);
          if (match <= best && !(step === null && match === best)) continue;
          if (!free(animal.x + to.x, animal.y + to.y)) continue;
          if (to.x !== 0 && to.y !== 0 && !(free(animal.x + to.x, animal.y) && free(animal.x, animal.y + to.y))) continue;
          best = match;
          step = to;
        }
        animal.hx = step?.x ?? 0;
        animal.hy = step?.y ?? 0;
        if (step === null) continue;
        animal.step = step;
        animal.still = 0;
        taken.delete(this.#index(animal.x, animal.y));
        (animal as { x: number }).x += step.x;
        (animal as { y: number }).y += step.y;
        taken.add(this.#index(animal.x, animal.y));
        animal.rest = bolting ? 0 : animal.alarm >= trotThreshold ? trotRestBeats : walkRestBeats;
      }
      dogs = this.#walk(dogs, plan, taken);
    }

    let last = 0;
    let gaps = 0;
    let mx = 0;
    let my = 0;
    const driven = (animal: Memory): boolean => this.#party.size === 0 || this.#party.has(animal.id) || animal.home.holds(animal);
    const party = flock.filter(driven);
    for (const { x, y } of party) {
      mx += x / party.length;
      my += y / party.length;
    }
    for (const [i, animal] of flock.entries()) {
      const { x, y, alarm, home } = animal;
      const way = home.steps[this.#index(x, y)] ?? 0;
      const ahead = home.gaps[this.#index(x, y)] ?? 0;
      if (this.#clear[this.#index(x, y)] === 1) cost += COST.corks;
      if (this.#ground.isLost?.(x, y) === true) cost += COST.lost;
      // One for the other pen is kept away from this one (R26).
      for (const other of this.#homes) {
        if (other === home) continue;
        const near = other.steps[this.#index(x, y)] ?? 0;
        if (other.holds(animal)) cost += COST.wrong;
        else if (near < COST.keep) cost += COST.keep - near;
      }
      if (!driven(animal)) continue;
      const inside = home.holds(animal);
      const was = memory[i];
      if (!inside && was !== undefined && home.holds(was)) cost += COST.escaped;
      if (!inside) {
        last = Math.max(last, way);
        gaps = Math.max(gaps, ahead);
        cost += this.#habits.gap * ahead;
      }
      cost += (inside ? way * COST.room : way) + Math.max(0, alarm - UNEASY) * COST.alarm;
      if (!inside) cost += Math.max(0, Math.hypot(x - mx, y - my) - APART) * COST.apart;
    }
    // With two pens: the way to the nearer one.
    const gapsFrom = ({ x, y }: Vector): number => Math.min(...this.#homes.map((home) => home.gaps[this.#index(x, y)] ?? 0));
    for (const [i, dog] of dogs.entries()) {
      const from = start[i] as Vector;
      // One that is ahead already, as at the start, is on its way back.
      if (gapsFrom(from) < gaps) continue;
      cost += COST.early * Math.max(0, gaps - gapsFrom(dog));
    }
    const field = this.#field(this.#index(behind.x, behind.y));
    const off = dogs.map((dog) => field[this.#index(dog.x, dog.y)] ?? 0);
    const nearest = Math.min(...off);
    const hurry = this.#isStuck ? HURRY : 1;
    return cost + last * COST.last + nearest * this.#habits.dog * hurry + (off.reduce((sum, far) => sum + far, 0) - nearest) * COST.mate * hurry;
  }

  /** R23: the places in file, for a species that walks so. */
  #places(flock: readonly Memory[], dogs: readonly Vector[], taken: ReadonlySet<number>): readonly (Place | null)[] {
    const { stock } = this.#rules;
    if (stock.traits?.includes('files') !== true) return [];
    const order = fileOrder(
      flock.map((animal) => ({
        ...animal,
        step: animal.still <= FRESH ? animal.step : null,
        stuck: animal.bound !== null && animal.still > FRESH,
        room: NEIGHBOURS.some(({ x, y }) => this.#isOpen(animal.x + x, animal.y + y) && !taken.has(this.#index(animal.x + x, animal.y + y))),
        push: pressure(animal, dogs.filter((dog) => distance(dog, animal) <= stock.flightDistance && this.#sees(dog.x, dog.y, animal.x, animal.y)), stock.flightDistance),
      })),
      stock.cohesionRange,
    );
    for (const [i, animal] of flock.entries()) {
      const place = order[i];
      const was = animal.bound;
      animal.bound = place != null && 'way' in place ? place.way : null;
      if (was === null && animal.bound !== null) animal.still = 0;
    }
    return order;
  }

  /** R23: the pull on an animal that walks in file; null for one that doesn't. */
  #follow(animal: Memory, place: Place | null): Vector | null {
    if (place === null) return null;
    const { cohesionWeight } = this.#rules.stock;
    if ('way' in place) return pull({ x: 0, y: 0 }, place.way, cohesionWeight);
    return pull(animal, inTrack(animal, place.ahead), cohesionWeight);
  }

  /** R5: the pull toward the flockmates. */
  #drawn(flock: readonly Vector[], self: number): Vector {
    const { stock } = this.#rules;
    const from = flock[self] as Vector;
    let count = 0;
    let x = 0;
    let y = 0;
    for (const [i, mate] of flock.entries()) {
      if (i === self || distance(from, mate) > stock.cohesionRange) continue;
      count += 1;
      x += mate.x;
      y += mate.y;
    }
    if (count === 0) return { x: 0, y: 0 };
    const middle = { x: x / count, y: y / count };
    const d = distance(from, middle);
    if (d <= stock.comfortRadius) return { x: 0, y: 0 };
    const toward = (to: Vector): Vector => {
      const far = distance(from, to) || 1;
      return { x: ((to.x - from.x) / far) * stock.cohesionWeight, y: ((to.y - from.y) / far) * stock.cohesionWeight };
    };
    const tile = { x: Math.round(middle.x), y: Math.round(middle.y) };
    if (this.#sees(from.x, from.y, tile.x, tile.y)) return toward(middle);
    // Out of sight: round the wall, to the flockmate nearest to the middle.
    const goal = flock.reduce<Vector | undefined>(
      (a, b, i) =>
        i === self || distance(from, b) > stock.cohesionRange || (a !== undefined && distance(a, middle) <= distance(b, middle)) ? a : b,
      undefined,
    );
    return goal === undefined ? { x: 0, y: 0 } : toward(this.#step(from, goal, NOBODY, []));
  }
}
