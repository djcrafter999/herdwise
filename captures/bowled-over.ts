import { capture } from '@flagstone-engine/cli';

/**
 * R25 in the real client: Clegg bowls the player over, who holds a walking key all the while. The dog keeps its
 * tile until it gets up, and walks by itself then. The view must not twitch in the GIF: a script can't see that. Saves bowled-over.gif and bowled-over.png.
 */
export const bowledOver = capture(async (c) => {
  // A team-mate, who is told what happens on the course.
  const moss = await c.bot('moss');
  await c.admin(`teleport ${c.player.name} 10 28`);
  await c.admin('teleport moss 13 27');
  await c.wait(1000);
  await moss.intent('parties:invite', { name: c.player.name });
  await c.wait(500);
  for (let i = 0; i < 8; i++) await c.player.press('Tab');
  await c.player.press('NumpadEnter');
  await c.wait(500);
  // Moss leads the team, so it starts the run. The bell rings for 3 seconds.
  for (const [name, x] of [[c.player.name, 4], ['moss', 5]] as const) {
    await c.admin(`show:grant ${name} herdwise:class_nursery`);
    await c.admin(`teleport ${name} ${x} 4 0 herdwise:champions_class`);
  }
  await c.wait(1000);
  const started = await moss.intent('trial:use', {});
  c.expect(started.ok, 'moss could not start the run');
  // And the sheep leave the tile in front of him.
  await c.wait(7000);
  // Near enough to be told, too far to press the flock.
  await c.admin('teleport moss 18 6');
  const isBowled = (): boolean => moss.events().some((e) => e.name === 'flock:bowledOver');
  await c.admin(`teleport ${c.player.name} 27 6`);
  c.record({ fps: 10 });
  await c.wait(400);
  // A bark so close is charged at once.
  await c.player.press('Space');
  await c.waitFor(isBowled, { timeoutMs: 5000, message: 'Clegg did not bowl the dog over.' });
  await c.wait(300);
  const lies = await c.player.at();
  const held = c.player.hold('a', 4500);
  const seen: string[] = [];
  for (let i = 0; i < 8; i++) {
    await c.wait(250);
    const { x, y } = await c.player.at();
    seen.push(`${x},${y}`);
    if (i === 2) await c.shot('bowled-over');
  }
  c.expect(seen.every((tile) => tile === `${lies.x},${lies.y}`), `the dog stirred: ${seen.join(' | ')}`);
  await held;
  await c.stop('bowled-over');
  const up = await c.player.at();
  c.expect(up.x < lies.x, `the held key did not walk again: ${lies.x},${lies.y} to ${up.x},${up.y}`);
});
