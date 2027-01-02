import { defineClient, textSize } from '@flagstone-engine/client';
import { cardText, type ResultText, resultText } from './card.ts';
import { Animal } from '../flock/shared.ts';
import { Card, type Course, Post, trialModule, UseIntent } from './shared.ts';

/** What other client modules get from ctx.use('trial'). */
export interface TrialClientApi {
  readonly courses: ReadonlyMap<string, Course>;
}

declare module '@flagstone-engine/client' {
  interface ClientModuleApis {
    trial: TrialClientApi;
  }
}

/** A painted show board: cream, dark green border, serif numerals (docs/art-and-audio.md). */
const CARD_STYLE = `
.trial-card { position: fixed; top: 8px; left: 50%; transform: translateX(-50%); pointer-events: none;
  background: #f4ecd2; color: #1f3324; border: 2px solid #24482f; border-radius: 4px; padding: 4px 12px;
  font: ${textSize(12)}/1.3 Georgia, 'Times New Roman', serif; text-align: center;
  box-sizing: border-box; width: max-content; max-width: min(${textSize(400)}, calc(100vw - 16px)); }
.trial-card[hidden] { display: none; }
.trial-card-row { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 18px; }
.trial-card-row b { display: block; white-space: nowrap; font-size: ${textSize(16)}; font-variant-numeric: tabular-nums; }
.trial-calm { width: 72px; height: 10px; margin: 6px 0 5px; border: 1px solid #24482f; border-radius: 3px; background: #ddd0a6; overflow: hidden; }
.trial-calm i { display: block; height: 100%; background: #4b8a4f; }
.trial-calm[data-low] i { background: #b5642a; }
/* On a touch screen the engine's row of window buttons is at the top. */
@media (pointer: coarse) { .trial-card { top: 50px; } }
/* A narrow page has no room beside the team list and the windows. The card then stands in the column at the left with
   them, one below the other, and clicks still go through it. A low one, as a phone on its side, has no room for that. */
@media (max-width: 900px) and (min-height: 600px) {
  [data-panel='trial:card'] { pointer-events: none; }
  .trial-card { position: static; transform: none; width: auto; padding: 4px 6px; }
  .trial-card-row { gap: 2px 10px; }
  .trial-card-row b { font-size: ${textSize(14)}; }
  /* The results have the same figures. */
  .trial-card[data-over] .trial-card-row { display: none; }
}
`;

/** At the side, so that the dog in the middle can still be seen on its way back to the ring. */
const RESULT_STYLE = `
.trial-result { position: fixed; top: 92px; right: 8px; pointer-events: none;
  background: #f4ecd2; color: #1f3324; border: 3px double #24482f; border-radius: 6px; padding: 10px 18px;
  font: ${textSize(12)}/1.5 Georgia, 'Times New Roman', serif; width: 290px; }
.trial-result[hidden] { display: none; }
.trial-result h2 { margin: 0 0 6px; font-size: ${textSize(16)}; text-align: center; }
.trial-result table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.trial-result td { padding: 0; }
.trial-result td + td { text-align: right; }
.trial-result tfoot td { border-top: 1px solid #24482f; font-size: ${textSize(16)}; font-weight: bold; }
.trial-result p { margin: 4px 0 0; text-align: center; }
.trial-rosette { font-size: ${textSize(14)}; font-weight: bold; }
.trial-rosette::before { content: ''; display: inline-block; width: 14px; height: 14px; margin-right: 7px;
  vertical-align: -2px; border-radius: 50%; border: 2px solid #1f3324; }
.trial-rosette[data-rosette='']::before { display: none; }
.trial-rosette[data-rosette='white']::before { background: #ffffff; }
.trial-rosette[data-rosette='blue']::before { background: #2f63c0; }
.trial-rosette[data-rosette='red']::before { background: #c0322f; }
/* In a narrow page the run card has more lines, and the results go below it, closer set so that they end above the chat. */
@media (max-width: 900px), (pointer: coarse) { .trial-result { top: 136px; padding: 6px 12px; line-height: 1.25; } }
@media (max-width: 900px) and (min-height: 600px) {
  [data-panel='trial:result'] { pointer-events: none; }
  .trial-result { position: static; width: auto; max-width: 280px; padding: 6px 8px; }
}
`;

/** From the end of a run to its results on the screen. */
const RESULT_AFTER_MS = 1500;

/** Below this the calm meter changes colour. */
const LOW_CALM = 50;

const element = <K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};

/** Fills the results board. */
function drawResult(box: HTMLElement, text: ResultText): void {
  const table = element('table');
  const row = (label: string, points: number): HTMLTableRowElement => {
    const tr = element('tr');
    // A true minus sign lines up with the figures.
    tr.append(element('td', label), element('td', String(points).replace('-', '\u2212')));
    return tr;
  };
  const body = element('tbody');
  body.append(...text.lines.map(([label, points]) => row(label, points)));
  const foot = element('tfoot');
  foot.append(row('Score', text.score));
  table.append(body, foot);
  const rosette = element('p', text.verdict);
  rosette.className = 'trial-rosette';
  rosette.dataset.rosette = text.rosette ?? '';
  box.replaceChildren(element('h2', text.title), table, rosette, element('p', text.marks));
}

