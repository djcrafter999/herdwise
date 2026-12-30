import { z } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type Result, type Rosette, RosetteSchema, TEAM_CLASSES } from '../trial/shared.ts';
import type { Boards } from './boards.ts';
import type { Calendar, DayOver } from './calendar.ts';
import type { ShowConfig, showModule } from './shared.ts';

/** What the store holds under `season:<name>`: a character's season so far. One of a season that is over counts for nothing. */
const RecordSchema = z.strictObject({
  version: z.literal(1),
  season: z.number().int().min(1),
  /** Show points (R34). */
  points: z.number().int().min(0),
  /** The best score, and the running time of the show in seconds when it was made. */
  best: z.strictObject({ score: z.number().int().min(0), at: z.number().int().min(0) }).nullable(),
  /** The best rosette of the show day on each course. */
  today: z.record(z.string(), RosetteSchema),
  /** The courses with a rosette of this season. */
  courses: z.array(z.string()),
  /** The last show day that was paid, by the days before it. */
  paid: z.number().int().min(0).nullable(),
});
export type SeasonRecord = z.output<typeof RecordSchema>;

export interface Standing {
  readonly name: string;
  readonly points: number;
}

export interface Season {
  /** A character's show points of this season (R34). */
  points(name: string): number;
  /** The courses on which a character has a rosette of this season. */
  courses(name: string): readonly string[];
  /** Notes a finished run of a dog. True if it has filled the season's card: a rosette on every course, once a season. */
  note(name: string, run: Result): boolean;
  /** Everyone who has scored this season. */
  scorers(): readonly string[];
  /** Forgets the season of everyone. */
  clear(): void;
  /** Everyone with show points, the most first, and of equals the one whose best score came first. */
  standings(): readonly Standing[];
}

const COLOURS: readonly Rosette[] = ['white', 'blue', 'red'];

type Prizes = ShowConfig['points'];

/** R34: what each character earns on a show day: for its best rosette on each course, and for each place of its teams on a Today board. */
export function dayPoints(
  rosettes: ReadonlyMap<string, SeasonRecord['today']>,
  boards: readonly (readonly { readonly names: readonly string[] }[])[],
  prizes: Pick<Prizes, 'white' | 'blue' | 'red' | 'places'>,
): ReadonlyMap<string, number> {
  const earned = new Map<string, number>();
  const add = (name: string, points: number): void => void earned.set(name, (earned.get(name) ?? 0) + points);
  for (const [name, courses] of rosettes) for (const colour of Object.values(courses)) add(name, prizes[colour]);
  for (const today of boards)
    for (const [i, points] of prizes.places.entries()) for (const name of today[i]?.names ?? []) add(name, points);
  return earned;
}

/**
 * R34: the show points of every character, logged in or not. They are kept in
 * the store and not on the cards, so that a day can be paid at once and only
 * once, whoever is there. A card shows what is written here.
 */
export function keepSeason(ctx: ServerContext<typeof showModule>, calendar: Calendar, boards: Boards): Season {
  const prizes = ctx.config.points;
  const key = (name: string): string => `season:${name}`;
  const names = (): readonly string[] => ctx.savedStore.keys('season:').map((k) => k.slice('season:'.length));
  const of = (name: string): SeasonRecord => {
    const { season } = calendar.today();
    const saved = ctx.savedStore.get(key(name));
    const record = saved === undefined || saved === null ? undefined : RecordSchema.parse(saved);
    return record?.season === season ? record : { version: 1, season, points: 0, best: null, today: {}, courses: [], paid: null };
  };
  const write = (name: string, record: SeasonRecord): void => ctx.savedStore.set(key(name), record);

  // `paid` is from when a crash could make a day end twice. It is one save now, and a save of that time may still need it.
  const payDay = ({ past }: DayOver): void => {
    const rosettes = new Map(names().map((name) => [name, of(name).today]));
    const today = boards.all().flatMap((course) => TEAM_CLASSES.map((team) => course[team].today));
    for (const [name, points] of dayPoints(rosettes, today, prizes)) {
      const record = of(name);
      if (record.paid === null || record.paid < past) write(name, { ...record, points: record.points + points, today: {}, paid: past });
    }
  };
  calendar.onDayEnd(payDay);

  return {
    points: (name) => of(name).points,
    courses: (name) => of(name).courses,
    note(name, run) {
      const record = of(name);
      const { rosette } = run;
      const before = record.today[run.course];
      const isBetter = rosette !== null && (before === undefined || COLOURS.indexOf(rosette) > COLOURS.indexOf(before));
      const courses = rosette === null || record.courses.includes(run.course) ? record.courses : [...record.courses, run.course];
      const fills = courses !== record.courses && boards.all().every(({ course }) => courses.includes(course));
      write(name, {
        ...record,
        courses,
        points: record.points + (fills ? prizes.fullCard : 0),
        best: record.best === null || run.score > record.best.score ? { score: run.score, at: calendar.seconds() } : record.best,
        today: isBetter ? { ...record.today, [run.course]: rosette } : record.today,
      });
      return fills;
    },
    scorers: () => names().filter((name) => (of(name).best?.score ?? 0) > 0),
    clear() {
      for (const k of ctx.savedStore.keys('season:')) ctx.savedStore.delete(k);
    },
    standings: () =>
      names()
        .map((name) => ({ name, ...of(name) }))
        .filter(({ points }) => points > 0)
        .sort((a, b) => b.points - a.points || (a.best?.at ?? Infinity) - (b.best?.at ?? Infinity) || (a.name < b.name ? -1 : 1))
        .map(({ name, points }) => ({ name, points })),
  };
}
