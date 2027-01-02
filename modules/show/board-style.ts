import { textSize } from '@flagstone-engine/client';
import type { Rosette } from '../trial/shared.ts';

/** The look of a painted show board, for the kennel card and the boards (docs/art-and-audio.md). */
export const BOARD_STYLE = `
.show-board { background: #f4ecd2; color: #1f3324; border: 3px double #24482f; border-radius: 4px; padding: 10px 14px;
  font: ${textSize(12)}/1.45 Georgia, 'Times New Roman', serif; }
.show-board h3 { margin: 0 0 4px; font-size: ${textSize(14)}; }
.show-board p { margin: 8px 0 0; }
.show-board table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.show-board th { font-weight: normal; font-style: italic; text-align: right; border-bottom: 1px solid #24482f; }
.show-board td { padding: 2px 0; text-align: right; }
.show-board th + th, .show-board td + td { padding-left: 5px; }
.show-board th:first-child, .show-board td:first-child { text-align: left; }
.show-rosette { display: inline-block; width: ${textSize(13)}; height: ${textSize(13)}; margin-right: 5px; border-radius: 50%; border: 2px solid #1f3324;
  font: bold ${textSize(10)}/${textSize(13)} system-ui, sans-serif; text-align: center; vertical-align: 1px; color: #ffffff; }
.show-rosette[data-rosette='white'] { background: #ffffff; color: #1f3324; }
.show-rosette[data-rosette='blue'] { background: #2f63c0; }
.show-rosette[data-rosette='red'] { background: #c0322f; }
`;

export const element = <K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};

/** A rosette's colour, with its first letter for those who can't tell the colours apart. */
export function rosetteDot(rosette: Rosette): HTMLElement {
  const dot = element('i', rosette.charAt(0).toUpperCase());
  dot.className = 'show-rosette';
  dot.dataset.rosette = rosette;
  dot.title = `${rosette} rosette`;
  return dot;
}

/** A table with a head and rows of cells. */
export function fillTable(head: readonly string[], rows: readonly (readonly (string | Node)[])[]): HTMLTableElement {
  const table = element('table');
  const top = element('tr');
  top.append(...head.map((text) => element('th', text)));
  const thead = element('thead');
  thead.append(top);
  const body = element('tbody');
  for (const row of rows) {
    const tr = element('tr');
    for (const cell of row) {
      const td = element('td');
      td.append(cell);
      tr.append(td);
    }
    body.append(tr);
  }
  table.append(thead, body);
  return table;
}
