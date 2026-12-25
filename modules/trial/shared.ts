import { ref, z } from '@flagstone-engine/schema';
import { defineComponent, defineEvent, defineIntent, defineModule, type MapInstance } from '@flagstone-engine/sim';

/** The module's config, given next to it in flagstone.config.ts: [trial, { ... }]. */
export const TrialConfigSchema = z.strictObject({
  bellMs: z.number().int().min(50).default(3000).describe('From the bell to the start of the clock (R30).'),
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

/** What a post on the course is for. */
export const Post = defineComponent({
  id: 'trial:post',
  version: 1,
  schema: z.strictObject({ kind: z.enum(['start']) }),
  persist: false,
  sync: 'observers',
});

/**
 * Uses the post beside the dog. At the start post the leader starts a run.
 * Refused with `no_post`, `running`, `over`, `not_leader` or `not_in_ring`.
 */
export const UseIntent = defineIntent({ name: 'trial:use', schema: z.strictObject({}) });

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

/** The run is over. `secondsLeft` earns the time bonus, so it is 0 when the clock ran out (R17). */
export const Ended = defineEvent({
  name: 'trial:ended',
  schema: z.strictObject({ course: z.string(), reason: z.enum(['time']), secondsLeft: z.number().int().min(0) }),
  broadcast: false,
});
export type Result = z.output<typeof Ended.schema>;

export const trialModule = defineModule({
  id: 'trial',
  version: '0.1.0',
  optionalDependsOn: ['parties'],
  configSchema: TrialConfigSchema,
  components: { Post },
  contentTypes: { courses: CourseSchema },
  entityTypes: { 'herdwise:handlers_ring': HandlersRingSchema, 'herdwise:start_post': z.strictObject({}) },
  intents: { UseIntent },
  events: { Bell, Started, Ended },
});

/** `waiting` for the leader, `bell` rung, `running` against the clock, or `over`. */
export type Phase = 'waiting' | 'bell' | 'running' | 'over';

export interface RunView {
  readonly phase: Phase;
  /** The tick at which the present phase ends: the clock starts, or runs out. Null while nothing is timed. */
  readonly until: number | null;
  readonly result: Result | null;
}

/** What other modules and scripts get from ctx.use('trial'). */
export interface TrialApi {
  readonly config: TrialConfig;
  /** The run on a course copy; undefined on any other map. */
  run(instance: MapInstance): RunView | undefined;
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    trial: TrialApi;
  }
}
