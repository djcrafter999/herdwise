import type { EntityId } from '@flagstone-engine/schema';
import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { startNursery, team } from '../trial/field.ts';
import { shieldRows } from './board.ts';
import { endRun } from './field.ts';

const NURSERY = 'herdwise:nursery_field';
const shield = (world: TestWorld) => world.server.modules.use('show').shield();

scenario("The three handlers with the most show points are engraved in order at the season's end, ties by the earlier best score", async (t) => {
  const world = await startNursery(t);
  // Four lone dogs. Nell and Moss end with the same points; Moss made his best score first.
  const [gyp] = await team(world, ['gyp']);
  const [nell] = await team(world, ['nell']);
  const [moss] = await team(world, ['moss']);
  const [roy] = await team(world, ['roy']);
  await endRun(world, [moss], { course: NURSERY, score: 500 });
  await world.advance({ seconds: 2 });
  await endRun(world, [nell], { course: 'herdwise:tarn_fell', score: 500 });
  await endRun(world, [gyp], { course: NURSERY, score: 800 });
  await endRun(world, [gyp], { course: 'herdwise:beck_side', score: 800 });
  await endRun(world, [roy], { course: NURSERY, score: 490, penned: 1 });
  // Gyp 3 + 5 + 2 + 5, Moss 1 + 3, Nell 1 + 5. Roy 1.
  world.command('show:day-end');
  await endRun(world, [moss], { course: NURSERY, score: 400, penned: 1 });
  await endRun(world, [nell], { course: NURSERY, score: 300, penned: 1 });
  // Moss 5, Nell 3: 9 each.
  world.command('show:season-end');
  expect(shield(world)).toEqual([{ season: 1, names: ['gyp', 'moss', 'nell'] }]);
  const has = (dog: typeof gyp): boolean =>
    world.server.modules.use('show').card(dog.self().id as EntityId).entries.includes('herdwise:feat_shield');
  expect([gyp, moss, nell, roy].map(has)).toEqual([true, true, true, false]);

  // A season in which nobody ran leaves the Shield as it is.
  world.command('show:season-end');
  world.restart();
  expect(shield(world)).toHaveLength(1);
});

scenario("The Shield keeps ten seasons and Gyp's line", async (t) => {
  const world = await startNursery(t);
  const [gyp] = await team(world, ['gyp']);
  expect(shieldRows(shield(world), 'Gyp, W. Dobson')).toEqual([['', 'Gyp, W. Dobson']]);
  for (let i = 0; i < 11; i++) {
    await endRun(world, [gyp], { course: NURSERY, score: 500 });
    world.command('show:season-end');
  }
  expect(shield(world).map(({ season }) => season)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const rows = shieldRows(shield(world), 'Gyp, W. Dobson');
  expect(rows).toHaveLength(11);
  expect(rows[0]).toEqual(['Season 11', 'gyp']);
  expect(rows.at(-1)).toEqual(['', 'Gyp, W. Dobson']);
});
