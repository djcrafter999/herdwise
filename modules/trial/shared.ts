import { ref, z } from '@flagstone-engine/schema';
import { defineComponent, defineEvent, defineIntent, defineModule, type MapInstance } from '@flagstone-engine/sim';

/** The module's config, given next to it in flagstone.config.ts: [trial, { ... }]. */
export const TrialConfigSchema = z.strictObject({
  gatePoints: z.number().int().min(0).default(5).describe('Points for an animal through a gate (R15).'),
  penPoints: z.number().int().min(0).default(40).describe('Points for an animal in the pen at the end (R27).'),
  secondPoints: z.number().int().min(0).default(2).describe('Points for a second left on the clock (R27).'),
  wrongPenCost: z.number().int().min(0).default(20).describe('Points taken for an animal in the wrong pen (R26).'),
  bowledCost: z.number().int().min(0).default(10).describe('Calm lost when the ram bowls a dog over (R25).'),
  strayCost: z.number().int().min(0).default(15).describe('Points taken for a stray (R27).'),
  bellMs: z.number().int().min(50).default(3000).describe('From the bell to the start of the clock (R30).'),
  groupGap: z.number().min(1).default(3).describe('Animals this near each other are one group (tiles, R18).'),
  sounds: z
    .strictObject({ bell: ref('sounds'), horn: ref('sounds') })
    .optional()
    .describe('Heard by every dog on the copy: the bell, also at one minute left, and the horn when the time is up.'),
  postSprite: ref('sprites').describe('Sprite of the posts, with the animations `start` and `pen`.'),
});
export type TrialConfig = z.output<typeof TrialConfigSchema>;

/** `content/courses/<name>.json`: a course has the same ID as its map. Marks are explained in docs/content.md. */
export const CourseSchema = z.strictObject({
  name: z.string().min(1).describe('Name on the run card and the boards.'),
  clockS: z.number().int().min(1).describe('Length of a run in seconds (R17).'),
  parS: z.number().int().min(1).describe('Par time in seconds.'),
  blueMark: z.number().int().min(0).describe('Lowest score for a blue rosette (R28).'),
  redMark: z.number().int().min(0).describe('Lowest score for a red rosette (R28).'),
  scarsdaleStart: z.number().int().min(0).describe("Scarsdale's score in the first season (R35)."),
  forTeams: z.boolean().optional().describe('False on a course for one dog. On any other, the run card tells a dog that is alone to bring a team. It changes no rule.'),
});
export type Course = z.output<typeof CourseSchema>;

const tile = z.strictObject({ x: z.number().int().min(0), y: z.number().int().min(0) });

/** The fenced area dogs start in: `width` x `height` tiles from its own tile, which is the top left one. */
export const HandlersRingSchema = z.strictObject({
  width: z.number().int().min(1),
  height: z.number().int().min(1),
  mouth: z.array(tile).min(1).describe('The opening in the fence. Shut until the clock starts.'),
  fence: z.number().int().min(1).describe('Tile that shuts the mouth.'),
});

/** A numbered gap: `width` x `height` tiles from its own tile, which is the top left one (R15). */
export const GateSchema = z.strictObject({
  number: z.number().int().min(1).describe('Gates count up along the course.'),
  width: z.number().int().min(1).default(1),
  height: z.number().int().min(1).default(1),
  direction: z.enum(['north', 'east', 'south', 'west']).describe('The way animals must go through.'),
});

/** Which animals a pen is for on a course with two: A for the marked ones, B for the others (R26). */
export const SideSchema = z.enum(['A', 'B']);
export type Side = z.output<typeof SideSchema>;

/** The pen's tiles: `width` x `height` from its own tile, which is the top left one (R16). */
export const PenSchema = z.strictObject({
  width: z.number().int().min(1),
  height: z.number().int().min(1),
  mouth: z.array(tile).min(1).describe('The opening, outside the pen itself. Shut when a dog closes the pen.'),
  fence: z.number().int().min(1).describe('Tile that shuts the mouth.'),
  side: SideSchema.optional().describe('On a shedding course with two pens: A for marked animals, B for the others (R26).'),
});

/** Where a dog closes a pen (R16). */
export const PenPostSchema = z.strictObject({ side: SideSchema.optional().describe('The pen it closes, on a course with two.') });

/** Open ground at the edge of the course: `width` x `height` tiles from its own tile, which is the top left one (R19). */
export const EscapeEdgeSchema = z.strictObject({
  width: z.number().int().min(1).default(1),
  height: z.number().int().min(1).default(1),
});

/** What a post on the course is for. */
export const Post = defineComponent({
  id: 'trial:post',
  version: 1,
  schema: z.strictObject({ kind: z.enum(['start', 'pen']), side: SideSchema.nullable().describe('The pen a pen post is for, on a course with two.') }),
  persist: false,
  sync: 'observers',
});

