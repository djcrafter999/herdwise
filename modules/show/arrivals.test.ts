import type { EntityId } from '@flagstone-engine/schema';
import type { TestWorld } from '@flagstone-engine/testkit';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import steward from '../../content/lines/lines_steward.json' with { type: 'json' };
import { type Bot, finishRun, onTheField, putAt, runOf, startNursery, startRun, team } from '../trial/field.ts';

const SHOWGROUND = 'herdwise:showground';
const TARN_FELL = 'herdwise:tarn_fell';
const copyOf = (world: TestWorld, dog: Bot) => world.server.world.instanceOf(dog.self().id as EntityId);

scenario('R38: a new dog is sent back from Tarn Fell with a word from Mrs Garside, and let in once it has finished the Nursery', async (t) => {
  const world = await startNursery(t);
  const { dogs } = await runOf(world, ['gyp'], 5);
  const gyp = dogs[0];
  if (gyp === undefined) throw new Error('no dog');
  const walkOut = async (): Promise<void> => {
    const field = copyOf(world, gyp);
    if (field === undefined) throw new Error('no field');
    putAt(field, gyp, 2, 25);
    expect(await gyp.intent('core:moveTo', { x: 1, y: 25, floor: 0 })).toEqual({ ok: true });
    await gyp.waitFor(() => gyp.mapId() === SHOWGROUND, { what: 'the showground', timeoutTicks: 100 });
  };
  const toTarnFell = async (): Promise<void> => {
    const ground = copyOf(world, gyp);
    if (ground === undefined) throw new Error('no showground');
    putAt(ground, gyp, 53, 22);
    expect(await gyp.intent('core:moveTo', { x: 54, y: 22, floor: 0 })).toEqual({ ok: true });
    await world.advance({ seconds: 1 });
  };
  // Five sheep are one too few.
  await walkOut();
  await toTarnFell();
  expect(gyp.mapId()).toBe(SHOWGROUND);
  expect(gyp.self()).toMatchObject({ x: 28, y: 35 });
  const said = gyp.events().filter((e) => e.name === 'chat:line').map((e) => (e.data as { text: string }).text);
  const words = steward.lines.filter((line) => line.when === 'sent_back').map((line) => `Mrs Garside: ${line.text}`);
  expect(words).toContain(said.at(-1));

  const field = await onTheField(world, gyp);
  putAt(field, gyp, 5, 24);
  expect(await gyp.intent('trial:use', {})).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(await gyp.intent('trial:use', {})).toEqual({ ok: true });
  await gyp.waitFor(() => world.server.modules.use('trial').run(field)?.phase === 'running', { what: 'the run', timeoutTicks: 100 });
  await finishRun(world, field, gyp, 6);
  await world.advance({ ticks: 2 });
  await walkOut();
  await toTarnFell();
  expect(gyp.mapId()).toBe(TARN_FELL);
});

/** Two dogs in a team on Tarn Fell, the leader at the post. */
async function pair(t: Parameters<Parameters<typeof scenario>[1]>[0]) {
  const world = await startNursery(t);
  const [gyp, moss] = await team(world, ['gyp', 'moss']);
  const copy = await onTheField(world, gyp, 'tarnFell');
  const trial = world.server.modules.use('trial');
  return { world, gyp, moss, copy, run: () => trial.run(copy) };
}

scenario('R39: a member that arrives during a run joins it as a dog, and a run goes on when one logs out', async (t) => {
  const { world, gyp, moss, copy, run } = await pair(t);
  await startRun(world, gyp, 'tarnFell');
  expect(run()?.dogs).toBe(1);
  expect(await onTheField(world, moss, 'tarnFell')).toBe(copy);
  await world.advance({ ticks: 2 });
  expect(run()?.dogs).toBe(2);
  // It is no prisoner of the ring.
  expect(await moss.moveTo(10, 42)).toEqual({ ok: true });

  moss.close();
  await world.advance({ seconds: 11 });
  expect(world.server.players().map((p) => p.name)).toEqual(['gyp']);
  expect(run()?.phase).toBe('running');
  await finishRun(world, copy, gyp, 6, 'tarnFell');
  expect(run()?.result).toMatchObject({ penned: 6, dogs: 2, class: 'brace' });
});

scenario('R39: a dog back within 10 seconds is still in its team, on its copy and where it stood', async (t) => {
  const { world, gyp, moss, copy } = await pair(t);
  await onTheField(world, moss, 'tarnFell');
  await startRun(world, gyp, 'tarnFell');
  expect(await moss.moveTo(12, 42)).toEqual({ ok: true });
  moss.close();
  await world.advance({ seconds: 8 });
  const again = await world.bot('moss');
  await world.advance({ ticks: 2 });
  expect(copyOf(world, again)).toBe(copy);
  expect(again.self()).toMatchObject({ x: 12, y: 42 });
  expect(world.server.modules.use('parties').together(again.self().id as EntityId, gyp.self().id as EntityId)).toBe(true);
});

scenario('R39: a dog back later is on the same copy while that runs, without a team; once it is gone it gets a fresh one with a full flock', async (t) => {
  const { world, gyp, moss, copy, run } = await pair(t);
  await onTheField(world, moss, 'tarnFell');
  const nell = await world.bot('nell');
  expect(await gyp.intent('parties:invite', { name: 'nell' })).toEqual({ ok: true });
  expect(await nell.intent('parties:answer', { entity: gyp.self().id, accept: true })).toEqual({ ok: true });
  await startRun(world, gyp, 'tarnFell');
  expect(await moss.moveTo(12, 42)).toEqual({ ok: true });
  moss.close();
  await world.advance({ seconds: 15 });
  const again = await world.bot('moss');
  await world.advance({ ticks: 2 });
  expect(copyOf(world, again)).toBe(copy);
  expect(run()?.phase).toBe('running');
  expect(world.server.modules.use('parties').partyOf(again.self().id as EntityId)).toBeUndefined();
  // It has no say in when that team runs again.
  await finishRun(world, copy, gyp, 6, 'tarnFell');
  putAt(copy, again, 5, 42);
  expect(await again.intent('trial:use', {})).toMatchObject({ ok: false, code: 'not_leader' });

  // Everyone goes, and the empty copy is released after five minutes.
  putAt(copy, again, 30, 30);
  for (const dog of [gyp, again]) dog.close();
  await world.advance({ seconds: 315 });
  expect(world.server.world.instances.list()).not.toContain(copy);
  const last = await world.bot('moss');
  await world.advance({ ticks: 2 });
  const fresh = copyOf(world, last);
  if (fresh === undefined) throw new Error('no copy');
  expect(fresh.mapId).toBe(TARN_FELL);
  expect(fresh).not.toBe(copy);
  expect(world.server.modules.use('flock').animals(fresh)).toHaveLength(12);
  await startRun(world, last, 'tarnFell');
}, 60_000);
