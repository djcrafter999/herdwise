import { type EntityId, ref, z } from '@flagstone-engine/schema';
import { defineComponent, defineEvent, defineIntent, defineModule, type MapInstance } from '@flagstone-engine/sim';
import { ClassSchema, RosetteSchema, type TeamClass } from '../trial/shared.ts';
import { type Board, BoardSchema } from './board.ts';
import type { ShowDay } from './calendar.ts';
import type { Standing } from './season.ts';
import { CUES } from './commentary.ts';

const set = ref('lines');

export const ShowConfigSchema = z.strictObject({
  bandanas: z.array(ref('sprites')).default([]).describe('Dog sprites in the order a team gets them; the first is for a dog without a team (R42).'),
  boardSize: z.number().int().min(1).default(10).describe('Best scores that a Today board holds (R32), and names in the season standings.'),
  calendar: z
    .strictObject({
      dayMs: z.number().int().min(1000).default(86_400_000).describe('A show day, in running time of the server.'),
      days: z.number().int().min(1).default(7).describe('Show days in a season.'),
      saveMs: z.number().int().min(50).default(1000).describe('How often the time of day is noted for the next save. A crash loses no more than this and the time since that save.'),
    })
    .prefault({})
    .describe('Show days and seasons (R33).'),
  points: z
    .strictObject({
      white: z.number().int().min(0).default(1),
      blue: z.number().int().min(0).default(2),
      red: z.number().int().min(0).default(3),
      places: z.array(z.number().int().min(0)).default([5, 3, 1]).describe('For each member of the teams at the top of a Today board, the first place first.'),
      fullCard: z.number().int().min(0).default(5).describe('For a rosette on every course in one season, at once and once a season.'),
    })
    .prefault({})
    .describe("Show points, paid at a show day's end (R34): for the best rosette of the day on each course, and for places on the boards."),
  cup: z
    .strictObject({
      step: z.number().int().min(0).default(2).describe("Percent that Scarsdale's scores move at a season's end, of the scores they started with."),
      least: z.number().int().min(1).default(90),
      most: z.number().int().min(1).default(110),
      kept: z.number().int().min(1).default(10).describe('Results of past seasons kept in the record.'),
    })
    .prefault({})
    .describe('The Valley Cup (R35).'),
  shield: z
    .strictObject({
      first: z.string().default('').describe('The line the Shield begins with. It never comes off.'),
      places: z.number().int().min(1).default(3).describe('Handlers engraved at the end of a season.'),
      kept: z.number().int().min(1).default(10).describe('Seasons that the Shield has room for.'),
    })
    .prefault({})
    .describe('The Tarn Fell Shield.'),
  nursery: z
    .strictObject({
      course: z.string().describe('The course where everyone starts (`courses` ID).'),
      entry: ref('card_entries').describe('The card entry that opens the other courses.'),
      name: z.string().min(1).describe('Who sends a dog back.'),
      lines: set.describe('What they say. The first one that fits welcomes a new character; those for `sent_back` go with a dog sent back.'),
    })
    .optional()
    .describe('A dog without the entry is sent back from every other course (R38). Without this, none is.'),
  crier: z
    .strictObject({
      name: z.string().min(1).describe('Who speaks.'),
      lines: set.describe('What they say, each line for one case (`when`): `new_day`, `ahead` or `behind`, `cup_home` or `cup_away`, `new_season` and `hat`.'),
      everyMs: z.number().int().min(0).default(5000).describe('From one line to the next.'),
      cast: z
        .array(z.strictObject({ name: z.string().min(1), lines: set }))
        .default([])
        .describe("Who else speaks at a season's end, in this order: the lines of their sets for `cup_home` or `cup_away`."),
      hatCourse: z.string().optional().describe('The `hat` line is said once ever, when a team first pens every animal of this course inside par.'),
    })
    .optional()
    .describe('What everyone on the showground hears as days and seasons turn. Without it, nothing.'),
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
          charge: set,
          time: set,
          pen: set,
          result: set,
        })
        .describe('The lines for each kind of event.'),
      courses: z.record(z.string(), set).default({}).describe('More lines for one course (`courses` ID), mixed into the sets by the `cue` of each.'),
    })
    .optional()
    .describe('The commentary on course copies. Without it there is none.'),
});
export type ShowConfig = z.output<typeof ShowConfigSchema>;

/** What a dog has seen or done on a course, for Wilf's tips. */
export const MetSchema = z.enum(['bolt', 'crouch', 'bark']);
export type Met = z.output<typeof MetSchema>;

/** What a line is kept for: a case of commentary, a dog sent back to the Nursery, or what the crier says as days and seasons turn. */
const WhenSchema = z.enum([
  'bogged',
  'ground',
  'through',
  'missed',
  'charge',
  'bowled',
  'minute',
  'up',
  'all',
  'some',
  'none',
  'white',
  'blue',
  'red',
  'scarsdale',
  'sent_back',
  'new_day',
  'new_season',
  'ahead',
  'behind',
  'cup_home',
  'cup_away',
  'hat',
]);

