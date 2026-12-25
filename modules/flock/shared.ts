import { type EntityId, ref, z } from '@flagstone-engine/schema';
import { defineComponent, defineEvent, defineIntent, defineModule, type FloorPoint, type MapInstance } from '@flagstone-engine/sim';

/** The module's config, given next to it in flagstone.config.ts: [flock, { ... }]. */
export const FlockConfigSchema = z.strictObject({
  seed: z.number().int().min(0).default(1).describe('Seed of the draw: where animals start (R31). The show day is added to it.'),
  stockBudget: z.number().int().min(1).default(600).describe('Most animals in the whole world (R37).'),
  stepMs: z.number().int().min(50).default(200).describe('Time an animal takes to walk one tile (R1).'),
  walkRestBeats: z.number().int().min(0).default(2).describe('Beats of rest after a walking step (R8).'),
  trotRestBeats: z.number().int().min(0).default(1).describe('Beats of rest after a trotting step (R8).'),
  trotThreshold: z.number().min(0).max(100).default(30).describe('An animal trots from this alarm on (R8).'),
  settleFactor: z.number().min(1).default(2).describe('How many times faster alarm falls in a pen (R16) or held (R12).'),
  momentumWeight: z.number().min(0).default(1).describe('Pull in the direction of the last step (R6).'),
  stayThreshold: z.number().min(0).default(1.5).describe('An animal whose total is under this stays (R6).'),
  boltWobble: z.number().int().min(1).default(4).describe('A bolting animal goes astray on one beat in this many (R9).'),
  barkRadius: z.number().min(0).default(6).describe('A bark reaches this far (tiles, R10).'),
  barkPush: z.number().min(0).default(10).describe('Weight of the push of a bark (R10).'),
  barkBeats: z.number().int().min(0).default(5).describe('Beats that the push of a bark lasts (R10).'),
  barkCooldownMs: z.number().int().min(0).default(8000).describe('Time between two barks of one dog (R11).'),
  holdRadius: z.number().min(0).default(5).describe('A crouched dog holds animals this near (tiles, R12).'),
  standUpMs: z.number().int().min(0).default(400).describe('A dog that stands up counts as crouched this long (R13).'),
  whistleRange: z.number().min(0).default(12).describe('A dog can mark a tile this far off (tiles, R14).'),
  whistleCooldownMs: z.number().int().min(0).default(2000).describe('Time between two marks of one dog (R14).'),
  whistleMs: z.number().int().min(0).default(4000).describe('How long a mark is seen (R14).'),
  bleatGapMs: z.number().int().min(0).default(340).describe('Between two alarmed bleats of one flock, at least.'),
  dust: ref('particles').optional().describe('Kicked up by an animal that trots or bolts.'),
  strayDistance: z.number().min(0).default(10).describe('Farther than this from the flock is astray (tiles, R18).'),
  strayMs: z.number().int().min(0).default(5000).describe('Astray this long counts as a stray (R18).'),
  strayReturn: z.number().min(0).default(4).describe('A stray this near the flock is back (tiles, R18).'),
  bogMs: z.number().int().min(0).default(8000).describe('How long a bog holds an animal (R20).'),
  brackenMs: z.number().int().min(0).default(3000).describe('Calm this long in bracken, an animal goes to ground (R21).'),
  boggedAlarm: z.number().min(0).max(100).default(20).describe('Alarm of an animal that a bog lets go (R20).'),
  flushRadius: z.number().min(0).default(2).describe('A dog this near flushes an animal gone to ground (tiles, R21).'),
  digInAfterMs: z.number().int().min(0).default(3000).describe('A goat pressed by one dog this long digs in (R24).'),
  digInMs: z.number().int().min(0).default(4000).describe('How long a goat digs in (R24).'),
  cragRange: z.number().min(0).default(5).describe('Crag this near draws an uneasy goat (tiles, R24).'),
  cragWeight: z.number().min(0).default(2).describe('Pull of that crag (R24).'),
  chargeAfterMs: z.number().int().min(0).default(2000).describe('Crowded this long, the ram charges (R25).'),
  chargeTiles: z.number().int().min(0).default(4).describe('How far the ram charges (R25).'),
  bowledOverMs: z.number().int().min(0).default(3000).describe('How long a dog lies bowled over (R25).'),
  crowdTiles: z.number().min(0).default(2).describe('A standing dog this near in front of the ram crowds him (tiles, R25).'),
  provokeTiles: z.number().min(0).default(3).describe('A bark this near provokes the ram at once (tiles, R25).'),
  snortMs: z.number().int().min(0).default(1000).describe('How long before he charges a dog that crowds him the ram snorts (R25).'),
  leadRange: z.number().min(0).default(8).describe('The ram draws sheep this near (tiles, R25).'),
  leadWeight: z.number().min(0).default(3).describe('Pull of the ram on them (R25).'),
  panicRadius: z.number().min(0).default(2).describe('A bolting goose frightens the geese this near (tiles, R23).'),
  panicAlarm: z.number().min(0).default(5).describe('Alarm it adds to each of them on a beat (R23).'),
  pondRange: z.number().min(0).default(4).describe('Water this near draws a goose (tiles, R23).'),
  pondWeight: z.number().min(0).default(2).describe('Pull of that water (R23).'),
  splashGapMs: z.number().int().min(0).default(250).describe('Between two splashes that are heard on one course, at least.'),
  pathEveryBeats: z.number().int().min(1).default(5).describe('Beats between path searches of one animal (R5).'),
  pathBudget: z.number().int().min(1).default(400).describe('Most tiles one path search looks at (R5).'),
});
export type FlockConfig = z.output<typeof FlockConfigSchema>;

