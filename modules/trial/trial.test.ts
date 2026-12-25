import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { onTheField, putAt, startNursery, startRun, team } from './field.ts';

scenario('R30: a run starts only for the leader, beside the post, with every dog in the ring', async (t) => {
  const world = await startNursery(t);
  const [gyp, moss] = await team(world, ['gyp', 'moss']);
  await onTheField(world, gyp);
  const copy = await onTheField(world, moss);
  const run = () => world.server.modules.use('trial').run(copy)?.phase;

  // Away from the post.
  expect(await gyp.moveTo(2, 28)).toEqual({ ok: true });
  expect(await gyp.intent('trial:use', {})).toMatchObject({ ok: false, code: 'no_post' });
  // Not the leader.
  expect(await moss.moveTo(5, 24)).toEqual({ ok: true });
  expect(await moss.intent('trial:use', {})).toMatchObject({ ok: false, code: 'not_leader' });
  expect(await moss.moveTo(3, 24)).toEqual({ ok: true });
  expect(await gyp.moveTo(5, 24)).toEqual({ ok: true });
  // A member outside the ring.
  putAt(copy, moss, 12, 20);
  expect(await gyp.intent('trial:use', {})).toMatchObject({ ok: false, code: 'not_in_ring' });
  expect(run()).toBe('waiting');
  // All in the ring.
  putAt(copy, moss, 3, 24);
  expect(await gyp.intent('trial:use', {})).toEqual({ ok: true });
  expect(run()).toBe('bell');
  expect(await gyp.intent('trial:use', {})).toMatchObject({ ok: false, code: 'running' });
});

scenario('R30: the ring keeps dogs in until 3 seconds after the bell', async (t) => {
  const world = await startNursery(t);
  const [gyp] = await team(world, ['gyp']);
  const copy = await onTheField(world, gyp);
  // Nobody has rung the bell: the mouth is shut.
  expect(await gyp.moveTo(7, 24)).toEqual({ ok: true });
  expect(await gyp.intent('core:step', { dir: 'east' })).toMatchObject({ ok: false, code: 'blocked' });
  expect(await gyp.moveTo(7, 23)).toEqual({ ok: true });
  expect(await gyp.intent('trial:use', {})).toEqual({ ok: true });
  await world.advance({ ticks: 1 });
  expect(gyp.events().some((e) => e.name === 'trial:bell')).toBe(true);
  expect(await gyp.moveTo(7, 24)).toEqual({ ok: true });
  expect(await gyp.intent('core:step', { dir: 'east' })).toMatchObject({ ok: false, code: 'blocked' });

  const until = world.server.modules.use('trial').run(copy)?.until ?? 0;
  await world.advance({ ticks: until - world.tick - 2 });
  expect(copy.grid.blocksMove(8, 24, 0)).toBe(true);
  await world.advance({ ticks: 3 });
  expect(copy.grid.blocksMove(8, 24, 0)).toBe(false);
  expect(gyp.events().some((e) => e.name === 'trial:started')).toBe(true);
  expect(await gyp.moveTo(10, 24)).toEqual({ ok: true });
});

scenario('R17: the clock ends the run at 240 seconds, with nothing left for a time bonus', async (t) => {
  const world = await startNursery(t);
  const [gyp] = await team(world, ['gyp']);
  const copy = await onTheField(world, gyp);
  await startRun(world, gyp);
  const run = () => world.server.modules.use('trial').run(copy);
  const began = world.tick;
  expect(run()?.phase).toBe('running');
  // Within a tick or two of 240 s at 20 ticks a second.
  const minute = () => gyp.events().filter((e) => e.name === 'trial:minuteLeft').length;
  await world.advance({ ticks: 3595 });
  expect(minute()).toBe(0);
  await world.advance({ ticks: 10 });
  expect(minute()).toBe(1);
  await world.advance({ ticks: 1185 });
  expect(run()?.phase).toBe('running');
  await gyp.waitFor(() => run()?.phase === 'over', { what: 'the end', timeoutTicks: 20 });
  expect(world.tick - began).toBeGreaterThanOrEqual(4798);
  expect(world.tick - began).toBeLessThanOrEqual(4802);
  expect(run()?.result).toEqual({
    course: 'herdwise:nursery_field',
    reason: 'time',
    secondsLeft: 0,
    penned: 0,
    wrong: 0,
    total: 12,
    strays: 0,
    lost: 0,
    gatePoints: 0,
    penPoints: 0,
    timePoints: 0,
    calm: 100,
    strayPoints: 0,
    wrongPoints: 0,
    score: 100,
    rosette: null,
    dogs: 1,
    class: 'lone',
    barks: 0,
    bowled: 0,
    dipped: 0,
  });
  await world.advance({ ticks: 1 });
  expect(gyp.events().find((e) => e.name === 'trial:ended')?.data).toMatchObject({ reason: 'time', secondsLeft: 0 });
});
