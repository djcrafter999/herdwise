import { MARKS_OF_TALK, type KennelCardValue, type Lines } from './shared.ts';

type Line = Lines['lines'][number];

/** What there is to say of the season (news.ts). Numbers are in words where a line can start with none. */
export interface SeasonFacts {
  /** The show day, and how many a season has. */
  readonly day: string;
  readonly days: string;
  /** Days left after this one, as `two days`. Not known on the last. */
  readonly left?: string;
  /** Running time left in the day, as `three hours`. */
  readonly hours: string;
  readonly season: number;
  /** The home valley's total, Scarsdale's, and what is between them (R35). */
  readonly home: number;
  readonly scarsdale: number;
  readonly gap: number;
  /** The names last engraved on the Shield. */
  readonly newest?: string;
  readonly isAhead: boolean;
  readonly isLastDay: boolean;
  /** Who holds the Cup. `never`: Scarsdale, and the home valley has not won it since the game began. */
  readonly holder: 'home' | 'away' | 'never';
  readonly isHatEaten: boolean;
}

/** What the show folk know when a dog speaks to them. A line that names something nobody knows yet is not said. */
export interface TalkFacts extends Partial<SeasonFacts> {
  /** The dog's name. */
  readonly dog: string;
  /** The dog's show points of the season, if it has any. */
  readonly points?: number;
  /** The course of the dog's last run, Scarsdale's score there (R35), and the dog's best. */
  readonly course?: string;
  readonly theirs?: number;
  readonly best?: number;
  /** The best score on any Today board, who has it and where. */
  readonly leaders?: string;
  readonly leading?: number;
  readonly field?: string;
}

/** Puts the facts into a line; undefined if it names one that is not known. */
export function sayable(text: string, facts: Partial<TalkFacts>): string | undefined {
  let known = true;
  const said = text.replace(MARKS_OF_TALK, (_, name: string) => {
    const fact = facts[name as keyof TalkFacts];
    known &&= fact !== undefined;
    return String(fact);
  });
  return known ? said : undefined;
}

/** Whether a line fits what is on a dog's card. */
function fits({ if: when }: Line, card: KennelCardValue, facts: TalkFacts): boolean {
  if (when === undefined) return true;
  if (when.has !== undefined && !card.entries.includes(when.has)) return false;
  if (when.lacks !== undefined && card.entries.includes(when.lacks)) return false;
  if (when.met !== undefined && !card.met.includes(when.met)) return false;
  if (when.lastCourse !== undefined && card.lastCourse !== when.lastCourse) return false;
  if (when.beaten !== undefined && (card.beaten.length < when.beaten.least || card.beaten.length > (when.beaten.most ?? Infinity))) return false;
  if (when.ahead !== undefined && facts.isAhead !== when.ahead) return false;
  if (when.lastDay !== undefined && facts.isLastDay !== when.lastDay) return false;
  if (when.hat !== undefined && facts.isHatEaten !== when.hat) return false;
  if (when.engraved !== undefined && (facts.newest !== undefined) !== when.engraved) return false;
  if (when.cup !== undefined && facts.holder !== when.cup && !(when.cup === 'away' && facts.holder === 'never')) return false;
  if (when.beat === undefined) return true;
  return facts.best !== undefined && facts.theirs !== undefined && facts.best > facts.theirs === when.beat;
}

/**
 * The next thing one of the show folk says to a dog: the first line of the
 * set that fits and that the dog has not heard. Once it has heard them all,
 * they start again. `heard` holds places in the set, and is kept up to date.
 */
export function nextLine(set: Lines, card: KennelCardValue, facts: TalkFacts, heard: Set<number>): string | undefined {
  const fitting = set.lines.flatMap((line, at) => {
    const text = line.when === undefined && fits(line, card, facts) ? sayable(line.text, facts) : undefined;
    return text === undefined ? [] : [{ at, text }];
  });
  if (fitting.every(({ at }) => heard.has(at))) for (const { at } of fitting) heard.delete(at);
  const next = fitting.find(({ at }) => !heard.has(at));
  if (next !== undefined) heard.add(next.at);
  return next?.text;
}

/** Names as they are said: `Gyp, Moss and Nell`. */
export const together = (names: readonly string[]): string =>
  names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