/**
 * Uses the post beside the dog. At the start post the leader starts a run:
 * refused with `running`, `not_leader`, `not_ready` (R37) or `not_in_ring`. After a run it puts
 * the course back instead, ready to start again (R31). At the pen
 * post any dog closes the pen: refused with `not_running`, `pen_empty` or, on a course with two pens, `pen_shut`.
 * Away from both it is refused with `no_post`.
 */
export const UseIntent = defineIntent({ name: 'trial:use', schema: z.strictObject({}) });

const placeSchema = z.strictObject({ x: z.number(), y: z.number(), floor: z.number().int() });

/** The bell: the run is about to start. */
export const Bell = defineEvent({
  name: 'trial:bell',
  schema: z.strictObject({ course: z.string() }),
  broadcast: false,
});

/** The clock has started and the ring is open. */
export const Started = defineEvent({
  name: 'trial:started',
  schema: z.strictObject({ course: z.string(), endTick: z.number().int() }),
  broadcast: false,
});

/** An animal went through a gate the right way and scored. */
export const GatePassed = defineEvent({
  name: 'trial:gatePassed',
  schema: z.strictObject({ entity: z.number().int(), gate: z.number().int(), points: z.number().int() }),
  broadcast: false,
});

/** The last of a group is through a gate: no other animal near it still has to pass it. */
export const GateCleared = defineEvent({
  name: 'trial:gateCleared',
  schema: z.strictObject({ entity: z.number().int(), gate: z.number().int() }),
  broadcast: false,
});

/** An animal has passed a later gate, and so can no longer score at this one (R15). */
export const GateMissed = defineEvent({
  name: 'trial:gateMissed',
  schema: z.strictObject({ entity: z.number().int(), gate: z.number().int() }),
  broadcast: false,
});

/** The clock has one minute left. */
export const MinuteLeft = defineEvent({
  name: 'trial:minuteLeft',
  schema: z.strictObject({ course: z.string() }),
  broadcast: false,
});

/** A dog has shut a pen (R16). `trial:ended` follows, unless another pen is still open (R26). */
export const PenClosed = defineEvent({
  name: 'trial:penClosed',
  schema: z.strictObject({ post: placeSchema.describe('The pen post.'), pen: placeSchema.describe('The middle of the pen.'), side: SideSchema.nullable() }),
  broadcast: false,
});

/** An animal has been away from the flock too long, or was lost (R18, R19). */
export const Strayed = defineEvent({
  name: 'trial:strayed',
  schema: z.strictObject({ entity: z.number().int(), strays: z.number().int().describe('Strays in this run so far.') }),
  broadcast: false,
});

/** An animal left the course over an escape edge (R19). */
export const Lost = defineEvent({
  name: 'trial:lost',
  schema: z.strictObject({ entity: z.number().int(), lost: z.number().int().describe('Animals lost in this run so far.') }),
  broadcast: false,
});

const RosetteSchema = z.enum(['white', 'blue', 'red']);
export type Rosette = z.output<typeof RosetteSchema>;

const ClassSchema = z.enum(['lone', 'brace', 'pack']);
/** R29: a team class, set by the most dogs that were on the course at once. */
export type TeamClass = z.output<typeof ClassSchema>;
export const TEAM_CLASSES = ClassSchema.options;
export { ClassSchema, RosetteSchema };

/**
 * The run is over. `secondsLeft` is 0 when the clock ran out (R17). The
 * points of `gatePoints`, `penPoints`, `timePoints`, `calm`,
 * `strayPoints` and `wrongPoints` add up to `score`, which stops at 0 (R27).
 */
export const Ended = defineEvent({
  name: 'trial:ended',
  schema: z.strictObject({
    course: z.string(),
    reason: z.enum(['time', 'pen']),
    secondsLeft: z.number().int().min(0),
    penned: z.number().int().min(0).describe('Animals in the pen, or in the right one of two (R26).'),
    wrong: z.number().int().min(0).describe('Animals in the wrong pen (R26).'),
    total: z.number().int().min(0),
    strays: z.number().int().min(0),
    lost: z.number().int().min(0),
    gatePoints: z.number().int().min(0),
    penPoints: z.number().int().min(0),
    timePoints: z.number().int().min(0).describe('0 while an animal that is not lost is outside the pen.'),
    calm: z.number().int().min(0).max(100),
    strayPoints: z.number().int().max(0),
    wrongPoints: z.number().int().max(0),
    score: z.number().int().min(0),
    rosette: RosetteSchema.nullable().describe('The colour this run earned (R28).'),
    dogs: z.number().int().min(1).describe('The most dogs on the course at once, between the bell and the end.'),
    class: ClassSchema.describe('The team class that makes (R29).'),
    barks: z.number().int().min(0).describe('Barks by any dog while the clock ran.'),
    dipped: z.number().int().min(0).describe('Steps of an animal into a pond (R23).'),
    bowled: z.number().int().min(0).describe('How often the ram bowled a dog over (R25).'),
  }),
  broadcast: false,
});
export type Result = z.output<typeof Ended.schema>;

