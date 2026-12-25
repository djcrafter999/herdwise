import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { Animal, Reach } from '../flock/shared.ts';
import { putAt, startNursery } from '../trial/field.ts';
import { EMPTY_CARD } from './kennel.ts';

/** The tiles inside the fence (map-scripts/world.ts). */
const INSIDE = { left: 4, top: 24, right: 15, bottom: 33 };

scenario('R41: dog commands work only in the paddock, whose ducks stay inside it and never score', async (t) => {
  const world = await startNursery(t);
  const gyp = await world.bot('gyp');
  const id = gyp.self().id as EntityId;
  const ground = world.server.world.instanceOf(id);
  if (ground === undefined) throw new Error('no showground');
  const { flock, show, trial } = {
    flock: world.server.modules.use('flock'),
    show: world.server.modules.use('show'),
    trial: world.server.modules.use('trial'),
  };
  const ducks = flock.animals(ground);
  expect(ducks.map((duck) => ground.entities.get(duck, Animal)?.stock)).toEqual(Array(5).fill('herdwise:duck'));
  const places = () => ducks.map((duck) => ground.entities.get(duck, Position)).map((at) => ({ x: at?.x ?? 0, y: at?.y ?? 0 }));
  const reach = () => ground.entities.get(id, Reach)?.tiles;

  // By the tea tent.
  putAt(ground, gyp, 22, 34);
  for (const name of ['flock:bark', 'flock:crouch']) expect(await gyp.intent(name, {})).toMatchObject({ ok: false, code: 'not_here' });
  expect(reach()).toBe(0);
  // In at the gate, on foot.
  putAt(ground, gyp, 17, 28);
  expect(await gyp.moveTo(15, 28)).toEqual({ ok: true });
  expect(reach()).toBe(3);

  // Beside a duck, for a bark that it hears.
  const before = places();
  const [first] = before;
  if (first === undefined) throw new Error('no duck');
  putAt(ground, gyp, first.x === INSIDE.left ? first.x + 1 : first.x - 1, first.y);
  expect(await gyp.intent('flock:bark', {})).toEqual({ ok: true });
  await world.advance({ seconds: 2 });
  expect(places()).not.toEqual(before);

  // A minute of running about after them, from one duck to the next, barking when there is breath.
  const seen = new Set<string>();
  for (let i = 0; i < 120; i++) {
    const at = places()[i % 5];
    if (at !== undefined) putAt(ground, gyp, Math.min(INSIDE.right, at.x + 2), at.y);
    await gyp.intent('flock:bark', {});
    await world.advance({ ticks: 10 });
    for (const { x, y } of places()) {
      seen.add(`${x},${y}`);
      expect(x >= INSIDE.left && x <= INSIDE.right && y >= INSIDE.top && y <= INSIDE.bottom, `a duck at ${x},${y}`).toBe(true);
    }
  }
  expect(seen.size).toBeGreaterThan(20);
  expect(flock.animals(ground)).toEqual(ducks);
  expect(trial.run(ground)).toBeUndefined();
  expect(show.card(id)).toEqual(EMPTY_CARD);
});