/** The facts that a line of the show folk may name (talk.ts). */
export const MARKS_OF_TALK = /\{(dog|course|theirs|best|leaders|leading|field|day|days|left|hours|season|home|scarsdale|gap|newest|points)\}/g;

/** What the dog's card must say for one of the show folk to say a line. All that is named must hold. */
const IfSchema = z.strictObject({
  has: ref('card_entries').optional().describe('This entry is on the card.'),
  lacks: ref('card_entries').optional().describe('This entry is not on the card yet.'),
  met: MetSchema.optional().describe('The dog has seen a flock bolt, or has crouched or barked, on a course.'),
  lastCourse: z.string().optional().describe('The last finished run was on this course (`courses` ID).'),
  beat: z.boolean().optional().describe("Whether the dog's best score on the course of its last run is over Scarsdale's (R35)."),
  beaten: z
    .strictObject({ least: z.number().int().min(0), most: z.number().int().min(0).optional() })
    .optional()
    .describe("On how many courses the dog's team has beaten Scarsdale."),
  ahead: z.boolean().optional().describe("Whether the home valley's total is over Scarsdale's this season (R35)."),
  cup: z.enum(['home', 'away', 'never']).optional().describe('Who holds the Valley Cup. `never`: the home valley has not won it since the game began.'),
  lastDay: z.boolean().optional().describe('Whether it is the last show day of the season.'),
  engraved: z.boolean().optional().describe('Whether any season is on the Shield yet.'),
  hat: z.boolean().optional().describe('Whether the commentator has eaten his hat.'),
});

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
          .describe('One thing said, without quotation marks. It may name facts, such as {dog}; README.md lists them.'),
        cue: z.enum(CUES).optional().describe('The kind of event that a line of a course is for.'),
        when: WhenSchema.optional().describe('The one case the line is for. The show folk never say it when spoken to.'),
        if: IfSchema.optional().describe('When one of the show folk says the line. Without it, always.'),
      }),
    )
    .min(1),
});
export type Lines = z.output<typeof LinesSchema>;

/** Where the Valley Cup stands while the home valley holds it (R35). Its tile should block: the Cup itself does not. */
export const ValleyCupSchema = z.strictObject({
  name: z.string().min(1).describe('Name over the Cup.'),
  sprite: ref('sprites').describe('Sprite, with the animation `idle`.'),
});

/** Marks the Valley Cup on the showground. */
export const Cup = defineComponent({ id: 'show:cup', version: 1, schema: z.strictObject({}), persist: false, sync: 'observers' });

/** How a season ended (R35). */
export const CupResultSchema = z.strictObject({
  season: z.number().int().min(1),
  home: z.number().int().min(0).describe('The best of the season on each course, in any class, added up.'),
  theirs: z.number().int().min(0).describe("Scarsdale's standing scores added up."),
  won: z.boolean().describe('Whether the home valley won.'),
});
export type CupResult = z.output<typeof CupResultSchema>;

/** Where the Valley Cup stands, and the two totals as they are now. */
export const CupStateSchema = CupResultSchema.pick({ home: true, theirs: true }).extend({ isHome: z.boolean().describe('Whether the home valley holds the Cup.') });
export type CupState = z.output<typeof CupStateSchema>;

/** One season on the Shield: its handlers with the most show points, the best first. */
export const EngravingSchema = z.strictObject({ season: z.number().int().min(1), names: z.array(z.string()).min(1) });
export type Engraving = z.output<typeof EngravingSchema>;

/** One of the show folk: stands still, blocks their tile and answers a click. */
export const ShowFolkSchema = z.strictObject({
  name: z.string().min(1).describe('Name over the figure and in front of what it says.'),
  sprite: ref('sprites'),
  animation: z.string().default('idle').describe('The animation of the sprite that shows this figure.'),
  lines: ref('lines').describe('What they say.'),
});

const PageSchema = z.enum(['courses', 'season', 'shield']);

/** A noticeboard: stands on its tile and shows the boards. */
export const NoticeboardSchema = z.strictObject({
  name: z.string().min(1).describe('Name over the board.'),
  sprite: ref('sprites').describe('Sprite, with the animation `idle`.'),
  course: z.string().optional().describe('The course whose boards it shows (`courses` ID). Without it, the main board: the leaders of every course, the season and the Shield.'),
  page: PageSchema.default('courses').describe('The page at which the main board opens.'),
});

export const Noticeboard = defineComponent({
  id: 'show:noticeboard',
  version: 1,
  schema: z.strictObject({ course: z.string().nullable(), page: PageSchema }),
  persist: false,
  sync: 'observers',
});

/** Reads a noticeboard. `show:boards` answers it. Refused with `not_board` or `too_far`. */
export const ReadIntent = defineIntent({
  name: 'show:read',
  schema: z.strictObject({ entity: z.number().int().describe('Entity ID of the noticeboard.') }),
});

const CourseBoardsSchema = z.strictObject({
  course: z.string(),
  name: z.string(),
  scarsdale: z.number().int().min(0).describe("Scarsdale's standing score."),
  lone: BoardSchema,
  brace: BoardSchema,
  pack: BoardSchema,
});
export type CourseBoards = z.output<typeof CourseBoardsSchema>;

