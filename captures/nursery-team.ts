import { fileURLToPath } from 'node:url';
import type { CaptureContext } from '@flagstone-engine/cli';
import { openProject } from '@flagstone-engine/server';
import { TileGrid } from '@flagstone-engine/sim';
import { Animal } from '../modules/flock/shared.ts';
import type { Seen } from '../modules/trial/drive.ts';
import type { Vector } from '../modules/flock/think.ts';
import { nurseryDrovers } from '../modules/trial/drovers.ts';
import { Card } from '../modules/trial/shared.ts';

/**
 * Takes the browser player and two bots to the Nursery Field as one team and
 * starts the run. The player and the bot moss work the flock; nell looks on.
 */
export async function nurseryTeam(c: CaptureContext, { chatScrolls = false } = {}) {
  const { project } = await openProject(fileURLToPath(new URL('..', import.meta.url)));
  const map = project?.maps.get('herdwise:nursery_field' as never);
  if (!project || map === undefined) throw new Error('no Nursery Field');
  const drovers = nurseryDrovers(new TileGrid(project, map));

  // One team, led by the bot.
  const moss = await c.bot('moss');
  // A bot sees 16 tiles. This one only looks, from the far corner, so that no stray is out of sight.
  const nell = await c.bot('nell');
  await moss.intent('parties:invite', { name: nell.name });
  await c.waitFor(() => nell.find(moss.name) !== undefined, { message: 'The lookout does not see the leader.' });
  await nell.intent('parties:answer', { entity: moss.self().id, accept: true });
  await moss.intent('parties:invite', { name: c.player.name });
  await c.waitFor(async () => (await c.player.panel('parties:invites')) !== null, { message: 'No invitation came.' });
  // The eighth stop of Tab is the button "Join", or the ninth once the chat has enough lines to scroll. Space and Enter are the game's own keys (issue 92).
  for (let i = 0; i < (chatScrolls ? 9 : 8); i++) await c.player.press('Tab');
  await c.player.press('NumpadEnter');
  await c.waitFor(async () => (await c.player.panel('parties:invites')) === null, { message: 'The player did not join.' });
  await c.player.walkTo(36, 36);
  await c.player.click(36, 38);
  await moss.moveTo(36, 38);
  await nell.moveTo(36, 38);
  await c.waitFor(() => moss.mapId() === 'herdwise:nursery_field' && moss.find(c.player.name) !== undefined, {
    message: 'The team is not on one field.',
  });
  await c.waitFor(() => nell.mapId() === moss.mapId(), { message: 'The lookout is not on the field.' });
  await nell.moveTo(2, 23);
  await c.player.walkTo(4, 26);
  await moss.moveTo(5, 24);
  const start = await moss.intent('trial:use', {});
  c.expect(start.ok, `The run did not start: ${JSON.stringify(start)}`);
  const card = () => moss.self().get(Card)?.run ?? undefined;
  await c.waitFor(() => card()?.phase === 'running', { message: 'The clock did not start.' });
  void nell.moveTo(2, 2);

  /** Where each animal was last seen. */
  const flock = new Map<number, Seen>();
  const look = (): void => {
    for (const seen of [...nell.entities(), ...moss.entities()]) {
      const animal = seen.get(Animal);
      if (animal !== undefined) flock.set(seen.id, { id: seen.id, x: seen.x, y: seen.y, gait: animal.gait, dug: animal.status === 'dug_in', other: false });
    }
  };
  /** A click can miss while the view scrolls. The next turn clicks again. */
  const step = (to: Vector): Promise<void> => c.player.click(to.x, to.y).catch(() => undefined);
  const turn = async (): Promise<void> => {
    look();
    const me = await c.player.at();
    const self = moss.self();
    const mate = { x: self.x, y: self.y };
    // Go and find the flock first.
    const [to, mates] =
      flock.size === card()?.total
        ? drovers.next([me, mate], [...flock.values()], 1)
        : [
            { x: 14, y: 20 },
            { x: 17, y: 20 },
          ];
    await Promise.all([
      to.x === me.x && to.y === me.y ? undefined : step(to),
      moss.intent('core:moveTo', { ...mates, floor: 0 }),
      c.wait(200),
    ]);
  };
  const penned = (): number => card()?.penned ?? 0;
  const until = async (done: () => boolean): Promise<void> => {
    while (!done() && card()?.phase === 'running') await turn();
  };
  return { moss, flock, card, penned, until };
}

/**
 * Both dogs keep at it until the flock is in the pen, and moss shuts it. They
 * wait 12 seconds for the last ones once `enough` are in.
 */
export async function penTheFlock(
  c: CaptureContext,
  { moss, card, penned, until }: Awaited<ReturnType<typeof nurseryTeam>>,
  enough = 10,
): Promise<void> {
  let since: number | null = null;
  await until(() => {
    if (penned() < enough) since = null;
    else since ??= Date.now();
    return penned() >= 12 || (since !== null && Date.now() - since > 12_000);
  });
  c.expect(penned() >= enough, `only ${penned()} of 12 sheep are in the pen`);
  // Both go to the pen, the player to where the view shows it.
  await Promise.all([moss.moveTo(31, 24), c.admin(`teleport ${c.player.name} 30 22`)]);
  await c.wait(400);
  await moss.intent('trial:use', {});
  await c.wait(2000);
  c.expect(card()?.phase === 'over', 'the pen did not close');
}
