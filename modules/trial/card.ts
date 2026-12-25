import type { CardValue } from './shared.ts';

/** Minutes and seconds, such as 3:05. */
export const clockText = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export interface CardText {
  readonly clock: string;
  readonly penned: string;
  readonly next: string;
  /** What to do now, or how the run ended. Empty during a run. */
  readonly line: string;
}

/** What the run card says at a server time. */
export function cardText(card: CardValue, nowMs: number): CardText {
  const left = card.untilMs === null ? 0 : Math.max(0, Math.ceil((card.untilMs - nowMs) / 1000));
  const penned = `${card.penned} of ${card.total}`;
  const next = card.nextGate === null ? 'Pen' : `Gate ${card.nextGate}`;
  switch (card.phase) {
    case 'waiting':
      return { clock: '-:--', penned, next, line: 'Leader: use the start post to begin.' };
    case 'bell':
      return { clock: '-:--', penned, next, line: `The ring opens in ${left}.` };
    case 'running':
      return { clock: clockText(left), penned, next, line: '' };
    case 'over': {
      const how = card.secondsLeft === 0 ? 'Time is up' : 'The pen is shut';
      const line = `${how}: ${penned} penned, ${card.gatePoints} gate points. Leader: use the start post to go again.`;
      return { clock: clockText(card.secondsLeft ?? 0), penned, next: '-', line };
    }
  }
}
