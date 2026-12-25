import { hasLineOfSight, type TileGrid } from '@flagstone-engine/sim';
import goat from '../../content/stock/goat.json' with { type: 'json' };
import goose from '../../content/stock/goose.json' with { type: 'json' };
import sheep from '../../content/stock/sheep.json' with { type: 'json' };
import { FlockConfigSchema } from '../flock/shared.ts';
import { Drovers, type Ground, type Habits, type Rules } from './drive.ts';

/** Two drovers for a course. Its posts and the way out are no ground for them. */
function droversOn(grid: TileGrid, course: Pick<Ground, 'pens' | 'isHaven' | 'isLost'>, posts: readonly string[], habits: Habits, stock: Rules['stock'] = sheep): Drovers {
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
  droversOn(grid, { pens: [{ back: { x: 37, y: 26 }, holds: ({ x, y }) => x >= 34 && y >= 25 }] }, ['1,25', '6,23', '32,24'], { horizon: 16, gap: 10, dog: 0.1 });

export const tarnFellDrovers = (grid: TileGrid): Drovers =>
  droversOn(grid, { pens: [{ back: { x: 61, y: 45 }, holds: ({ x, y }) => x >= 58 && y >= 43 }] }, ['1,43', '6,41', '56,42'], { horizon: 16, gap: 20, dog: 0.15 });

export const beckSideDrovers = (grid: TileGrid): Drovers =>
  droversOn(
    grid,
    { pens: [{ back: { x: 53, y: 38 }, holds: ({ x, y }) => x >= 48 && y >= 35 }], isHaven: (x, y) => x >= 45 && x < 53 && y >= 15 && y < 21 },
    ['1,35', '6,33', '52,33'],
    { horizon: 16, gap: 10, dog: 0.15 },
    goose,
  );

/** The ledges of the three crags, with their ways in. */
const LEDGES = [
  { x: 10, y: 6, width: 4, height: 3 },
  { x: 38, y: 21, width: 5, height: 3 },
  { x: 15, y: 29, width: 5, height: 3 },
];
export const cragEndDrovers = (grid: TileGrid): Drovers =>
  droversOn(
    grid,
    {
      pens: [{ back: { x: 36, y: 44 }, holds: ({ x, y }) => x >= 32 && x <= 36 && y >= 41 }],
      isHaven: (x, y) => LEDGES.some((ledge) => x >= ledge.x && x < ledge.x + ledge.width && y >= ledge.y && y < ledge.y + ledge.height),
      isLost: (_x, y) => y === 1,
    },
    ['1,43', '6,41', '36,39'],
    { horizon: 16, gap: 10, dog: 0.15, few: 6 },
    goat,
  );

/** Pen A is on the west, pen B on the east. */
export const sheddingRingDrovers = (grid: TileGrid): Drovers =>
  droversOn(
    grid,
    {
      pens: [
        { back: { x: 11, y: 18 }, holds: ({ x, y }) => x >= 11 && x <= 14 && y >= 16 && y <= 18 },
        { back: { x: 32, y: 18 }, holds: ({ x, y }) => x >= 29 && x <= 32 && y >= 16 && y <= 18 },
      ],
    },
    ['1,5', '6,3', '16,15', '27,15'],
    { horizon: 16, gap: 10, dog: 0.15, few: 5, dice: 22 },
  );

/** They keep out of the gaps in the walls. A sheep that finds one is left there. */
export const droveRoadDrovers = (grid: TileGrid): Drovers =>
  droversOn(
    grid,
    { pens: [{ back: { x: 93, y: 20 }, holds: ({ x, y }) => x >= 87 && y >= 18 && y <= 22 }], isLost: (x, y) => (x < 64 || x > 66) && (y === 7 || y === 33) },
    ['1,20', '6,18', '85,18', '31,17', '32,17', '49,23', '50,23', '70,17', '71,17'],
    { horizon: 16, gap: 10, dog: 0.15, bold: 0, patience: 50 },
  );

/** They keep out of the bog. */
export const championsClassDrovers = (grid: TileGrid): Drovers =>
  droversOn(
    grid,
    { pens: [{ back: { x: 29, y: 49 }, holds: ({ x, y }) => x >= 26 && x <= 31 && y >= 46 }], isLost: (x) => x === 1 },
    ['1,5', '6,3', '31,44', ...[18, 19, 20].flatMap((y) => [33, 34, 35, 36, 37].map((x) => `${x},${y}`))],
    { horizon: 16, gap: 10, dog: 0.15, bold: 0, patience: 50 },
  );