/**
 * What a species does that sheep don't: `files` walks behind the one ahead, `panics` frightens its own
 * kind when it bolts, `swims` makes for a pond and feels safe on it (all R23). `digs` stands its ground
 * against a lone dog, and `climbs` makes for a crag when it is uneasy (both R24). `pairs` gives way to no fewer
 * than two dogs, `leads` draws the others of its herd, and `charges` goes for a dog that crowds it or barks at it (all R25). `marked` belongs in pen A where there are two (R26).
 */
export const TraitSchema = z.enum(['files', 'panics', 'swims', 'digs', 'climbs', 'marked', 'pairs', 'leads', 'charges']);
export type Trait = z.output<typeof TraitSchema>;

/** `content/stock/<name>.json`: one species. The numbers are explained in docs/design.md, "The flock". */
export const StockSchema = z.strictObject({
  name: z.string().min(1).describe('What the species is called.'),
  nameplate: z.boolean().optional().describe('Shows the name over the animal. For one of a kind: over a flock the names hide the animals behind them.'),
  sprite: ref('sprites').describe('Sprite sheet, with `idle` and `walk`.'),
  flightDistance: z.number().min(1).describe('A dog this near presses the animal (tiles, R3).'),
  cohesionWeight: z.number().min(0).describe('Pull toward flockmates (R5).'),
  cohesionRange: z.number().min(1).describe('How far it looks for flockmates (tiles, R5).'),
  comfortRadius: z.number().min(0).describe('No pull when the flock is this near (tiles, R5).'),
  alarmGainNear: z.number().min(0).describe('Alarm per near dog per beat (R7).'),
  alarmGainFar: z.number().min(0).describe('Alarm per farther dog per beat (R7).'),
  alarmDecay: z.number().min(0).describe('Alarm lost per beat with no dog near (R7).'),
  boltThreshold: z.number().min(1).max(101).describe('Bolts at this alarm (R8, R9). Alarm stops at 100, so 101 is never.'),
  barkAlarm: z.number().min(0).describe('Alarm a bark adds (R10).'),
  herd: ref('stock').optional().describe('Species that it flocks with as one of its own. Its own when left out.'),
  traits: z.array(TraitSchema).default([]).describe('What it does besides. Sheep have none.'),
});
export type Stock = z.output<typeof StockSchema>;

/** Where a course's animals appear. */
export const ReleasePointSchema = z.strictObject({
  stock: ref('stock').describe('Species released here.'),
  count: z.number().int().min(1).max(20).describe('How many animals.'),
  radius: z.number().int().min(0).describe('They stand within this many tiles of the point.'),
});

/** A fenced place on a shared map where animals live and dogs may practise (R41). */
export const PaddockSchema = z.strictObject({
  width: z.number().int().min(1).describe('Tiles inside the fence. The entity is the top left one.'),
  height: z.number().int().min(1),
  stock: ref('stock').describe('Species that lives here. It never leaves the area.'),
  count: z.number().int().min(1).max(20).describe('How many animals.'),
});

/** R8: how an animal goes. It walks, trots when alarmed and bolts when badly alarmed. */
export const GaitSchema = z.enum(['walk', 'trot', 'bolt']);
export type Gait = z.output<typeof GaitSchema>;

/** What keeps an animal where it is: a crouched dog (R12), a bog (R20), its own hiding place in bracken (R21) or its own will (R24). `snorting` is the ram's warning, and `charging` his run (R25). */
export const StatusSchema = z.enum(['held', 'bogged', 'gone_to_ground', 'dug_in', 'snorting', 'charging']);
export type Status = z.output<typeof StatusSchema>;

