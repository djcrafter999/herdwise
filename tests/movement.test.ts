import { fileURLToPath } from 'node:url';
import { type Direction, Movement } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';

const game = fileURLToPath(new URL('..', import.meta.url));

scenario('smoke: a dog logs in and takes a step', async (t) => {
  const world = await t.startGame(game);
  const dog = await world.bot('gyp');
  expect(dog.mapId()).toBe('herdwise:showground');
  const { x, y } = dog.self();
  expect(await dog.moveTo(x + 1, y)).toEqual({ ok: true });
  expect(dog.self()).toMatchObject({ x: x + 1, y });
});

scenario('R1: a dog takes 4 ticks per tile, straight and diagonal', async (t) => {
  const world = await t.startGame(game);
  const dog = await world.bot('gyp');
  const steps: readonly [Direction, number, number][] = [
    ['east', 1, 0],
    ['south', 0, 1],
    ['southeast', 1, 1],
    ['northwest', -1, -1],
  ];
  for (const [dir, dx, dy] of steps) {
    const from = { x: dog.self().x, y: dog.self().y };
    expect(await dog.intent('core:step', { dir })).toEqual({ ok: true });
    await dog.waitFor(() => dog.self().get(Movement)?.step != null, { what: `the step ${dir}` });
    const step = dog.self().get(Movement)?.step;
    const to = { x: from.x + dx, y: from.y + dy };
    expect(step).toMatchObject({ from, to, ticks: 4 });
    await dog.waitFor(() => dog.self().x === to.x && dog.self().y === to.y, { what: `the end of ${dir}` });
    // The clock agrees with the plan: the step ends 4 ticks after it began.
    expect(world.tick - (step?.startTick ?? 0)).toBe(4);
  }
});
