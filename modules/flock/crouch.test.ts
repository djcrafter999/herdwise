import type { EntityId } from '@flagstone-engine/schema';
import { Sprite } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { putAt, startNursery } from '../trial/field.ts';
import { field } from './field.ts';
import { Animal } from './shared.ts';

const BEAT = 4;

scenario('R12: a sheep 4 tiles from a crouched dog stands still, and its alarm falls by 4 a beat', async (t) => {
  const f = await field(t, ['################', '#D...S.........#', '################']);
  const [dog] = f.dogs;
  const [sheep] = f.sheep as [EntityId];
  expect(await dog?.intent('flock:crouch', {})).toEqual({ ok: true });
  f.flock.setAlarm(f.instance, sheep, 100);
  await f.world.advance({ ticks: 2 * BEAT });
  const from = f.at(sheep);
  const before = f.alarm(sheep);
  // It is bolting, and stands all the same.
  expect(f.instance.entities.get(sheep, Animal)).toMatchObject({ gait: 'bolt', status: 'held' });
  await f.world.advance({ ticks: 5 * BEAT });
  expect(f.alarm(sheep)).toBe(before - 20);
  await f.world.advance({ ticks: 50 * BEAT });
  expect(f.at(sheep)).toEqual(from);
  expect(f.alarm(sheep)).toBe(0);
});

scenario('R12: a held sheep moves when a second, standing dog comes within 5 tiles', async (t) => {
  const f = await field(t, ['################', '#..............#', '#D..S.....D....#', '#..............#', '################']);
  const [crouched, standing] = f.dogs;
  const [sheep] = f.sheep as [EntityId];
  expect(await crouched?.intent('flock:crouch', { down: true })).toEqual({ ok: true });
  await f.world.advance({ ticks: 10 * BEAT });
  const from = f.at(sheep);
  expect(f.instance.entities.get(sheep, Animal)?.status).toBe('held');
  if (standing === undefined) throw new Error('no second dog');
  // Three tiles east of the sheep: it goes west, toward the crouched dog.
  putAt(f.instance, standing, (from.x ?? 0) + 3, 2);
  await f.world.advance({ ticks: 4 * BEAT });
  expect(f.at(sheep).x).toBeLessThan(from.x ?? 0);
  expect(f.instance.entities.get(sheep, Animal)?.status).toBe(null);
});

scenario('R12: a crouched dog holds nothing farther than 5 tiles or behind a wall', async (t) => {
  for (const [row, status] of [
    ['#D....S#', 'held'],
    ['#D.....S#', null],
    ['#D#S#', null],
  ] as const) {
    const wall = '#'.repeat(row.length);
    const f = await field(t, [wall, row, wall]);
    expect(await f.dogs[0]?.intent('flock:crouch', {})).toEqual({ ok: true });
    await f.world.advance({ ticks: 2 * BEAT });
    expect(f.instance.entities.get(f.sheep[0] as EntityId, Animal)?.status, row).toBe(status);
  }
});

scenario('R13: a step is refused while crouched and stands the dog up; pressure returns 400 ms later', async (t) => {
  const f = await field(t, ['#######', '#.D.S##', '#######']);
  const [dog] = f.dogs;
  const [sheep] = f.sheep as [EntityId];
  const sprite = () => f.instance.entities.get(dog?.self().id as EntityId, Sprite)?.animation;
  expect(await dog?.intent('flock:crouch', {})).toEqual({ ok: true });
  expect(sprite()).toBe('crouch');
  await f.world.advance({ ticks: 5 * BEAT });
  expect(f.alarm(sheep)).toBe(0);
  const from = dog?.self().x;
  expect(await dog?.intent('core:step', { dir: 'west' })).toMatchObject({ ok: false, code: 'crouched' });
  const up = f.world.tick;
  expect(sprite()).toBe('idle');
  expect(dog?.self().x).toBe(from);
  // Two tiles off, a standing dog would add 3 on every beat. For 2 beats it adds nothing.
  while (f.world.tick < up + 2 * BEAT - 1) {
    expect(f.alarm(sheep)).toBe(0);
    await f.world.advance({ ticks: 1 });
  }
  expect(f.alarm(sheep)).toBe(0);
  await f.world.advance({ ticks: BEAT + 2 });
  expect(f.alarm(sheep)).toBeGreaterThan(0);
  // And it can walk again.
  expect(await dog?.intent('core:step', { dir: 'west' })).toEqual({ ok: true });
});

scenario('Crouching stops a walk, a second press stands up, and there is no crouching without a flock', async (t) => {
  const f = await field(t, ['####################', '#D................S#', '####################']);
  const [dog] = f.dogs;
  expect(await dog?.intent('core:moveTo', { x: 12, y: 1, floor: 0 })).toEqual({ ok: true });
  await f.world.advance({ ticks: 10 });
  expect(await dog?.intent('flock:crouch', {})).toEqual({ ok: true });
  await f.world.advance({ ticks: 5 });
  const x = dog?.self().x ?? 0;
  expect(x).toBeLessThan(8);
  await f.world.advance({ ticks: 40 });
  expect(dog?.self().x).toBe(x);
  expect(await dog?.intent('flock:crouch', {})).toEqual({ ok: true });
  expect(await dog?.intent('core:step', { dir: 'east' })).toEqual({ ok: true });

  const world = await startNursery(t);
  const gyp = await world.bot('gyp');
  expect(await gyp.intent('flock:crouch', {})).toMatchObject({ ok: false, code: 'no_flock' });
});
