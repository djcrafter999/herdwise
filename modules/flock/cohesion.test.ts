import { type ScenarioContext, scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { field } from './field.ts';
import { centre, distance } from './think.ts';

/** How far the last sheep on the map is from the middle of the others. */
async function strayDistance(t: ScenarioContext, rows: readonly string[], stray: (at: { x: number; y: number }) => boolean) {
  const f = await field(t, rows);
  const where = () => f.sheep.map((id) => ({ x: f.at(id).x ?? 0, y: f.at(id).y ?? 0 }));
  const index = where().findIndex(stray);
  return {
    world: f.world,
    distance: () => {
      const all = where();
      const [self] = all.splice(index, 1);
      const middle = centre(all);
      if (self === undefined || middle === null) throw new Error('no flock');
      return distance(self, middle);
    },
  };
}

// The dog of each field sits in a room of its own, where it presses nobody.

scenario('R5: a sheep left 6 tiles from the flock walks back to within 2 tiles', async (t) => {
  const f = await strayDistance(
    t,
    ['################', '#..........#####', '#.S....SS..#D###', '#......SS..#####', '#..........#####', '################'],
    (at) => at.x === 2,
  );
  expect(f.distance()).toBeGreaterThan(5);
  await f.world.advance({ ticks: 120 });
  expect(f.distance()).toBeLessThanOrEqual(2);
});

scenario('R5: a sheep on the far side of a wall finds the gap to rejoin', async (t) => {
  const f = await strayDistance(
    t,
    [
      '################',
      '#...#......#####',
      '#...#......#D###',
      '#..S#.SS...#####',
      '#...#.SS...#####',
      '#...#......#####',
      '#..........#####',
      '################',
    ],
    (at) => at.x === 3,
  );
  await f.world.advance({ ticks: 240 });
  expect(f.distance()).toBeLessThanOrEqual(2);
});

scenario('R5: a flock left alone settles', async (t) => {
  const f = await field(t, [
    '################',
    '#.S...S....#####',
    '#...S...S..#D###',
    '#.S...S....#####',
    '#...S...S..#####',
    '#.S...S...S#####',
    '################',
  ]);
  await f.world.advance({ ticks: 600 });
  const settled = f.sheep.map((id) => f.at(id));
  await f.world.advance({ ticks: 200 });
  expect(f.sheep.map((id) => f.at(id))).toEqual(settled);
});

scenario('R6: an animal whose best tile is a wall, a portal or taken picks the next best', async (t) => {
  // The dog pushes due east, and the way east is closed. The engine lets
  // nobody cut a corner past a wall or another entity, so the sheep slips
  // north or south there. Past a portal it may take the diagonal.
  for (const [block, x] of [
    ['#', 4],
    ['S', 4],
    ['P', 5],
  ] as const) {
    const f = await field(t, ['#########', '#.......#', `#.D.S${block}..#`, '#.......#', '#########']);
    await f.world.advance({ ticks: 10 });
    const at = f.at(f.sheep[0]);
    expect(at.x, block).toBe(x);
    expect([1, 3], block).toContain(at.y);
  }
});

scenario('R6: an animal with a total under 1.5 stays', async (t) => {
  // 5 tiles off the push weighs 1, and 4 tiles off it weighs 2.
  const stays = await field(t, ['############', '#D....S....#', '############']);
  await stays.world.advance({ ticks: 100 });
  expect(stays.at(stays.sheep[0])).toEqual({ x: 6, y: 1 });
  const moves = await field(t, ['############', '#D...S.....#', '############']);
  await moves.world.advance({ ticks: 100 });
  expect(moves.at(moves.sheep[0])).toEqual({ x: 7, y: 1 });
});
