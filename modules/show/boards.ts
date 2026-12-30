import { type EntityId, z } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type MapInstance, Name, PlayerControlled } from '@flagstone-engine/sim';
import { ClassSchema, type Result, TEAM_CLASSES, type TeamClass } from '../trial/shared.ts';
import { type Board, type BoardEntry, BoardEntrySchema, BoardSchema, enter, NO_SCORES, remove } from './board.ts';
import type { Calendar } from './calendar.ts';
import type { Cup } from './cup.ts';
import type { CourseBoards, showModule } from './shared.ts';

export interface Boards {
  /** One course's board for one class. */
  of(course: string, team: TeamClass): Board;
  /** The boards of one course as a noticeboard shows them; undefined if there is no such course. */
  course(id: string): CourseBoards | undefined;
  /** The boards of every course, the easiest first. */
  all(): readonly CourseBoards[];
  /** Scarsdale's standing score on a course (R35). */
  scarsdale(course: string): number | undefined;
  /** R35: the home valley's bests of the season, and Scarsdale's scores, each added up. */
  totals(): { readonly home: number; readonly theirs: number };
  /** The names of the dogs on a copy, a team in the order it joined. */
  namesOn(instance: MapInstance): readonly string[];
  /** Puts a finished run on its board. True if it is among the day's best. */
  enter(instance: MapInstance, run: Result): boolean;
  /** R33: takes the day's scores off every board. The records stay. */
  clearToday(): void;
}

/** What the store holds under `board:<course>:<class>`. */
const SavedSchema = z.strictObject({ version: z.literal(1), board: BoardSchema.omit({ season: true }) });
/** What the store holds under `season-best:<course>:<class>`. The best of a season that is over counts for nothing. */
const SavedBestSchema = z.strictObject({ version: z.literal(1), season: z.number().int().min(1), best: BoardEntrySchema.nullable() });

/** R32: the boards, kept in the module's store and written in the same save as the kennel cards. */
export function keepBoards(ctx: ServerContext<typeof showModule>, calendar: Calendar, cup: Cup): Boards {
  const { courses } = ctx.use('trial');
  const { boardSize } = ctx.config;
  const key = (course: string, team: TeamClass): string => `board:${course}:${team}`;
  const bestKey = (course: string, team: TeamClass): string => `season-best:${course}:${team}`;

  const of = (course: string, team: TeamClass): Board => {
    const saved = ctx.savedStore.get(key(course, team));
    const board = saved === undefined || saved === null ? NO_SCORES : SavedSchema.parse(saved).board;
    const savedBest = ctx.savedStore.get(bestKey(course, team));
    const best = savedBest === undefined || savedBest === null ? null : SavedBestSchema.parse(savedBest);
    return { ...board, season: best?.season === calendar.today().season ? best.best : null };
  };
  const write = (course: string, team: TeamClass, { today, season, record }: Board): void => {
    ctx.savedStore.set(key(course, team), { version: 1, board: { today, record } });
    ctx.savedStore.set(bestKey(course, team), { version: 1, season: calendar.today().season, best: season });
  };

  const course = (id: string): CourseBoards | undefined => {
    const def = courses.get(id);
    if (def === undefined) return undefined;
    return { course: id, name: def.name, scarsdale: cup.scarsdale(def.scarsdaleStart), lone: of(id, 'lone'), brace: of(id, 'brace'), pack: of(id, 'pack') };
  };

  const boards = (): CourseBoards[] =>
    [...courses].sort(([, a], [, b]) => a.scarsdaleStart - b.scarsdaleStart).flatMap(([id]) => course(id) ?? []);

  /** The dogs on the copy, a team in the order it joined. */
  const namesOn = (instance: MapInstance): string[] => {
    const dogs = instance.entities.with(PlayerControlled);
    const [first] = dogs;
    const team: readonly EntityId[] = first !== undefined && ctx.has('parties') ? ctx.use('parties').members(first) : [];
    const ordered = [...team.filter((dog) => dogs.includes(dog)), ...dogs.filter((dog) => !team.includes(dog))];
    return ordered.flatMap((dog) => instance.entities.get(dog, Name)?.name ?? []);
  };

  ctx.command({
    name: 'show:board-remove',
    role: 'admin',
    usage: '<course> <lone|brace|pack> <place>',
    description: 'Takes an entry off a Today board, and off the season best and the record if it stands there too.',
    run: ([id, team, place]) => {
      const kind = ClassSchema.safeParse(team);
      const at = Number(place);
      if (id === undefined || !courses.has(id) || !kind.success || !Number.isInteger(at))
        return { ok: false, output: 'Usage: show:board-remove <course> <lone|brace|pack> <place>' };
      const board = of(id, kind.data);
      const entry = board.today[at - 1];
      if (entry === undefined) return { ok: false, output: `There is no place ${at} on that board.` };
      write(id, kind.data, remove(board, at));
      return { ok: true, output: `Removed ${entry.names.join(', ')} with ${entry.score}.` };
    },
  });

  return {
    of,
    course,
    all: boards,
    namesOn,
    scarsdale: (id) => course(id)?.scarsdale,
    totals() {
      const all = boards();
      const sum = (of: (one: CourseBoards) => number): number => all.reduce((total, one) => total + of(one), 0);
      return { home: sum((one) => Math.max(...TEAM_CLASSES.map((c) => one[c].season?.score ?? 0))), theirs: sum((one) => one.scarsdale) };
    },
    enter(instance, run) {
      const seconds = (courses.get(run.course)?.clockS ?? run.secondsLeft) - run.secondsLeft;
      const entry: BoardEntry = { names: namesOn(instance), score: run.score, seconds };
      const { board, place } = enter(of(run.course, run.class), entry, boardSize);
      write(run.course, run.class, board);
      return place !== null;
    },
    clearToday() {
      for (const id of courses.keys())
        for (const team of TEAM_CLASSES) {
          const board = of(id, team);
          if (board.today.length > 0) write(id, team, { ...board, today: [] });
        }
    },
  };
}
