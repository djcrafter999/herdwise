import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { Animal } from '../flock/shared.ts';
import { driveHome, onTheClock, shutPen } from './bots.ts';
import { championsClassDrovers } from './drovers.ts';
import { startNursery } from './field.ts';

scenario('Three dogs bring Clegg and his twelve ewes down the Champions Class to the pen and earn a rosette', async (t) => {
  const world = await startNursery(t);
  const { dogs, copy } = await onTheClock(world, ['gyp', 'moss', 'nell'], 'championsClass');
  const trial = world.server.modules.use('trial');
  const animals = world.server.modules.use('flock').animals(copy);
  expect(animals).toHaveLength(13);
  const clegg = animals.filter((id) => copy.entities.get(id, Animal)?.stock === 'herdwise:ram') as [EntityId];
  expect(clegg).toHaveLength(1);
  await driveHome(world, copy, dogs, championsClassDrovers(copy.grid));
  // He left his knoll, and no single dog could have made him.
  expect(copy.entities.get(clegg[0], Position)?.y).toBeGreaterThan(15);
  // The one that is farthest down: the others stand behind it on the narrow bridge.
  const last = dogs.reduce((a, b) => (b.self().y > a.self().y ? b : a));
  await shutPen(last, [[30, 43], [31, 43], [30, 44], [32, 43]]);
  const result = trial.run(copy)?.result;
  expect(result).toMatchObject({ reason: 'pen', total: 13 });
  expect(result?.penned).toBeGreaterThanOrEqual(7);
  expect(['white', 'blue', 'red']).toContain(result?.rosette);
}, 180_000);
