import { capture } from '@flagstone-engine/cli';
import { nurseryTeam, penTheFlock } from './nursery-team.ts';

/**
 * A new dog's first visit, from the arrival gate to a rosette on its card and
 * its name on the board: past Mrs Garside and Wilf, through a Nursery run with
 * a team-mate and back. Saves the clips 1-arrive.gif, 2-pen.gif and
 * 3-home.gif, and arrival.png, wilf.png, over.png, card.png and board.png.
 * Takes about three minutes:
 *
 *   npx flagstone capture captures/first-visit.ts --as fly --size 1280x960 --timeout-ms 400000
 */
export const firstVisit = capture(async (c) => {
  await c.wait(1500);
  await c.shot('arrival');
  c.record({ fps: 5 });
  await c.player.walkTo(27, 35);
  await c.player.press('e');
  await c.wait(2000);
  await c.player.walkTo(33, 35);
  for (let i = 0; i < 2; i++) {
    await c.player.press('e');
    await c.wait(1800);
  }
  await c.shot('wilf');
  await c.stop('1-arrive');

  const team = await nurseryTeam(c, { chatScrolls: true });
  const { penned, until } = team;
  await until(() => penned() >= 4);
  c.record({ fps: 3 });
  // Seven are enough for a white rosette. This is a dog's first run.
  await penTheFlock(c, team, 7);
  await c.wait(1500);
  await c.shot('over');
  await c.stop('2-pen');
  c.expect(team.card()?.result?.rosette, 'the run earned no rosette');

  c.record({ fps: 5 });
  await c.player.press('k');
  await c.wait(1500);
  await c.shot('card');
  await c.player.press('k');
  // The way out is by the ring.
  await c.admin(`teleport ${c.player.name} 3 25`);
  await c.wait(800);
  await c.player.click(1, 25);
  await c.waitFor(async () => (await c.player.at()).x > 30, { message: 'The player did not get back to the showground.' });
  await c.wait(800);
  await c.player.walkTo(37, 35);
  await c.player.press('e');
  await c.wait(1500);
  await c.shot('board');
  await c.wait(1500);
  await c.stop('3-home');
});
