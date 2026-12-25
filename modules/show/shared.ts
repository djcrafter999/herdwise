import { type EntityId, ref, z } from '@flagstone-engine/schema';
import { defineComponent, defineIntent, defineModule, type MapInstance } from '@flagstone-engine/sim';
import { ClassSchema, RosetteSchema } from '../trial/shared.ts';

const set = ref('lines');

export const ShowConfigSchema = z.strictObject({
  bandanas: z.array(ref('sprites')).default([]).describe('Dog sprites in the order a team gets them; the first is for a dog without a team (R42).'),
  commentary: z
    .strictObject({
      name: z.string().min(1).describe('Who speaks.'),
      everyMs: z.number().int().min(0).default(6000).describe('From one line to the next, at least (R40).'),
      resultMs: z.number().int().min(0).default(3000).describe('From the end of a run to the score, at least.'),
      sets: z
        .strictObject({
          start: set,
          lift: set,
          bark: set,
          hold: set,
          bog: set,
          gate: set,
          bolt: set,
          stray: set,
          lost: set,
          time: set,
          pen: set,
          result: set,
        })
        .describe('The lines for each kind of event.'),
    })
    .optional()
    .describe('The commentary on course copies. Without it there is none.'),
});
export type ShowConfig = z.output<typeof ShowConfigSchema>;

/** What a line of commentary is kept for. */
const WhenSchema = z.enum([
  'bogged',
  'ground',
  'through',
  'missed',
  'minute',
  'up',
  'all',
  'some',
  'none',
  'white',
  'blue',
  'red',
  'scarsdale',
]);

/**
 * `content/lines/<name>.json`: what one of the show folk says, in the order
 * they say it, or the lines the commentator picks from.
 */
export const LinesSchema = z.strictObject({
  lines: z
    .array(
      z.strictObject({
        text: z
          .string()
          .min(1)
          .describe('One thing said, without quotation marks. Commentary may name facts, such as {dog} or {Dog}.'),
        when: WhenSchema.optional().describe('Commentary only: the one case the line is for.'),
      }),
    )
    .min(1),
});
export type Lines = z.output<typeof LinesSchema>;

/** One of the show folk: stands still, blocks their tile and answers a click. */
export const ShowFolkSchema = z.strictObject({
  name: z.string().min(1).describe('Name over the figure and in front of what it says.'),
  sprite: ref('sprites').describe('Sprite, with the animation `idle`.'),
  lines: ref('lines').describe('What they say.'),
});

/** Marks one of the show folk. Never saved: they are placed again at every start. */
export const Folk = defineComponent({
  id: 'show:folk',
  version: 1,
  schema: z.strictObject({ lines: z.string() }),
  persist: false,
  sync: 'observers',
});

/**
 * `content/card_entries/<name>.json`: something to earn once, kept on the
 * kennel card. All that `when` names must hold for one run.
 */
export const CardEntrySchema = z.strictObject({
  name: z.string().min(1),
  description: z.string().min(1).describe('What to do for it, as the card says it.'),
  kind: z.enum(['class', 'mark', 'feat']).describe('Where on the card it stands.'),
  when: z.strictObject({
    course: z.string().optional().describe('A run on this course (`courses` ID).'),
    class: ClassSchema.optional().describe('A run in this team class (R29).'),
    rosette: RosetteSchema.optional().describe('This rosette or a better one (R28).'),
    dogs: z.number().int().min(1).optional().describe('This many dogs on the course at once, or more.'),
    penned: z.number().int().min(1).optional().describe('This many animals penned, or more.'),
    allPenned: z.boolean().optional().describe('Every animal penned.'),
    mostStrays: z.number().int().min(0).optional(),
    mostBarks: z.number().int().min(0).optional(),
    calm: z.number().int().min(0).max(100).optional().describe('This much calm left, or more.'),
    withinPar: z.boolean().optional().describe("Over within the course's par time."),
    board: z.boolean().optional().describe('The score enters a Today board (R32).'),
  }),
});
export type CardEntry = z.output<typeof CardEntrySchema>;

/**
 * The kennel card: what a character has done. Saved with the character. It
 * never changes a number in a run (R36). Only its own player sees it.
 */
export const KennelCard = defineComponent({
  id: 'show:kennel_card',
  version: 1,
  schema: z.strictObject({
    courses: z
      .record(z.string(), z.partialRecord(ClassSchema, z.strictObject({ score: z.number().int().min(0), rosette: RosetteSchema.nullable() })))
      .describe('Best score and best rosette by course and team class (R28).'),
    entries: z.array(z.string()).describe('`card_entries` earned, oldest first.'),
    points: z.number().int().min(0).describe('Show points (R34).'),
    lastCourse: z.string().nullable().describe('The course of the last finished run.'),
    met: z.array(z.enum(['bolt', 'crouch', 'bark'])).describe('What the dog has seen or done on a course.'),
  }),
  persist: true,
  sync: 'owner',
});
export type KennelCardValue = z.output<typeof KennelCard.schema>;

/**
 * Speaks to one of the show folk. The answer is a system line that only this
 * player sees. Refused with `not_folk` or `too_far`.
 */
export const TalkIntent = defineIntent({
  name: 'show:talk',
  schema: z.strictObject({ entity: z.number().int().describe('Entity ID of the figure.') }),
});

export const showModule = defineModule({
  id: 'show',
  version: '0.1.0',
  dependsOn: ['chat', 'flock', 'trial'],
  optionalDependsOn: ['parties'],
  configSchema: ShowConfigSchema,
  components: { Folk, KennelCard },
  contentTypes: { card_entries: CardEntrySchema, lines: LinesSchema },
  entityTypes: { 'herdwise:show_folk': ShowFolkSchema },
  intents: { TalkIntent },
});

/** What other modules and scripts get from ctx.use('show'). */
export interface ShowApi {
  readonly config: ShowConfig;
  /** The show folk on a map copy, in entity ID order. */
  folk(instance: MapInstance): readonly EntityId[];
  /** A player's kennel card. */
  card(player: EntityId): KennelCardValue;
  /** Puts an entry on a player's kennel card. False if there is no such entry or player. */
  grant(player: EntityId, entry: string): boolean;
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    show: ShowApi;
  }
}
