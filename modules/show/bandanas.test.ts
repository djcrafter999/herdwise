import { Sprite } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { type Bot, finishRun, onTheField, putAt, startNursery, startRun, team } from '../trial/field.ts';

const FIVE = ['gyp', 'moss', 'nell', 'fly', 'cap'] as const;
const COLOURS = ['red', 'blue', 'green', 'yellow', 'white'].map((colour) => `herdwise:dog_${colour}`);
const wears = (dog: Bot): string | undefined => dog.self().get(Sprite)?.spriteId;

scenario('R42: five dogs in a team wear five bandanas in the order they joined, and a dog without a team wears red', async (t) => {
  const world = await startNursery(t);
  const dogs = await team(world, FIVE);
  const sixth = await world.bot('jess');
  await world.advance({ ticks: 2 });
  expect(dogs.map(wears)).toEqual(COLOURS);
  expect(wears(sixth)).toBe(COLOURS[0]);
  // The others see the same colour.
  expect(sixth.entities().find((e) => e.id === dogs[3].self().id)?.get(Sprite)?.spriteId).toBe(COLOURS[3]);

  // One that leaves is red again; the others keep theirs, and the next to join gets the free one.
  expect(await dogs[1].intent('parties:leave', {})).toEqual({ ok: true });
  expect(await dogs[0].intent('parties:promote', { entity: dogs[4].self().id })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(dogs.map(wears)).toEqual([COLOURS[0], COLOURS[0], ...COLOURS.slice(2)]);
  expect(await dogs[4].intent('parties:invite', { name: 'jess' })).toEqual({ ok: true });
  expect(await sixth.intent('parties:answer', { entity: dogs[4].self().id, accept: true })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(wears(sixth)).toBe(COLOURS[1]);
});

scenario('R42: a dog keeps its bandana on a course and while it crouches, and is red after its team is gone', async (t) => {
  const world = await startNursery(t);
  const [gyp, moss] = await team(world, ['gyp', 'moss']);
  await onTheField(world, moss);
  await world.advance({ ticks: 2 });
  expect(await moss.intent('flock:crouch', { down: true })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(moss.self().get(Sprite)).toMatchObject({ spriteId: COLOURS[1], animation: 'crouch' });

  world.restart();
  const again = await world.bot('moss');
  await world.advance({ ticks: 2 });
  expect(again.self().get(Sprite)).toMatchObject({ spriteId: COLOURS[0], animation: 'idle' });
  expect(gyp).toBeDefined();
});

scenario('R29: a run that three dogs start and two of them leave is a Pack run', async (t) => {
  const world = await startNursery(t);
  const dogs = await team(world, ['gyp', 'moss', 'nell']);
  const copy = await onTheField(world, dogs[0]);
  for (const [i, dog] of dogs.slice(1).entries()) {
    await onTheField(world, dog);
    putAt(copy, dog, 2 + i, 27);
  }
  await startRun(world, dogs[0]);
  for (const dog of dogs.slice(1)) {
    putAt(copy, dog, 2, 25);
    expect(await dog.intent('core:moveTo', { x: 1, y: 25, floor: 0 })).toEqual({ ok: true });
    await dog.waitFor(() => dog.mapId() === 'herdwise:showground', { what: 'the showground', timeoutTicks: 100 });
  }
  await finishRun(world, copy, dogs[0], 6);
  const trial = world.server.modules.use('trial');
  expect(trial.run(copy)?.result).toMatchObject({ dogs: 3, class: 'pack' });

  // The next run on the same copy, by one dog, is a Lone Dog's.
  putAt(copy, dogs[0], 5, 24);
  expect(await dogs[0].intent('trial:use', {})).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  const { length } = dogs[0].events();
  expect(await dogs[0].intent('trial:use', {})).toEqual({ ok: true });
  await dogs[0].waitFor(() => dogs[0].events().slice(length).some((e) => e.name === 'trial:started'), { what: 'the bell', timeoutTicks: 100 });
  await finishRun(world, copy, dogs[0], 6);
  expect(trial.run(copy)?.result).toMatchObject({ dogs: 1, class: 'lone' });
});
