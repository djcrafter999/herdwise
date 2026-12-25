import { type EntityId, ref, z } from '@flagstone-engine/schema';
import { defineComponent, defineIntent, defineModule, type MapInstance } from '@flagstone-engine/sim';

const set = ref('lines');

export const ShowConfigSchema = z.strictObject({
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
  configSchema: ShowConfigSchema,
  components: { Folk },
  contentTypes: { lines: LinesSchema },
  entityTypes: { 'herdwise:show_folk': ShowFolkSchema },
  intents: { TalkIntent },
});

/** What other modules and scripts get from ctx.use('show'). */
export interface ShowApi {
  readonly config: ShowConfig;
  /** The show folk on a map copy, in entity ID order. */
  folk(instance: MapInstance): readonly EntityId[];
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    show: ShowApi;
  }
}
