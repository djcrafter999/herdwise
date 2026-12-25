import { instances } from '@flagstone-engine/instances';
import type { EntityId } from '@flagstone-engine/schema';
import { type FloorPoint, MovedEvent, Position } from '@flagstone-engine/sim';
import { asciiGame, type ScenarioContext } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import sheep from '../../content/stock/sheep.json' with { type: 'json' };
import { flock } from '../flock/server.ts';
import type { Stock } from '../flock/shared.ts';
import { putAt } from './field.ts';
import { trial } from './server.ts';
import type { Course } from './shared.ts';

/** The window of the test tileset: blocks movement, not sight. */
const FENCE = 4;

/**
 * A course drawn as text, for tests, with a run already on the clock. `S` a
 * sheep, `D` where the dog stands, `P` the pen and `O` its post, `p` the pen's
 * mouth, `E` an escape edge, `#` a wall. A second pen `Q` with its post `R` and mouth `q` makes the first one pen A and
 * itself pen B (R26); `M` is a marked sheep. The handlers' ring is added below the
 * drawing.
 */
export async function course(
  t: ScenarioContext,
  drawing: readonly string[],
  { stock = {}, numbers = {} }: { readonly stock?: Partial<Stock>; readonly numbers?: Partial<Course> } = {},
) {
  const width = Math.max(8, ...drawing.map((row) => row.length));
  const wall = '#'.repeat(width);
  const top = drawing.length;
  const rows = [...drawing.map((row) => row.padEnd(width, '#')), `#...${'#'.repeat(width - 4)}`, `#...${'#'.repeat(width - 4)}`, wall];
  const find = (mark: string): FloorPoint[] =>
    rows.flatMap((row, y) => [...row].flatMap((c, x) => (c === mark ? [{ x, y, floor: 0 }] : [])));
  const tile = ({ x, y }: FloorPoint) => ({ x, y });
  const two = find('Q').length > 0;
  const pens = [
    { inside: 'P', post: 'O', mouth: 'p', side: two ? { side: 'A' } : {} },
    { inside: 'Q', post: 'R', mouth: 'q', side: { side: 'B' } },
  ];
  const spec = asciiGame(rows, {
    instancePolicy: 'perParty',
    config: {
      allowDiagonal: true,
      startPosition: { x: 2, y: top + 1 },
      modules: [
        [instances, {}],
        [flock, {}],
        [trial, { postSprite: 'test:hero' }],
      ],
    },
    entities: [
      {
        id: 'ring',
        type: 'herdwise:handlers_ring',
        x: 1,
        y: top,
        props: { width: 3, height: 2, mouth: [{ x: 4, y: top + 1 }], fence: FENCE },
      },
      { id: 'start', type: 'herdwise:start_post', x: 1, y: top },
      ...pens.flatMap(({ post, mouth, side }) => find(post).map((at) => ({ id: `post_${mouth}`, type: 'herdwise:pen_post', ...at, props: side }))),
      ...find('E').map((at, i) => ({ id: `edge${i}`, type: 'herdwise:escape_edge', ...at })),
      ...pens.flatMap(({ inside, mouth, side }) => {
        const tiles = find(inside);
        const [corner] = tiles;
        const last = tiles.at(-1);
        if (corner === undefined || last === undefined) return [];
        const size = { width: last.x - corner.x + 1, height: last.y - corner.y + 1 };
        return [{ id: `pen_${mouth}`, type: 'herdwise:pen', ...corner, props: { ...size, mouth: find(mouth).map(tile), fence: FENCE, ...side } }];
      }),
    ],
    files: {
      'content/stock/sheep.json': { ...sheep, sprite: 'test:hero', ...stock },
      'content/stock/marked.json': { ...sheep, sprite: 'test:hero', ...stock, herd: 'test:sheep', traits: ['marked'] },
      'content/courses/map.json': {
        name: 'Test course',
        clockS: 240,
        parS: 150,
        blueMark: 100,
        redMark: 200,
        scarsdaleStart: 100,
        ...numbers,
      },
    },
  });
  const world = await t.startGame(spec);
  const dog = await world.bot('gyp');
  const copy = world.server.world.instanceOf(dog.self().id as EntityId);
  if (copy === undefined) throw new Error('the dog is in no copy');
  const animals = world.server.modules.use('flock');
  const run = () => world.server.modules.use('trial').run(copy);
  const spawn = (mark: string, species: string) =>
    find(mark).map((at) => {
      const id = animals.spawn(copy, species, at);
      if (id === null) throw new Error('no room for a sheep');
      return id;
    });
  const ids = spawn('S', 'test:sheep');
  const marked = spawn('M', 'test:marked');
  expect(await dog.intent('trial:use', {})).toEqual({ ok: true });
  await dog.waitFor(() => run()?.phase === 'running', { what: 'the clock', timeoutTicks: 100 });
  const [stand] = find('D');
  if (stand !== undefined) putAt(copy, dog, stand.x, stand.y);
  /** Puts an animal on a tile at once. The run is told, as if it had walked there. */
  const put = (id: EntityId, x: number, y: number): void => {
    const pos = copy.entities.get(id, Position);
    if (pos === undefined) throw new Error('no such animal');
    copy.entities.set(id, Position, { ...pos, x, y });
    copy.events.emit(MovedEvent, { entity: id, x, y });
  };
  const at = (id: EntityId) => {
    const pos = copy.entities.get(id, Position);
    return pos === undefined ? undefined : { x: pos.x, y: pos.y };
  };
  return { world, copy, dog, flock: animals, sheep: ids, marked, run, put, at };
}
