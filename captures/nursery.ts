import { capture } from '@flagstone-engine/cli';
import { nurseryTeam, penTheFlock } from './nursery-team.ts';

/**
 * Two dogs pen the Nursery flock in the real client: the browser player and
 * one bot. Saves gate.gif, pen.gif and over.png. Takes about three minutes:
 *
 *   npx flagstone capture captures/nursery.ts --size 1280x960 --timeout-ms 400000
 */
export const nursery = capture(async (c) => {
  const team = await nurseryTeam(c);
  const { flock, penned, until } = team;
  await until(() => [...flock.values()].some((animal) => animal.y >= 13));
  c.record({ fps: 5 });
  await until(() => [...flock.values()].filter((animal) => animal.y > 15).length >= 10);
  await c.stop('gate');
  await until(() => penned() >= 9);
  c.record({ fps: 5 });
  await penTheFlock(c, team);
  await c.stop('pen');
  await c.shot('over');
});
