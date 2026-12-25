import { capture } from '@flagstone-engine/cli';

const NAMES = ['gyp', 'moss', 'nell', 'fly', 'cap', 'tess', 'ben', 'meg'];

/** Eight dogs stand all round the one that arrived first, and it walks out. Saves arrival-gate.gif. */
export const arrivalGate = capture(async (c) => {
  const { x, y } = await c.player.at();
  const beside = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => ({ x: x + dx, y: y + dy }))).filter((at) => at.x !== x || at.y !== y);
  for (const [i, name] of NAMES.entries()) {
    await c.bot(name);
    const at = beside[i];
    if (at !== undefined) await c.admin(`teleport ${name} ${at.x} ${at.y}`);
  }
  await c.wait(1000);
  c.record();
  await c.wait(800);
  await c.player.walkTo(x, y - 5);
  await c.wait(800);
  await c.stop('arrival-gate');
});
