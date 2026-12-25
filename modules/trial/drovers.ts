import { hasLineOfSight, type TileGrid } from '@flagstone-engine/sim';
import goose from '../../content/stock/goose.json' with { type: 'json' };
import sheep from '../../content/stock/sheep.json' with { type: 'json' };
import { FlockConfigSchema } from '../flock/shared.ts';
import { Drovers, type Ground, type Habits, type Rules } from './drive.ts';

/** Two drovers for a course. Its posts and the way out are no ground for them. */
function droversOn(grid: TileGrid, course: Pick<Ground, 'pen' | 'inPen' | 'isPond'>, posts: readonly string[], habits: Habits, stock: Rules['stock'] = sheep): Drovers {
  const keepOff = new Set(posts);
  return new Drovers(
    {
      width: grid.width,
      height: grid.height,
      ...course,
      blocked: (x, y) => grid.blocksMove(x, y, 0) || keepOff.has(`${x},${y}`),
      canSee: (from, to) => hasLineOfSight(from, to, (x, y) => grid.blocksSight(x, y, 0)),
    },
    { ...FlockConfigSchema.parse({}), stock },
    habits,
  );
}

export const nurseryDrovers = (grid: TileGrid): Drovers =>
  droversOn(grid, { pen: { x: 37, y: 26 }, inPen: ({ x, y }) => x >= 34 && y >= 25 }, ['1,25', '6,23', '32,24'], { horizon: 16, gap: 10, dog: 0.1 });

export const tarnFellDrovers = (grid: TileGrid): Drovers =>
  droversOn(grid, { pen: { x: 61, y: 45 }, inPen: ({ x, y }) => x >= 58 && y >= 43 }, ['1,43', '6,41', '56,42'], { horizon: 16, gap: 20, dog: 0.15 });

export const beckSideDrovers = (grid: TileGrid): Drovers =>
  droversOn(
    grid,
    { pen: { x: 53, y: 38 }, inPen: ({ x, y }) => x >= 48 && y >= 35, isPond: (x, y) => x >= 45 && x < 53 && y >= 15 && y < 21 },
    ['1,35', '6,33', '52,33'],
    { horizon: 16, gap: 10, dog: 0.15 },
    goose,
  );