/** What a refused use of a post tells the player. */
const REFUSALS: Readonly<Record<string, string>> = {
  no_post: 'Stand beside the post first.',
  not_leader: 'Only the team leader can start the run.',
  not_ready: 'The field is not ready yet.',
  not_in_ring: 'Every dog must be in the ring first.',
  running: 'The run has already started.',
  not_running: 'No run is on.',
  pen_empty: 'The pen is empty.',
  pen_shut: 'That pen is shut already.',
};

export const trial = defineClient(trialModule, (ctx): TrialClientApi => {
  /** The run card of the player's own dog; null off a course. */
  const ownCard = () => {
    const self = ctx.self();
    return self === null ? undefined : ctx.entity(self)?.get(Card)?.run;
  };
  const use = async (): Promise<void> => {
    // There is no post off a course, and the same key does other things there.
    if (!ownCard()) return;
    const answer = await ctx.send(UseIntent, {});
    const self = ctx.self();
    if (!answer.ok && self !== null) ctx.floatText(self, REFUSALS[answer.code] ?? answer.code, '#ffffff', 2000);
  };
  ctx.bind('KeyE', 'Use the post', () => void use());
  ctx.onEntityClick((id) => {
    if (ctx.entity(id)?.get(Post) === undefined) return false;
    void use();
    return true;
  });
  ctx.panel({
    id: 'trial:card',
    title: 'Run card',
    hud: true,
    mount(el) {
      const style = document.createElement('style');
      style.textContent = CARD_STYLE;
      const box = document.createElement('div');
      box.className = 'trial-card';
      box.hidden = true;
      const row = document.createElement('div');
      row.className = 'trial-card-row';
      const field = (label: string): HTMLElement => {
        const cell = document.createElement('div');
        const value = document.createElement('b');
        const under = document.createElement('span');
        under.textContent = label;
        cell.append(value, under);
        row.append(cell);
        return value;
      };
      const clock = field('Clock');
      // The second one is for a course with two pens (R26).
      const pens = [field('Penned'), field('Pen B')];
      const next = field('Next');
      const strays = field('Strays');
      const meter = document.createElement('div');
      meter.className = 'trial-calm';
      const fill = document.createElement('i');
      meter.append(fill);
      const calm = document.createElement('div');
      // The number says what the length and the colour of the meter do.
      const calmText = document.createElement('span');
      calm.append(meter, calmText);
      row.append(calm);
      const line = document.createElement('div');
      box.append(row, line);
      el.append(style, box);

      const show = (at: HTMLElement, text: string): void => {
        if (at.textContent !== text) at.textContent = text;
      };
      ctx.onFrame(() => {
        const card = ownCard();
        box.hidden = !card;
        if (!card) return;
        const self = ctx.self();
        const at = self === null ? undefined : ctx.entity(self)?.position;
        const seesFlock = ctx.entities().some((entity) => entity.get(Animal) !== undefined);
        const text = cardText(card, ctx.clock(), at && { x: at.x, y: at.y, seesFlock });
        show(clock, text.clock);
        for (const [i, value] of pens.entries()) {
          const pen = text.penned[i];
          const cell = value.parentElement;
          const label = value.nextElementSibling;
          if (cell !== null) cell.hidden = pen === undefined;
          if (pen === undefined || !(label instanceof HTMLElement)) continue;
          show(value, pen.value);
          show(label, pen.label);
        }
        show(next, text.next);
        show(strays, text.strays);
        fill.style.width = `${card.calm}%`;
        show(calmText, `Calm ${card.calm}`);
        meter.toggleAttribute('data-low', card.calm < LOW_CALM);
        show(line, text.line);
        box.toggleAttribute('data-over', card.phase === 'over');
      });
      return undefined;
    },
  });
  ctx.panel({
    id: 'trial:result',
    title: 'Result',
    hud: true,
    mount(el) {
      const style = document.createElement('style');
      style.textContent = RESULT_STYLE;
      const box = document.createElement('div');
      box.className = 'trial-result';
      box.hidden = true;
      el.append(style, box);
      let shown = '';
      let since: number | null = null;
      ctx.onFrame((now) => {
        const card = ownCard();
        const text = card ? resultText(card) : null;
        since = text === null ? null : (since ?? now);
        // The pen shuts in plain view before the board covers it.
        if (since !== null && now - since < RESULT_AFTER_MS) return;
        const next = JSON.stringify(text);
        if (next === shown) return;
        shown = next;
        box.hidden = text === null;
        if (text !== null) drawResult(box, text);
      });
      return undefined;
    },
  });
  return { courses: ctx.content('courses') };
});
