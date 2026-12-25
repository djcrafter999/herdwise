import type { Lines } from './shared.ts';

/** What the commentator speaks about, from the least to the most important (R40, docs/content.md). */
export const CUES = ['start', 'lift', 'bark', 'hold', 'bog', 'gate', 'bolt', 'stray', 'lost', 'charge', 'time', 'pen', 'result'] as const;
export type Cue = (typeof CUES)[number];

/** What a line may name between braces: `{dog}`, or `{Dog}` where a sentence starts. */
export interface Facts {
  /** The name of the dog that did it. */
  readonly dog?: string;
  /** Animals on the course. */
  readonly total?: number;
  readonly penned?: number;
  /** Seconds left. */
  readonly time?: number;
  readonly gate?: number;
  readonly score?: number;
}

/** The facts each kind of line can count on. */
export const FACTS: Readonly<Record<Cue, readonly (keyof Facts)[]>> = {
  start: ['total'],
  lift: [],
  bark: ['dog'],
  hold: ['dog'],
  bog: [],
  gate: ['gate'],
  bolt: [],
  stray: [],
  lost: [],
  charge: ['dog'],
  time: ['penned', 'total'],
  pen: ['penned', 'total', 'time'],
  result: ['score'],
};

/** Something to speak about. `when` picks the lines that fit, such as those for a red rosette. */
export interface Remark {
  readonly cue: Cue;
  readonly when?: Lines['lines'][number]['when'];
  readonly facts: Facts;
}

/** R40: of two remarks that wait, the more important one; of equals, the newer. */
export const moreImportant = (a: Remark | null, b: Remark): Remark =>
  a !== null && CUES.indexOf(a.cue) > CUES.indexOf(b.cue) ? a : b;

const NUMBERS = [
  ...['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'],
  ...['thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'],
];

/** A small number in words, a large one in figures. */
export const numberWords = (n: number): string => NUMBERS[n] ?? String(n);

export const unitWords = (n: number, unit: string): string => `${numberWords(n)} ${unit}${n === 1 ? '' : 's'}`;

/** A time as it is said: `a minute and nine seconds`. */
export function timeWords(seconds: number): string {
  if (seconds <= 0) return 'no time at all';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const parts = [
    ...(minutes === 0 ? [] : [minutes === 1 ? 'a minute' : unitWords(minutes, 'minute')]),
    ...(rest === 0 ? [] : [unitWords(rest, 'second')]),
  ];
  return parts.join(' and ');
}

/** A long time, roughly: `three hours`. */
export const spanWords = (seconds: number): string =>
  seconds >= 5400 ? unitWords(Math.round(seconds / 3600), 'hour') : unitWords(Math.max(1, Math.ceil(seconds / 60)), 'minute');

/** Puts the facts into a line. A name the facts don't have stays as it is written. */
export function fill(text: string, facts: Facts): string {
  const { dog, total, penned, time, gate, score } = facts;
  const words: Readonly<Record<string, string | undefined>> = {
    dog,
    total: total === undefined ? undefined : numberWords(total),
    penned: penned === undefined ? undefined : numberWords(penned),
    time: time === undefined ? undefined : timeWords(time),
    gate: gate === undefined ? undefined : numberWords(gate),
    score: score === undefined ? undefined : String(score),
  };
  return text.replace(/\{(\w+)\}/g, (all, name: string) => {
    const word = words[name.toLowerCase()];
    if (word === undefined) return all;
    return /^[A-Z]/.test(name) ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  });
}

/** The lines that fit a remark, of its own set and of the course's: those made for its case, or those for any. */
export const fitting = (set: Lines, remark: Remark, extra: Lines = { lines: [] }): readonly string[] =>
  [...set.lines, ...extra.lines.filter((line) => line.cue === remark.cue)].filter((line) => line.when === undefined || line.when === remark.when).map((line) => line.text);