/**
 * Marks an animal of the flock. Never saved: animals are drawn afresh for
 * every copy of a course. Its alarm stays on the server: players see the gait.
 */
export const Animal = defineComponent({
  id: 'flock:animal',
  version: 1,
  schema: z.strictObject({ stock: z.string(), gait: GaitSchema, status: StatusSchema.nullable() }),
  persist: false,
  sync: 'observers',
});

/** How near a dog presses the animals of the map it is on (R3), or 0 where there are none. Its own player sees a ring. */
export const Reach = defineComponent({
  id: 'flock:reach',
  version: 1,
  schema: z.strictObject({ tiles: z.number().min(0) }),
  persist: false,
  sync: 'owner',
});

/** What a dog can do now. Only its own player is told. */
export const Tools = defineComponent({
  id: 'flock:tools',
  version: 1,
  schema: z.strictObject({
    barkedMs: z.number().describe('Server time of the last bark.'),
    barkReadyMs: z.number().describe('Server time from which the dog can bark again (R11).'),
  }),
  persist: false,
  sync: 'owner',
});

/** Whether a dog is crouched (R12). Its own player is told; others see the sprite. */
export const Crouch = defineComponent({
  id: 'flock:crouch',
  version: 1,
  schema: z.strictObject({
    down: z.boolean(),
    upTick: z.number().int().describe('Once it is up: the tick from which it counts as standing (R13).'),
  }),
  persist: false,
  sync: 'owner',
});

/** Whether a dog lies bowled over (R25). It can't walk, bark or crouch, and no animal minds it. */
export const Bowled = defineComponent({
  id: 'flock:bowled',
  version: 1,
  schema: z.strictObject({ down: z.boolean(), upTick: z.number().int().describe('The tick at which it gets up.') }),
  persist: false,
  sync: 'observers',
});

/**
 * Crouches, or stands up again; without `down` it does the other of the two.
 * A move order stands a crouched dog up as well, and is refused with
 * `crouched` (R12, R13). Refused with `no_flock`
 * where no animals are kept, with `not_here` beside a paddock (R41), and with `bowled_over` while the dog is (R25).
 */
export const CrouchIntent = defineIntent({
  name: 'flock:crouch',
  schema: z.strictObject({ down: z.boolean().optional() }),
});

/**
 * Barks (R10). Refused with `cooldown` soon after the last bark (R11), and
 * with `no_flock`, `not_here` or `bowled_over` as for `flock:crouch`.
 */
export const BarkIntent = defineIntent({ name: 'flock:bark', schema: z.strictObject({}) });

/**
 * Whistles and marks a tile for the team (R14). Refused with `too_far`,
 * `cooldown`, and with `no_flock` or `not_here` as for `flock:crouch`.
 */
export const WhistleIntent = defineIntent({ name: 'flock:whistle', schema: z.strictObject({ x: z.number().int(), y: z.number().int() }) });

/** A dog has marked a tile. Only it and its team on the same copy are told. */
export const Whistled = defineEvent({
  name: 'flock:whistled',
  schema: z.strictObject({
    entity: z.number().int().describe('The dog.'),
    tile: z.strictObject({ x: z.number().int(), y: z.number().int(), floor: z.number().int() }),
    ms: z.number().int().min(0).describe('How long the mark is seen.'),
  }),
  broadcast: false,
});

/** A dog barked. Everyone on its copy of the map is told. */
export const Barked = defineEvent({
  name: 'flock:barked',
  schema: z.strictObject({
    entity: z.number().int().describe('The dog.'),
    x: z.number().int(),
    y: z.number().int(),
    floor: z.number().int(),
    reached: z.number().int().min(0).describe('Animals that heard it.'),
  }),
  broadcast: true,
});

/** An animal that stood has begun to walk, because a dog or a bark drives it. */
export const Stirred = defineEvent({
  name: 'flock:stirred',
  schema: z.strictObject({ entity: z.number().int() }),
  broadcast: false,
});

/** An animal starts to bolt and cries out. A flock does so only a few times a second, however many bolt. */
export const Bleated = defineEvent({
  name: 'flock:bleated',
  schema: z.strictObject({ entity: z.number().int(), stock: z.string() }),
  broadcast: true,
});

/** An animal starts to bolt. Unlike `flock:bleated`, this comes for every one of them. */
export const Bolted = defineEvent({
  name: 'flock:bolted',
  schema: z.strictObject({ entity: z.number().int(), stock: z.string() }),
  broadcast: true,
});

