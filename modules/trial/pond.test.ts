import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { finishRun, onTheField, putAt, startNursery, startRun, team } from './field.ts';

scenario('R23: a result counts the steps of a goose into the pond, and not those of a dog', async (t) => {
  const world = await startNursery(t);
  const [dog] = await team(world, ['gyp']);
  const copy = await onTheField(world, dog, 'beckSide');
  const flock = world.server.modules.use('flock');
  const trial = world.server.modules.use('trial');
  const splashes = (id: EntityId): number =>
    dog.events().filter((e) => e.name === 'flock:splashed' && (e.data as { entity: number }).entity === id).length;

  // One goose, far from the pond, and a dog that swims in it.
  flock.clear(copy);
  flock.spawn(copy, 'herdwise:goose', { x: 8, y: 21, floor: 0 });
  await startRun(world, dog, 'beckSide');
  putAt(copy, dog, 48, 14);
  expect(await dog.moveTo(48, 16)).toEqual({ ok: true });
  expect(splashes(dog.self().id as EntityId)).toBeGreaterThan(0);
  await finishRun(world, copy, dog, 1, 'beckSide');
  expect(trial.run(copy)?.result).toMatchObject({ penned: 1, dipped: 0 });

  // The same again, with the goose beside the water and the dog behind it.
  putAt(copy, dog, 5, 34);
  expect(await dog.intent('trial:use', {})).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  flock.clear(copy);
  const goose = flock.spawn(copy, 'herdwise:goose', { x: 48, y: 22, floor: 0 }) as EntityId;
  expect(await dog.intent('trial:use', {})).toEqual({ ok: true });
  await world.advance({ seconds: 4 });
  expect(trial.run(copy)?.phase).toBe('running');
  putAt(copy, dog, 48, 24);
  await dog.waitFor(() => splashes(goose) > 0, { what: 'the goose in the pond', timeoutTicks: 300 });
  await finishRun(world, copy, dog, 1, 'beckSide');
  expect(trial.run(copy)?.result?.dipped).toBeGreaterThan(0);
});
