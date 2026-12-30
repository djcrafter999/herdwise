import { defineClient } from '@flagstone-engine/client';
import { boardPanel } from './board-panel.ts';
import { cardPanel } from './card-panel.ts';
import { Folk, Noticeboard, ReadIntent, showModule, TalkIntent } from './shared.ts';

export const show = defineClient(showModule, (ctx) => {
  const card = cardPanel(ctx);
  const boards = boardPanel(ctx);
  // Both stand in the middle of the screen, and one above the other they run off it. The one just opened stays.
  let last: 'card' | 'boards' | null = null;
  ctx.onFrame(() => {
    if (card.isOpen && boards.isOpen) (last === 'card' ? card : boards).close();
    const open = card.isOpen ? 'card' : boards.isOpen ? 'boards' : null;
    // The one just opened takes the keyboard, so that Page Down scrolls it.
    if (open !== null && open !== last) (open === 'card' ? card : boards).element.querySelector<HTMLElement>('.show-board')?.focus();
    last = open;
  });
  // ENGINE-GAP: https://github.com/djcrafter999/herdwise/issues/130. Remove both when the engine's windows do this.
  ctx.bind('Escape', 'Close the card or the boards', () => {
    card.close();
    boards.close();
  });

  /** Speaks to one of the show folk or reads a noticeboard. False for anything else. */
  const use = (id: number): boolean => {
    const entity = ctx.entity(id);
    const isFolk = entity?.get(Folk) !== undefined;
    if (!isFolk && entity?.get(Noticeboard) === undefined) return false;
    void ctx.send(isFolk ? TalkIntent : ReadIntent, { entity: id }).then((answer) => {
      const self = ctx.self();
      if (!answer.ok && self !== null) ctx.floatText(self, 'Go a little closer first.', '#ffffff', 2000);
    });
    return true;
  };
  ctx.onEntityClick(use);
  // E uses what the dog stands beside, and shuts the boards again.
  ctx.bind('KeyE', 'Talk or read', () => {
    if (boards.isOpen) {
      boards.close();
      return;
    }
    const self = ctx.self();
    const at = self === null ? undefined : ctx.entity(self)?.position;
    if (at === undefined) return;
    const beside = [...ctx.entities()].flatMap(({ id, position }) => {
      if (position === undefined || position.floor !== at.floor || id === self) return [];
      const [dx, dy] = [Math.abs(position.x - at.x), Math.abs(position.y - at.y)];
      return Math.max(dx, dy) <= 1 ? [{ id, far: dx + dy }] : [];
    });
    // What is straight in front comes before what is at a corner.
    for (const { id } of beside.sort((a, b) => a.far - b.far)) if (use(id)) return;
  });
  return {};
});
