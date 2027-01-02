import type { ClientContext, PanelHandle } from '@flagstone-engine/client';
import { TEAM_CLASSES } from '../trial/shared.ts';
import { bestTexts, boardRows, leaderRows } from './board.ts';
import { BOARD_STYLE, element, fillTable } from './board-style.ts';
import { CLASS_NAMES } from './kennel.ts';
import { BoardsRead, type CourseBoards, type showModule } from './shared.ts';

const STYLE = `
.show-boards { min-width: 420px; max-height: min(70vh, calc(100vh - 180px)); overflow-y: auto; }
/* Three classes side by side are wider than the engine's column in the middle. */
.show-boards:has(.show-classes) { width: min(720px, calc(100vw - 72px)); }
.show-classes { display: flex; gap: 18px; }
.show-classes section { flex: 1; }
.show-boards td.show-names { text-align: left; max-width: 190px; }
.show-boards tr.show-rival { font-style: italic; color: #8a3b1f; }
.show-boards section + section h3 { margin-top: 0; }
.show-boards section p + p { margin-top: 2px; }
.show-leaders td, .show-leaders th { text-align: left; padding-right: 14px; }
.show-leaders + h3 { margin-top: 12px; }
/* The classes go below each other where they don't fit side by side, as on a phone. */
@media (max-width: 820px) {
  .show-boards { min-width: 0; width: calc(100vw - 72px); }
  .show-classes { flex-direction: column; gap: 14px; }
  .show-leaders td, .show-leaders th { padding-right: 6px; }
}
`;

/** One course: the three classes side by side. */
function drawCourse(boards: CourseBoards): readonly Node[] {
  const row = element('div');
  row.className = 'show-classes';
  for (const c of TEAM_CLASSES) {
    const rows = boardRows(boards[c], boards.scarsdale);
    const table = fillTable(['Today', '', 'Score', 'Time'], rows.map((r) => [r.place, r.names, r.score, r.time]));
    for (const [i, tr] of [...table.tBodies[0]?.rows ?? []].entries()) {
      tr.cells[1]?.classList.add('show-names');
      tr.classList.toggle('show-rival', rows[i]?.rival === true);
    }
    const section = element('section');
    section.append(element('h3', CLASS_NAMES[c]), table, ...bestTexts(boards[c]).map((text) => element('p', text)));
    row.append(section);
  }
  return [element('h3', boards.name), row];
}

/** The main board: who leads each class of each course. */
const drawLeaders = (all: readonly CourseBoards[]): readonly Node[] =>
  all.flatMap((boards) => {
    const table = fillTable(['Class', "Today's best", 'Season', 'Record'], leaderRows(boards));
    table.className = 'show-leaders';
    return [element('h3', `${boards.name} (Scarsdale: ${boards.scarsdale})`), table];
  });

/** The board panel, which a noticeboard opens. */
export function boardPanel(ctx: ClientContext<typeof showModule>): PanelHandle {
  let box: HTMLElement | undefined;
  const panel = ctx.panel({
    id: 'show:boards',
    title: 'Noticeboard',
    position: 'center',
    mount(el) {
      box = element('div');
      box.className = 'show-board show-boards';
      box.tabIndex = -1;
      el.append(element('style', BOARD_STYLE + STYLE), box);
      return undefined;
    },
  });
  ctx.on(BoardsRead, ({ course, boards }) => {
    const [only] = boards;
    box?.replaceChildren(...(course !== null && only !== undefined ? drawCourse(only) : drawLeaders(boards)));
    panel.open();
  });
  return panel;
}
