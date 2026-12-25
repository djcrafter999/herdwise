import { Emitters } from '@flagstone-engine/particles/shared';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { onTheField, startNursery, startRun, team } from '../trial/field.ts';

scenario('A flock that bolts bleats at most 3 times a second, and raises dust until it walks again', async (t) => {
  const world = await startNursery(t);
  const [gyp] = await team(world, ['gyp']);
  const copy = await onTheField(world, gyp);
  await startRun(world, gyp);
  const flock = world.server.modules.use('flock');
  const animals = flock.animals(copy);
  const bleats = () => gyp.events().filter((e) => e.name === 'flock:bleated').length;
  const dusty = () => animals.filter((id) => copy.entities.get(id, Emitters)?.ids.includes('herdwise:dust')).length;
  expect(dusty()).toBe(0);
  for (const id of animals) flock.setAlarm(copy, id, 95);
  await world.advance({ ticks: 6 });
  expect(bleats()).toBe(1);
  expect(dusty()).toBe(12);
  for (const id of animals) flock.setAlarm(copy, id, 0);
  await world.advance({ ticks: 6 });
  expect(dusty()).toBe(0);
});
