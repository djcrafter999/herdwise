import { defineClient } from '@flagstone-engine/client';
import { cardText } from './card.ts';
import { Card, Post, trialModule, UseIntent } from './shared.ts';

/** A painted show board: cream, dark green border, serif numerals (docs/art-and-audio.md). */
const CARD_STYLE = `
.trial-card { position: fixed; top: 8px; left: 50%; transform: translateX(-50%); pointer-events: none;
  background: #f4ecd2; color: #1f3324; border: 2px solid #24482f; border-radius: 4px; padding: 4px 12px;
  font: 13px/1.3 Georgia, 'Times New Roman', serif; text-align: center; max-width: 340px; }
.trial-card[hidden] { display: none; }
.trial-card-row { display: flex; justify-content: center; gap: 18px; }
.trial-card-row b { display: block; font-size: 18px; font-variant-numeric: tabular-nums; }
`;

/** What a refused use of a post tells the player. */
const REFUSALS: Readonly<Record<string, string>> = {
  no_post: 'Stand beside the post first.',
  not_leader: 'Only the team leader can start the run.',
  not_in_ring: 'Every dog must be in the ring first.',
  running: 'The run has already started.',
  not_running: 'No run is on.',
  pen_empty: 'The pen is empty.',
};

export const trial = defineClient(trialModule, (ctx) => {
  const use = async (): Promise<void> => {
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
        cell.append(value, label);
        row.append(cell);
        return value;
      };
      const clock = field('Clock');
      const penned = field('Penned');
      const next = field('Next');
      const line = document.createElement('div');
      box.append(row, line);
      el.append(style, box);

      const show = (at: HTMLElement, text: string): void => {
        if (at.textContent !== text) at.textContent = text;
      };
      ctx.onFrame(() => {
        const self = ctx.self();
        const card = self === null ? undefined : ctx.entity(self)?.get(Card)?.run;
        box.hidden = !card;
        if (!card) return;
        const text = cardText(card, ctx.clock());
        show(clock, text.clock);
        show(penned, text.penned);
        show(next, text.next);
        show(line, text.line);
      });
      return undefined;
    },
  });
  return {};
});
