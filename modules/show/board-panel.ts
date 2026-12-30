import type { ClientContext, PanelHandle } from '@flagstone-engine/client';
import { TEAM_CLASSES } from '../trial/shared.ts';
import { bestTexts, boardRows, cupText, leaderRows, shieldRows } from './board.ts';
import { BOARD_STYLE, element, fillTable } from './board-style.ts';
import { CLASS_NAMES } from './kennel.ts';
import { BoardsRead, type CourseBoards, type SeasonNews, type showModule } from './shared.ts';

const STYLE = `
.show-boards { min-width: 420px; max-height: 70vh; overflow-y: auto; }
.show-classes { display: flex; gap: 22px; }
.show-classes section { flex: 1; min-width: 200px; }
.show-boards td.show-names { text-align: left; max-width: 190px; padding-right: 8px; }
.show-boards tr.show-rival { font-style: italic; color: #8a3b1f; }
.show-boards section + section h3 { margin-top: 0; }
.show-boards section p + p { margin-top: 2px; }
.show-leaders td, .show-leaders th { text-align: left; padding-right: 14px; }
.show-leaders + h3 { margin-top: 12px; }
.show-tabs { display: flex; gap: 6px; margin-bottom: 10px; }
.show-tabs button { font: inherit; color: inherit; background: none; border: 1px solid #24482f; border-radius: 3px; padding: 3px 12px; cursor: pointer; }
.show-tabs button[aria-pressed='true'] { background: #24482f; color: #f4ecd2; }
.show-tabs button:focus-visible { outline: 2px solid #8a3b1f; outline-offset: 2px; }
.show-standings { margin-top: 10px; }
.show-standings td:nth-child(2), .show-standings th:nth-child(2) { text-align: left; }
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

/** The season: the day, and who has the most show points. */
function drawSeason({ season, day, days, standings, own, cup }: SeasonNews): readonly Node[] {
  const table = fillTable(['', 'Handler', 'Show points'], standings.map(({ name, points }, i) => [String(i + 1), name, String(points)]));
  table.className = 'show-standings';
  const yours = own === null ? 'You have no show points yet.' : `You are in place ${own.place} with ${own.points}.`;
  return [
    element('h3', `Season ${season}, day ${day} of ${days}`),
    element('p', cupText(cup)),
    standings.length > 0 ? table : element('p', 'Nobody has show points yet.'),
    element('p', `${yours} Points are posted at the day's end.`),
  ];
}

/** The Shield, which has the best three of each season. */
function drawShield({ shield }: SeasonNews, first: string): readonly Node[] {
  const table = fillTable(['', 'Handlers'], shieldRows(shield, first));
  table.className = 'show-leaders';
  return [element('h3', 'The Tarn Fell Shield'), table, element('p', "The three with the most show points are engraved at the season's end.")];
}

/** The board panel, which a noticeboard opens. The main board has tabs. */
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
  const drawTabs = (pages: readonly (readonly [name: string, draw: () => readonly Node[]])[], open = 0): void => {
    const bar = element('div');
    bar.className = 'show-tabs';
    for (const [i, [name]] of pages.entries()) {
      const tab = element('button', name);
      tab.type = 'button';
      tab.setAttribute('aria-pressed', String(i === open));
      tab.addEventListener('click', () => {
        drawTabs(pages, i);
        // The tabs are new ones: the keyboard stays where it was.
        box?.querySelectorAll('button')[i]?.focus();
      });
      bar.append(tab);
    }
    box?.replaceChildren(bar, ...(pages[open]?.[1]() ?? []));
  };
  ctx.on(BoardsRead, ({ course, boards, news }) => {
    const [only] = boards;
    if (course !== null && only !== undefined) box?.replaceChildren(...drawCourse(only));
    else if (news !== null) drawTabs([['Courses', () => drawLeaders(boards)], ['Season', () => drawSeason(news)], ['The Shield', () => drawShield(news, ctx.config.shield.first)]], ['courses', 'season', 'shield'].indexOf(news.page));
    panel.open();
  });
  return panel;
}
