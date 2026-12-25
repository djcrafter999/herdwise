import { hasLineOfSight, type TileGrid } from '@flagstone-engine/sim';
import sheep from '../../content/stock/sheep.json' with { type: 'json' };
import { Drovers } from './drive.ts';

const tileOf = ({ x, y }: { x: number; y: number }) => ({ x: Math.round(x), y: Math.round(y) });

/** Two drovers for the Nursery Field. Its posts and the way out are no ground for them. */
export function nurseryDrovers(grid: TileGrid): Drovers {
  const keepOff = new Set(['1,25', '6,23', '32,24']);
  return new Drovers({
    ...sheep,
    width: grid.width,
    height: grid.height,
    stayThreshold: 1.5,
    pen: { x: 37, y: 26 },
    inPen: ({ x, y }) => x >= 34 && y >= 25,
    blocked: (x, y) => grid.blocksMove(x, y, 0) || keepOff.has(`${x},${y}`),
    canSee: (from, to) => hasLineOfSight(tileOf(from), tileOf(to), (x, y) => grid.blocksSight(x, y, 0)),
  });
}
