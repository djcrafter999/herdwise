import type { Course, Rosette, TeamClass, TrialConfig } from './shared.ts';

/** How a run went, before it is scored. */
export interface Outcome {
  readonly gatePoints: number;
  /** In the pen, or in the right one of two. */
  readonly penned: number;
  /** In the wrong pen of two (R26). */
  readonly wrong: number;
  /** Animals on the course when the clock started. */
  readonly total: number;
  readonly lost: number;
  readonly secondsLeft: number;
  readonly calm: number;
  readonly strays: number;
}

/** The lines of the sum. Together they make the score, unless that would be below 0. */
export interface Score {
  readonly gatePoints: number;
  readonly penPoints: number;
  readonly timePoints: number;
  readonly calm: number;
  /** 0 or less. */
  readonly strayPoints: number;
  /** 0 or less. */
  readonly wrongPoints: number;
  readonly score: number;
}

/** R27: adds up a run. */
export function scoreOf(run: Outcome, rules: Pick<TrialConfig, 'penPoints' | 'secondPoints' | 'strayCost' | 'wrongPenCost'>): Score {
  const allIn = run.penned >= run.total - run.lost;
  const lines = {
    gatePoints: run.gatePoints,
    penPoints: run.penned * rules.penPoints,
    timePoints: allIn ? run.secondsLeft * rules.secondPoints : 0,
    calm: run.calm,
    // Not `-strays * cost`, which is -0 without strays.
    strayPoints: 0 - run.strays * rules.strayCost,
    wrongPoints: 0 - run.wrong * rules.wrongPenCost,
  };
  return { ...lines, score: Math.max(0, Object.values(lines).reduce((sum, points) => sum + points, 0)) };
}

/** R29: the class that the most dogs on the course at once make. */
export const classOf = (dogs: number): TeamClass => (dogs <= 1 ? 'lone' : dogs === 2 ? 'brace' : 'pack');

/** R28: the colour a score earns on a course, or null. */
export function rosetteOf(
  { score, penned, total }: { readonly score: number; readonly penned: number; readonly total: number },
  marks: Pick<Course, 'blueMark' | 'redMark'>,
): Rosette | null {
  if (score >= marks.redMark) return 'red';
  if (score >= marks.blueMark) return 'blue';
  return total > 0 && penned * 2 >= total ? 'white' : null;
}
