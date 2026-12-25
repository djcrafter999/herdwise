import { z } from '@flagstone-engine/schema';
import { clockText } from '../trial/card.ts';
import { TEAM_CLASSES } from '../trial/shared.ts';
import { CLASS_NAMES } from './kennel.ts';
import type { CourseBoards, CupState, Engraving } from './shared.ts';

/** One line of a board: the team, its score and how long it took. */
export const BoardEntrySchema = z.strictObject({
  names: z.array(z.string()).min(1),
  score: z.number().int().min(0),
  seconds: z.number().int().min(0).describe('From the bell to the end of the run.'),
});
export type BoardEntry = z.output<typeof BoardEntrySchema>;

/** One course's board for one team class (R32). */
export const BoardSchema = z.strictObject({
  today: z.array(BoardEntrySchema).describe('Best scores of the show day, the best first.'),
  season: BoardEntrySchema.nullable().describe('The best of the season so far (R33).'),
  record: BoardEntrySchema.nullable().describe('The all-time record.'),
});
export type Board = z.output<typeof BoardSchema>;

export const NO_SCORES: Board = { today: [], season: null, record: null };

/** The higher score, and of equals the faster run. */
const beats = (a: BoardEntry, b: BoardEntry): boolean => a.score > b.score || (a.score === b.score && a.seconds < b.seconds);

/** R32: a board with one more run on it, and the place it took from 1 on; null if it is not among the best. */
export function enter(board: Board, entry: BoardEntry, size: number): { readonly board: Board; readonly place: number | null } {
  // Of two that are as good, the one that came first stands higher.
  const worse = board.today.findIndex((other) => beats(entry, other));
  const at = worse === -1 ? board.today.length : worse;
  const best = (before: BoardEntry | null): BoardEntry => (before === null || beats(entry, before) ? entry : before);
  const today = [...board.today.slice(0, at), entry, ...board.today.slice(at)].slice(0, size);
  return { board: { today, season: best(board.season), record: best(board.record) }, place: at < size ? at + 1 : null };
}

/** A board without one of today's places. A season's best or a record that is the same run goes as well, and the best that is left stands in for it. */
export function remove(board: Board, place: number): Board {
  const gone = board.today[place - 1];
  const today = board.today.filter((_, i) => i !== place - 1);
  const without = (best: BoardEntry | null): BoardEntry | null =>
    gone !== undefined && JSON.stringify(gone) === JSON.stringify(best) ? (today[0] ?? null) : best;
  return { today, season: without(board.season), record: without(board.record) };
}

export interface BoardRow {
  readonly place: string;
  readonly names: string;
  readonly score: string;
  readonly time: string;
  /** Scarsdale's line. */
  readonly rival: boolean;
}

const SCARSDALE = 'Scarsdale';

/** One class's lines: the day's best, with Scarsdale's standing score where it belongs among them. */
export function boardRows({ today }: Board, scarsdale: number): BoardRow[] {
  const rows = today.map((entry, i) => ({
    place: String(i + 1),
    names: entry.names.join(', '),
    score: String(entry.score),
    time: clockText(entry.seconds),
    rival: false,
  }));
  const beaten = today.findIndex((entry) => entry.score <= scarsdale);
  rows.splice(beaten === -1 ? rows.length : beaten, 0, { place: '', names: SCARSDALE, score: String(scarsdale), time: '', rival: true });
  return rows;
}

const line = (entry: BoardEntry | null | undefined): string => (entry ? `${entry.score} ${entry.names.join(', ')}` : '-');

/** The main board's lines for a course: today's leader, the season's best and the record of each class. */
export const leaderRows = (boards: CourseBoards): readonly (readonly string[])[] =>
  TEAM_CLASSES.map((c) => [CLASS_NAMES[c], line(boards[c].today[0]), line(boards[c].season), line(boards[c].record)]);

const bestText = (name: string, best: BoardEntry | null): string => `${name}: ${best === null ? 'none yet' : `${line(best)}, ${clockText(best.seconds)}`}`;

/** What stands under a class's scores of the day. */
export const bestTexts = ({ season, record }: Board): readonly string[] => [bestText('Season', season), bestText('Record', record)];

/** The Valley Cup in a line: who holds it, and how the season stands (R35). */
export function cupText({ home, theirs, isHome }: CupState): string {
  const holder = `The Valley Cup is ${isHome ? 'here on Tarn Fell' : 'in Scarsdale'}.`;
  return `${holder} This season so far: Tarn Fell ${home}, Scarsdale ${theirs}.`;
}

/** What is engraved on the Shield: the newest season first, and at the foot the line it began with. */
export const shieldRows = (seasons: readonly Engraving[], first: string): readonly (readonly string[])[] => [
  ...seasons.map(({ season, names }) => [`Season ${season}`, names.join(', ')]).reverse(),
  ...(first === '' ? [] : [['', first]]),
];
