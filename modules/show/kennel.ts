import { type Course, type Result, type Rosette, TEAM_CLASSES, type TeamClass } from '../trial/shared.ts';
import type { CardEntry, KennelCardValue } from './shared.ts';

/** A card with nothing on it. */
export const EMPTY_CARD: KennelCardValue = { courses: {}, entries: [], points: 0, lastCourse: null, met: [], beaten: [], fullCard: null };

const COLOURS: readonly (Rosette | null)[] = [null, 'white', 'blue', 'red'];
/** How good a rosette is: none, white, blue, red. */
const worth = (rosette: Rosette | null): number => COLOURS.indexOf(rosette);

/** What an entry of the card asks of a run. `enteredBoard`: its score is among the day's ten best. `beatsScarsdale`: it is over Scarsdale's. */
export function earns({ when }: CardEntry, run: Result, course: Pick<Course, 'clockS' | 'parS'>, enteredBoard: boolean, beatsScarsdale = false): boolean {
  if (when.season !== undefined) return false;
  if (when.course !== undefined && when.course !== run.course) return false;
  if (when.class !== undefined && when.class !== run.class) return false;
  if (when.rosette !== undefined && worth(run.rosette) < worth(when.rosette)) return false;
  if (when.dogs !== undefined && run.dogs < when.dogs) return false;
  if (when.penned !== undefined && run.penned < when.penned) return false;
  if (when.allPenned === true && run.penned < run.total) return false;
  if (when.mostStrays !== undefined && run.strays > when.mostStrays) return false;
  if (when.mostBarks !== undefined && run.barks > when.mostBarks) return false;
  if (when.mostBowled !== undefined && run.bowled > when.mostBowled) return false;
  if (when.mostDipped !== undefined && run.dipped > when.mostDipped) return false;
  if (when.calm !== undefined && run.calm < when.calm) return false;
  if (when.withinPar === true && course.clockS - run.secondsLeft > course.parS) return false;
  if (when.beatsScarsdale === true && !beatsScarsdale) return false;
  return when.board !== true || enteredBoard;
}

/** The card after a run: the better score and the better rosette of its course and class (R28), and what the run earned. */
export function withRun(
  card: KennelCardValue,
  run: Result,
  course: Pick<Course, 'clockS' | 'parS'>,
  entries: ReadonlyMap<string, CardEntry>,
  enteredBoard: boolean,
  beatsScarsdale = false,
): KennelCardValue {
  const before = card.courses[run.course]?.[run.class];
  const rosette = worth(run.rosette) > worth(before?.rosette ?? null) ? run.rosette : (before?.rosette ?? null);
  const best = { score: Math.max(run.score, before?.score ?? 0), rosette };
  const earned = [...entries].flatMap(([id, entry]) => (!card.entries.includes(id) && earns(entry, run, course, enteredBoard, beatsScarsdale) ? [id] : []));
  return {
    ...card,
    courses: { ...card.courses, [run.course]: { ...card.courses[run.course], [run.class]: best } },
    entries: [...card.entries, ...earned],
    lastCourse: run.course,
    beaten: beatsScarsdale && !card.beaten.includes(run.course) ? [...card.beaten, run.course] : card.beaten,
  };
}

export const CLASS_NAMES: Readonly<Record<TeamClass, string>> = { lone: 'Lone Dog', brace: 'Brace', pack: 'Pack' };

export interface KennelText {
  readonly courses: readonly { readonly name: string; readonly beaten: boolean; readonly bests: readonly { readonly score: string; readonly rosette: Rosette | null }[] }[];
  readonly entries: readonly { readonly name: string; readonly description: string; readonly earned: boolean }[];
  readonly points: string;
}

/** What the card panel says. Every course and entry has a line, with or without anything on it yet. */
export function kennelText(card: KennelCardValue, courses: ReadonlyMap<string, Course>, entries: ReadonlyMap<string, CardEntry>): KennelText {
  const kinds = ['class', 'mark', 'feat'];
  return {
    courses: [...courses]
      .sort(([, a], [, b]) => a.scarsdaleStart - b.scarsdaleStart)
      .map(([id, course]) => ({
        name: course.name,
        beaten: card.beaten.includes(id),
        bests: TEAM_CLASSES.map((c) => {
          const best = card.courses[id]?.[c];
          return { score: best === undefined ? '-' : String(best.score), rosette: best?.rosette ?? null };
        }),
      })),
    entries: [...entries]
      .sort(([, a], [, b]) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind))
      .map(([id, { name, description, when }]) => ({
        name,
        description: when.season === 'card' && card.fullCard !== null ? `${description} Last in season ${card.fullCard}.` : description,
        earned: card.entries.includes(id),
      })),
    points: String(card.points),
  };
}