/** The course has been put back as it began, for another run (R31). */
export const Reset = defineEvent({
  name: 'trial:reset',
  schema: z.strictObject({ course: z.string() }),
  broadcast: false,
});

const PlaceSchema = z.strictObject({ x: z.number().int(), y: z.number().int() });

/** The run as the run card shows it. */
const CardSchema = z.strictObject({
  course: z.string().describe('Name of the course.'),
  phase: z.enum(['queued', 'waiting', 'bell', 'running', 'over']).describe('`queued`: the animals wait for room in the world (R37).'),
  untilMs: z.number().nullable().describe('Server time at which the phase ends. Null while nothing is timed.'),
  penned: z.number().int().min(0),
  total: z.number().int().min(0),
  nextGate: z.number().int().min(1).nullable().describe('Null when the pen is next.'),
  goal: PlaceSchema.nullable().describe('The next gate, or the mouth of the pen. Null with two pens next.'),
  flock: PlaceSchema.nullable().describe('Roughly where the animals outside the pens are, so that the card is not sent at every step.'),
  strays: z.number().int().min(0),
  calm: z.number().int().min(0).max(100),
  pens: z
    .array(z.strictObject({ side: SideSchema, penned: z.number().int(), total: z.number().int(), wrong: z.number().int(), shut: z.boolean() }))
    .describe('On a course with two pens: the right animals in each, all that belong there, and the wrong ones.'),
  result: Ended.schema.nullable().describe('Null until the run is over.'),
  marks: z.strictObject({ blue: z.number().int(), red: z.number().int() }).describe("The course's rosette marks (R28)."),
  wantsTeam: z.boolean().describe('Whether one dog is on a course that is made for a team.'),
});
export type CardValue = z.output<typeof CardSchema>;

/** What a dog's run card shows. Null off a course. */
export const Card = defineComponent({
  id: 'trial:card',
  version: 1,
  schema: z.strictObject({ run: CardSchema.nullable() }),
  persist: false,
  sync: 'owner',
});

export const trialModule = defineModule({
  id: 'trial',
  version: '0.1.0',
  dependsOn: ['flock'],
  optionalDependsOn: ['audio', 'parties'],
  configSchema: TrialConfigSchema,
  components: { Post, Card },
  contentTypes: { courses: CourseSchema },
  entityTypes: {
    'herdwise:handlers_ring': HandlersRingSchema,
    'herdwise:start_post': z.strictObject({}),
    'herdwise:gate': GateSchema,
    'herdwise:pen': PenSchema,
    'herdwise:pen_post': PenPostSchema,
    'herdwise:escape_edge': EscapeEdgeSchema,
  },
  intents: { UseIntent },
  events: { Bell, Started, GatePassed, GateCleared, GateMissed, MinuteLeft, PenClosed, Strayed, Lost, Ended, Reset },
});

/** `waiting` for the leader, `bell` rung, `running` against the clock, or `over`. */
export type Phase = CardValue['phase'];

export interface RunView {
  readonly course: Course;
  readonly phase: Phase;
  /** The tick at which the present phase ends: the clock starts, or runs out. Null while nothing is timed. */
  readonly until: number | null;
  readonly gatePoints: number;
  /** From 100 down to 0: animals that bolt cost it (R9). */
  readonly calm: number;
  /** Strays counted, lost animals among them (R18, R19). */
  readonly strays: number;
  /** Animals that left the course (R19). */
  readonly lost: number;
  /** Animals on the course when the clock started. */
  readonly total: number;
  /** The most dogs on the course at once since the bell (R29). */
  readonly dogs: number;
  readonly result: Result | null;
}

/** What other modules and scripts get from ctx.use('trial'). */
export interface TrialApi {
  readonly config: TrialConfig;
  /** The courses, by the ID of their map. */
  readonly courses: ReadonlyMap<string, Course>;
  /** The run on a course copy; undefined on any other map. */
  run(instance: MapInstance): RunView | undefined;
  /** Animals inside the pen now; with two pens, those in the right one (R26). */
  penned(instance: MapInstance): number;
  /** Draws the flock again on every course copy where no run has begun: a new show day has another draw (R31). */
  redraw(): void;
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    trial: TrialApi;
  }
}