const StandingSchema = z.strictObject({ name: z.string(), points: z.number().int().min(0) });

/** What the main board says about the season, beside the scores. */
const SeasonNewsSchema = z.strictObject({
  page: PageSchema.describe('The page to open.'),
  season: z.number().int().min(1),
  day: z.number().int().min(1),
  days: z.number().int().min(1),
  standings: z.array(StandingSchema).describe('The most show points, the best first.'),
  cup: CupStateSchema,
  shield: z.array(EngravingSchema).describe('The oldest season first.'),
  own: z.strictObject({ place: z.number().int().min(1), points: z.number().int().min(0) }).nullable().describe("The reader's own place, if it has points."),
});
export type SeasonNews = z.output<typeof SeasonNewsSchema>;

/** What a noticeboard says, to the player who reads it. */
export const BoardsRead = defineEvent({
  name: 'show:boards',
  schema: z.strictObject({
    course: z.string().nullable().describe('Null on the main board.'),
    boards: z.array(CourseBoardsSchema),
    news: SeasonNewsSchema.nullable().describe('Null on the board of one course.'),
  }),
  broadcast: false,
});

/** Marks one of the show folk. Never saved: they are placed again at every start. */
export const Folk = defineComponent({
  id: 'show:folk',
  version: 1,
  schema: z.strictObject({ lines: z.string() }),
  persist: false,
  sync: 'observers',
});

/** What a season gives, apart from points. */
const SeasonPrizeSchema = z.enum(['card', 'cup', 'shield']);
export type SeasonPrize = z.output<typeof SeasonPrizeSchema>;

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
    mostBowled: z.number().int().min(0).optional().describe('No more dogs bowled over than this (R25).'),
    mostDipped: z.number().int().min(0).optional().describe('No more steps of an animal into a pond than this (R23).'),
    calm: z.number().int().min(0).max(100).optional().describe('This much calm left, or more.'),
    withinPar: z.boolean().optional().describe("Over within the course's par time."),
    board: z.boolean().optional().describe('The score enters a Today board (R32).'),
    beatsScarsdale: z.boolean().optional().describe("The score is over Scarsdale's as it stands that season (R35)."),
    season: SeasonPrizeSchema.optional().describe('Not for a run, but given by the season: for a rosette on every course (`card`), to all who scored in one that brought the Valley Cup home (`cup`), or to those engraved on the Shield (`shield`).'),
  }),
});
export type CardEntry = z.output<typeof CardEntrySchema>;

/**
 * The kennel card: what a character has done. Saved with the character. It
 * never changes a number in a run (R36). Only its own player sees it.
 */
export const KennelCard = defineComponent({
  id: 'show:kennel_card',
  version: 2,
  schema: z.strictObject({
    courses: z
      .record(z.string(), z.partialRecord(ClassSchema, z.strictObject({ score: z.number().int().min(0), rosette: RosetteSchema.nullable() })))
      .describe('Best score and best rosette by course and team class (R28).'),
    entries: z.array(z.string()).describe('`card_entries` earned, oldest first.'),
    points: z.number().int().min(0).describe('Show points of the season (R34), as they stand in the store.'),
    lastCourse: z.string().nullable().describe('The course of the last finished run.'),
    met: z.array(MetSchema).describe('What the dog has seen or done on a course.'),
    beaten: z.array(z.string()).describe("The courses on which the dog's team has beaten Scarsdale."),
    fullCard: z.number().int().min(1).nullable().describe('The last season with a rosette on every course.'),
  }),
  // Version 2 came with the seasons: it adds two fields and keeps the rest.
  migrate: (data) => ({ ...(data as object), beaten: [], fullCard: null }),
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
  components: { Cup, Folk, KennelCard, Noticeboard },
  contentTypes: { card_entries: CardEntrySchema, lines: LinesSchema },
  entityTypes: { 'herdwise:noticeboard': NoticeboardSchema, 'herdwise:show_folk': ShowFolkSchema, 'herdwise:valley_cup': ValleyCupSchema },
  intents: { ReadIntent, TalkIntent },
  events: { BoardsRead },
});

/** What other modules and scripts get from ctx.use('show'). */
export interface ShowApi {
  readonly config: ShowConfig;
  /** The show folk on a map copy, in entity ID order. */
  folk(instance: MapInstance): readonly EntityId[];
  /** The noticeboards on a map copy, in entity ID order. */
  noticeboards(instance: MapInstance): readonly EntityId[];
  /** The season and the show day (R33). */
  today(): ShowDay;
  /** One course's board for one team class (R32). */
  board(course: string, team: TeamClass): Board;
  /** Scarsdale's standing score on a course, which moves with each season (R35). */
  scarsdale(course: string): number | undefined;
  /** The Valley Cup as it stands (R35). */
  cup(): CupState;
  /** The seasons on the Shield, the oldest first. */
  shield(): readonly Engraving[];
  /** Everyone with show points this season, the most first (R34). */
  standings(): readonly Standing[];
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
