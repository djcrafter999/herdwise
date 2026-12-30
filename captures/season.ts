import { capture } from '@flagstone-engine/cli';

/**
 * A show day and then a season ending, on a database made by captures/season-scores.ts: with 3 days ended the Cup comes home,
 * with 2 it stays in Scarsdale. Saves the clips day.gif and ending.gif, and boards.png, standings.png, card.png, new-day.png,
 * ending.png, after.png and shield.png.
 *
 *   node captures/season-scores.ts data/season.db 3
 *   npx flagstone dev --db data/season.db --no-watch
 *   npx flagstone capture captures/season.ts --url http://127.0.0.1:3000 --as bracken --size 1100x700
 */
export const season = capture(async (c) => {
  const { player } = c;
  /** Reads one of the three parts of the main board. */
  const read = async (x: number, heading: string, shot: string): Promise<void> => {
    await c.admin(`teleport ${player.name} ${x} 18`);
    await c.wait(700);
    await player.press('e');
    await c.waitFor(async () => (await player.panel('show:boards'))?.includes(heading) === true, { message: `The board does not show ${heading}.` });
    await c.wait(400);
    await c.shot(shot);
    await player.press('e');
    await c.wait(300);
  };
  await c.admin(`teleport ${player.name} 26 18`);
  await c.wait(2500);
  await read(26, "Today's best", 'boards');

  c.record({ fps: 4 });
  await c.wait(1000);
  await c.admin('show:day-end');
  await c.wait(8000);
  await c.shot('new-day');
  await c.stop('day');
  await read(28, 'Show points', 'standings');
  await player.press('k');
  await c.wait(700);
  await c.shot('card');
  await player.press('k');

  c.record({ fps: 3 });
  await c.wait(1000);
  await c.admin('show:season-end');
  await c.wait(32_000);
  await c.shot('ending');
  await c.stop('ending');
  await read(30, 'The Tarn Fell Shield', 'shield');
  await read(28, 'This season so far', 'after');
});