/** A dog or an animal has stepped into a ford or a pond (R22). */
export const Splashed = defineEvent({
  name: 'flock:splashed',
  schema: z.strictObject({
    entity: z.number().int(),
    water: z.enum(['ford', 'pond']),
    heard: z.boolean().describe('False when another splash was heard a moment ago.'),
  }),
  broadcast: true,
});

/** An animal has got stuck in a bog (R20) or gone to ground (R21). */
export const Stuck = defineEvent({
  name: 'flock:stuck',
  schema: z.strictObject({ entity: z.number().int(), status: StatusSchema.extract(['bogged', 'gone_to_ground']) }),
  broadcast: false,
});

/** An animal has dug in against a lone dog (R24). */
export const DugIn = defineEvent({ name: 'flock:dugIn', schema: z.strictObject({ entity: z.number().int(), stock: z.string() }), broadcast: true });

/** The ram snorts at a dog that crowds him, a second before he charges it (R25). */
export const Snorted = defineEvent({ name: 'flock:snorted', schema: z.strictObject({ entity: z.number().int() }), broadcast: true });

/** The ram charges a dog (R25). */
export const Charged = defineEvent({
  name: 'flock:charged',
  schema: z.strictObject({ entity: z.number().int().describe('The ram.'), dog: z.number().int() }),
  broadcast: true,
});

/** The ram has bowled a dog over (R25). */
export const BowledOver = defineEvent({
  name: 'flock:bowledOver',
  schema: z.strictObject({ entity: z.number().int().describe('The dog.'), by: z.number().int() }),
  broadcast: true,
});

/** The animals of a course copy have appeared: at once, or when there was room for them (R37). */
export const Stocked = defineEvent({ name: 'flock:stocked', schema: z.strictObject({}), broadcast: false });

/** The last dog has left a course copy, and its animals are gone (R37). */
export const Emptied = defineEvent({ name: 'flock:emptied', schema: z.strictObject({}), broadcast: false });

export const flockModule = defineModule({
  id: 'flock',
  version: '0.1.0',
  optionalDependsOn: ['particles', 'parties'],
  configSchema: FlockConfigSchema,
  components: { Animal, Bowled, Crouch, Reach, Tools },
  contentTypes: { stock: StockSchema },
  entityTypes: { 'herdwise:paddock': PaddockSchema, 'herdwise:release_point': ReleasePointSchema },
  intents: { BarkIntent, CrouchIntent, WhistleIntent },
  events: { Barked, Bleated, Bolted, BowledOver, Charged, DugIn, Emptied, Snorted, Splashed, Stirred, Stocked, Stuck, Whistled },
});

/** What other modules and scripts get from ctx.use('flock'). */
export interface FlockApi {
  readonly config: FlockConfig;
  /** The species of an animal, with its numbers. */
  stockOf(instance: MapInstance, id: EntityId): Stock | undefined;
  /** The animals on a course copy, in entity ID order. */
  animals(instance: MapInstance): readonly EntityId[];
  /** Whether a course copy has its animals. If not, it waits for room (R37), or has no dog. */
  isStocked(instance: MapInstance): boolean;
  /** An animal's alarm, 0 to 100 (R7). 0 for anything that is no animal of this copy. */
  alarm(instance: MapInstance, animal: EntityId): number;
  /** Sets an animal's alarm. Its gait follows on the next beat. */
  setAlarm(instance: MapInstance, animal: EntityId, alarm: number): void;
  /** Names ground where alarm falls faster (R16: the pen). It is asked for each animal with no dog near, on every beat. */
  settleOn(isSettling: (instance: MapInstance, at: FloorPoint) => boolean): void;
  /** Names the show day, a number that joins the seed of every flock drawn from now on (R31). */
  drawBy(day: () => number): void;
  /** Puts one animal on a tile; null if the tile is not free. */
  spawn(instance: MapInstance, stock: string, at: FloorPoint): EntityId | null;
  /** Takes one animal off a course copy. */
  remove(instance: MapInstance, animal: EntityId): void;
  /** Takes every animal off a course copy. */
  clear(instance: MapInstance): void;
  /** Takes every animal off a course copy and draws the flock again, on the same tiles as the first time that show day (R31). */
  reset(instance: MapInstance): void;
  /**
   * Holds a flock still, or lets it go. It thinks from its first beat with
   * its random numbers as drawn, however long it was held.
   */
  hold(instance: MapInstance, held: boolean): void;
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    flock: FlockApi;
  }
}
