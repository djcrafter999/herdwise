import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { at, BEAT, drive, onTheClock, shutPen } from './bots.ts';
import { beckSideDrovers } from './drovers.ts';
import { onTheField, putAt, startNursery, startRun, team } from './field.ts';

scenario('14 geese go through the 1-tile gate on Beck Side in file, and never stop for more than 3 seconds', async (t) => {
  const world = await startNursery(t);
  const [dog] = await team(world, ['gyp']);
  const copy = await onTheField(world, dog, 'beckSide');
  const flock = world.server.modules.use('flock');
  flock.clear(copy);
  // On their way, two abreast, in the last stretch of the lane: gate 1 is at (35, 24).
  const tiles = [26, 27, 28, 29, 30, 31, 32].flatMap((x) => [24, 25].map((y) => ({ x, y, floor: 0 })));
  const geese = tiles.map((tile) => flock.spawn(copy, 'herdwise:goose', tile) as EntityId);
  await startRun(world, dog, 'beckSide');
  putAt(copy, dog, 22, 24);
  const passed = (): number => dog.events().filter((e) => e.name === 'trial:gatePassed').length;
  const ticks: number[] = [];
  for (let beats = 0; beats < 60 * 5 && passed() < 14; beats++) {
    // One dog walks 3 tiles behind the last goose, and drops back to 5 while one is about to bolt.
    const last = at(copy, geese).reduce((a, b) => (b.x < a.x ? b : a));
    const uneasy = geese.some((goose) => (flock.alarm(copy, goose) ?? 0) >= 50);
    void dog.intent('core:moveTo', { x: Math.min(last.x - (uneasy ? 5 : 3), 34), y: last.x < 35 ? last.y : 24, floor: 0 });
    await world.advance({ ticks: BEAT });
    while (ticks.length < passed()) ticks.push(world.tick);
  }
  expect(ticks).toHaveLength(14);
  const waits = ticks.slice(1).map((tick, i) => tick - (ticks[i] ?? 0));
  expect(Math.max(...waits)).toBeLessThanOrEqual(copy.ticksFor(3000));
});

scenario('Two dogs drive the geese of Beck Side from the yard to the pen and earn a rosette', async (t) => {
  const world = await startNursery(t);
  const { dogs, copy } = await onTheClock(world, ['gyp', 'moss'], 'beckSide');
  const trial = world.server.modules.use('trial');
  const drovers = beckSideDrovers(copy.grid);
  expect(world.server.modules.use('flock').animals(copy)).toHaveLength(14);
  const left = (): number => (trial.run(copy)?.until ?? copy.tick) - copy.tick;
  // With 15 seconds left, those that are in will have to do.
  while (trial.run(copy)?.phase === 'running' && trial.penned(copy) < 14 && !(trial.penned(copy) > 0 && left() < copy.ticksFor(15_000)))
    await drive(world, copy, dogs, drovers);
  await shutPen(dogs[0], [[53, 33], [53, 32], [52, 32], [51, 32]]);
  const result = trial.run(copy)?.result;
  expect(result?.penned).toBeGreaterThanOrEqual(7);
  expect(['white', 'blue', 'red']).toContain(result?.rosette);
}, 180_000);

scenario('Dogs can walk all of Beck Side, through the ford', async (t) => {
  const world = await startNursery(t);
  const [dog] = await team(world, ['gyp']);
  const copy = await onTheField(world, dog, 'beckSide');
  world.server.modules.use('flock').clear(copy);
  await startRun(world, dog, 'beckSide');
  for (const [x, y] of [[8, 12], [23, 20], [41, 24], [48, 17], [52, 37]] as const) expect(await dog.moveTo(x, y)).toEqual({ ok: true });
  expect(copy.entities.get(dog.self().id as EntityId, Position)).toMatchObject({ x: 52, y: 37 });
});
