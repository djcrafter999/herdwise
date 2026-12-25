import { hasLineOfSight, type TileGrid } from '@flagstone-engine/sim';
import sheep from '../../content/stock/sheep.json' with { type: 'json' };
import { FlockConfigSchema } from '../flock/shared.ts';
import { Drovers, type Ground, type Habits } from './drive.ts';

/** Two drovers for a course. Its posts and the way out are no ground for them. */
function droversOn(grid: TileGrid, { pen, inPen }: Pick<Ground, 'pen' | 'inPen'>, posts: readonly string[], habits: Habits): Drovers {
  const keepOff = new Set(posts);
  return new Drovers(
    {
      width: grid.width,
      height: grid.height,
      pen,
      inPen,
      blocked: (x, y) => grid.blocksMove(x, y, 0) || keepOff.has(`${x},${y}`),
      canSee: (from, to) => hasLineOfSight(from, to, (x, y) => grid.blocksSight(x, y, 0)),
    },
    { ...FlockConfigSchema.parse({}), stock: sheep },
    habits,
  );
}

export const nurseryDrovers = (grid: TileGrid): Drovers =>
  droversOn(grid, { pen: { x: 37, y: 26 }, inPen: ({ x, y }) => x >= 34 && y >= 25 }, ['1,25', '6,23', '32,24'], { horizon: 16, gap: 10, dog: 0.1 });

export const tarnFellDrovers = (grid: TileGrid): Drovers =>
  droversOn(grid, { pen: { x: 61, y: 45 }, inPen: ({ x, y }) => x >= 58 && y >= 43 }, ['1,43', '6,41', '56,42'], { horizon: 16, gap: 20, dog: 0.15 });
