import type { ClientContext, PanelHandle } from '@flagstone-engine/client';
import { TEAM_CLASSES } from '../trial/shared.ts';
import { BOARD_STYLE, element, fillTable, rosetteDot } from './board-style.ts';
import { CLASS_NAMES, kennelText } from './kennel.ts';
import { KennelCard, type showModule } from './shared.ts';

const STYLE = `
.show-card { width: min(640px, calc(100vw - 72px)); max-height: min(75vh, calc(100vh - 180px)); overflow-y: auto; }
.show-card td + td { white-space: nowrap; }
.show-card ul { list-style: none; margin: 8px 0 0; padding: 0; columns: 2; column-gap: 20px; }
.show-card li { break-inside: avoid; padding-left: 22px; text-indent: -22px; opacity: 0.8; }
.show-card li::before { content: '\\2610'; display: inline-block; width: 22px; text-indent: 0; }
.show-card li[data-earned] { opacity: 1; }
.show-card li[data-earned]::before { content: '\\2611'; }
/* Half a phone's width holds two or three words a line. */
@media (max-width: 760px) { .show-card ul { columns: 1; } }
`;

/** The kennel card, opened with K: the best of each course and class, and everything there is to earn. */
export function cardPanel(ctx: ClientContext<typeof showModule>): PanelHandle {
  return ctx.panel({
    id: 'show:card',
    title: 'Kennel card',
    key: 'KeyK',
    position: 'center',
    mount(el) {
      const style = element('style', BOARD_STYLE + STYLE);
      const box = element('div');
      box.className = 'show-board show-card';
      box.tabIndex = -1;
      el.append(style, box);
      let shown: unknown;
      ctx.onFrame(() => {
        const self = ctx.self();
        const card = self === null ? undefined : ctx.entity(self)?.get(KennelCard);
        if (card === undefined || card === shown) return;
        shown = card;
        const text = kennelText(card, ctx.use('trial').courses, ctx.content('card_entries'));
        const table = fillTable(
          ['', ...TEAM_CLASSES.map((c) => CLASS_NAMES[c])],
          text.courses.map(({ name, bests }) => [
            name,
            ...bests.map(({ score, rosette }) => {
              const cell = element('span');
              if (rosette !== null) cell.append(rosetteDot(rosette));
              cell.append(score);
              return cell;
            }),
          ]),
        );
        const list = element('ul');
        for (const { name, description, earned } of text.entries) {
          const item = element('li');
          item.toggleAttribute('data-earned', earned);
          item.append(element('b', name), `: ${description}`);
          list.append(item);
        }
        box.replaceChildren(table, list, element('p', `Show points: ${text.points}`));
      });
      return undefined;
    },
  });
}
