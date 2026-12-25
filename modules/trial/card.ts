import type { CardValue } from './shared.ts';

/** Minutes and seconds, such as 3:05. */
export const clockText = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export interface CardText {
  readonly clock: string;
  /** How many are in the pen, or in each of two (R26). */
  readonly penned: readonly { readonly label: string; readonly value: string }[];
  readonly next: string;
  readonly strays: string;
  /** What to do now. */
  readonly line: string;
}

interface Tile {
  readonly x: number;
  readonly y: number;
}

/** Which way a tile is on the screen, such as `up and to the right`. Null from 3 tiles away. */
export function wayTo(from: Tile, to: Tile): string | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const far = Math.max(Math.abs(dx), Math.abs(dy));
  if (far <= 3) return null;
  // A side counts from half of the longer one.
  const upDown = Math.abs(dy) * 2 < far ? '' : dy < 0 ? 'up' : 'down';
  const across = Math.abs(dx) * 2 < far ? '' : dx < 0 ? 'to the left' : 'to the right';
  return [upDown, across].filter((part) => part !== '').join(' and ');
}

/** The player's own dog, and whether it sees any animal. */
export interface Viewer extends Tile {
  readonly seesFlock: boolean;
}

/** What to do while the clock runs, and which way. */
function orders({ flock, goal, nextGate, pens }: CardValue, me: Viewer | undefined): string {
  const flockWay = me === undefined || me.seesFlock || flock === null ? null : wayTo(me, flock);
  if (flockWay !== null) return `The flock is out of sight, ${flockWay}.`;
  const way = me === undefined || goal === null ? null : wayTo(me, goal);
  const there = way === null ? '' : `, ${way}`;
  if (nextGate !== null) return `Bring the flock through gate ${nextGate}${there}.`;
  if (pens.length > 0) return 'Marked animals go in pen A, the rest in pen B. Press E beside each pen post to shut it.';
  return `Bring the flock into the pen${there}. Then press E beside the pen post.`;
}

/** What the run card says at a server time. */
export function cardText(card: CardValue, nowMs: number, me?: Viewer): CardText {
  const left = card.untilMs === null ? 0 : Math.max(0, Math.ceil((card.untilMs - nowMs) / 1000));
  const penned =
    card.pens.length === 0
      ? [{ label: 'Penned', value: `${card.penned} of ${card.total}` }]
      : card.pens.map((pen) => ({
          label: `Pen ${pen.side}${pen.shut ? ', shut' : ''}${pen.wrong > 0 ? `, ${pen.wrong} wrong` : ''}`,
          value: `${pen.penned} of ${pen.total}`,
        }));
  const strays = String(card.strays);
  const next = card.nextGate === null ? 'Pen' : `Gate ${card.nextGate}`;
  switch (card.phase) {
    case 'queued':
      return { clock: '-:--', penned: penned.map(({ label }) => ({ label, value: '-' })), next: '-', strays, line: 'The field is not ready yet. Your flock is on its way.' };
    case 'waiting':
      return {
        clock: '-:--',
        penned,
        next,
        strays,
        line: card.wantsTeam
          ? 'This course is made for two dogs or more. Press P to invite some, or E beside the start post to try it alone.'
          : 'Press E beside the start post to begin. In a team, the leader does it.',
      };
    case 'bell':
      return { clock: '-:--', penned, next, strays, line: `The ring opens in ${left}.` };
    case 'running':
      return { clock: clockText(left), penned, next, strays, line: orders(card, me) };
    case 'over':
      return { clock: clockText(card.result?.secondsLeft ?? 0), penned, next: '-', strays, line: 'Press E beside the start post to run again, or take the arrow to leave.' };
  }
}

export interface ResultText {
  readonly title: string;
  /** The lines of the sum (R27): what for, how many, and the points. */
  readonly lines: readonly (readonly [label: string, points: number])[];
  readonly score: number;
  readonly rosette: 'white' | 'blue' | 'red' | null;
  readonly verdict: string;
  readonly marks: string;
}

const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** What the results panel says; null until the run is over. */
export function resultText({ result, marks, pens }: Pick<CardValue, 'result' | 'marks' | 'pens'>): ResultText | null {
  if (result === null) return null;
  const left = clockText(result.secondsLeft);
  const lost = result.lost === 0 ? '' : `, ${result.lost} lost`;
  const half = Math.ceil(result.total / 2);
  return {
    title: result.reason === 'time' ? 'Time is up' : pens.length === 0 ? 'The pen is shut' : 'Both pens are shut',
    lines: [
      ['Gates', result.gatePoints],
      [`Penned, ${result.penned} of ${result.total}`, result.penPoints],
      [
        result.secondsLeft > 0 && result.timePoints === 0 ? `Time left, ${left} (not all penned)` : `Time left, ${left}`,
        result.timePoints,
      ],
      ['Calm', result.calm],
      [`${count(result.strays, 'stray')}${lost}`, result.strayPoints],
      ...(pens.length === 0 ? [] : [[`In the wrong pen, ${result.wrong}`, result.wrongPoints] as const]),
    ],
    score: result.score,
    rosette: result.rosette,
    verdict: result.rosette === null ? 'No rosette' : `${result.rosette[0]?.toUpperCase()}${result.rosette.slice(1)} rosette`,
    marks: `White: ${half} penned. Blue: ${marks.blue}. Red: ${marks.red}.`,
  };
}
