import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import goat from '../../content/stock/goat.json' with { type: 'json' };
import { putAt } from '../trial/field.ts';
import { field } from './field.ts';
import { Animal } from './shared.ts';

const BEAT = 4;
const SECOND = 20;

/** A goat and three dogs, the first of which walks 2 tiles behind it until it has dug in. */
async function dugIn(t: Parameters<typeof field>[0]) {
  const row = `#${'.'.repeat(40)}#`;
  const f = await field(t, ['#'.repeat(42), row, `#D.D.......S${'.'.repeat(29)}#`, `#D${'.'.repeat(39)}#`, row, '#'.repeat(42)], goat);
  const [id] = f.sheep as [EntityId];
  const status = () => f.instance.entities.get(id, Animal)?.status;
  const [far, near, third] = f.dogs as [(typeof f.dogs)[number], (typeof f.dogs)[number], (typeof f.dogs)[number]];
  const press = (): void => putAt(f.instance, near, (f.at(id).x ?? 0) - 2, f.at(id).y ?? 0);
  const start = f.world.tick;
  press();
  while (status() !== 'dug_in' && f.world.tick - start < 10 * SECOND) {
    await f.world.advance({ ticks: 1 });
    press();
  }
  return { ...f, id, status, far, near, third, took: f.world.tick - start };
}

scenario('R24: a goat that one dog presses for 3 seconds stands still for 4, and moves at once when a second dog comes within 3 tiles', async (t) => {
  const f = await dugIn(t);
  expect(f.status()).toBe('dug_in');
  expect(f.took).toBeGreaterThanOrEqual(3 * SECOND);
  expect(f.took).toBeLessThanOrEqual(3 * SECOND + 2 * BEAT);
  // Its last step may still be on the way.
  await f.world.advance({ ticks: BEAT });
  const at = f.at(f.id);
  const alarm = f.alarm(f.id);
  putAt(f.instance, f.near, (at.x ?? 0) - 1, at.y ?? 0);
  await f.world.advance({ ticks: 4 * SECOND - 2 * BEAT });
  expect(f.at(f.id)).toEqual(at);
  expect(f.alarm(f.id)).toBeLessThan(Math.max(1, alarm));
  await f.world.advance({ ticks: 4 * BEAT });
  expect(f.status()).toBeNull();
  expect(f.at(f.id)).not.toEqual(at);
});

scenario('R24: a second dog within 3 tiles moves a goat that has dug in at once', async (t) => {
  const f = await dugIn(t);
  await f.world.advance({ ticks: BEAT });
  const at = f.at(f.id) as { x: number; y: number };
  putAt(f.instance, f.third, at.x - 4, at.y);
  await f.world.advance({ ticks: 2 * BEAT });
  expect([f.status(), f.at(f.id)]).toEqual(['dug_in', at]);
  putAt(f.instance, f.third, at.x - 2, at.y + 1);
  await f.world.advance({ ticks: 4 * BEAT });
  expect(f.status()).toBeNull();
  expect(f.at(f.id)).not.toEqual(at);
});

scenario('R24, R10: a bark ends the dig-in', async (t) => {
  const f = await dugIn(t);
  await f.world.advance({ ticks: BEAT });
  const at = f.at(f.id) as { x: number; y: number };
  putAt(f.instance, f.far, at.x - 6, at.y);
  expect(await f.far.intent('flock:bark', {})).toEqual({ ok: true });
  await f.world.advance({ ticks: 3 * BEAT });
  expect(f.status()).toBeNull();
  expect(f.at(f.id).x).toBeGreaterThan(at.x);
});

scenario('R24: a goat at alarm 40 makes for a crag tile 4 tiles away over open ground, and a calm one does not', async (t) => {
  const f = await field(t, ['#################', '#D.......#......#', '#........#......#', '#...S...c#......#', '#........#......#', '#........########', '#################'], goat);
  const [id] = f.sheep as [EntityId];
  await f.world.advance({ seconds: 2 });
  expect(f.at(id)).toEqual({ x: 4, y: 3 });
  // Alarm falls by 3 a beat, so it is kept up while the goat walks.
  for (let beats = 0; beats < 12; beats++) {
    f.flock.setAlarm(f.instance, id, 40);
    await f.world.advance({ ticks: BEAT });
  }
  expect(f.at(id)).toEqual({ x: 8, y: 3 });
});
