import type { EntityId } from '@flagstone-engine/schema';
import { type FloorPoint, type MapInstance, Position } from '@flagstone-engine/sim';
import { asciiGame, type ScenarioContext, type TestWorld } from '@flagstone-engine/testkit';
import sheep from '../../content/stock/sheep.json' with { type: 'json' };
import { flock } from './server.ts';
import type { Stock } from './shared.ts';

type Bot = Awaited<ReturnType<TestWorld['bot']>>;

/** Marks for ground with a tag, by the tile that stands for it. The test tileset has 4 tiles of its own. */
const GROUND: Readonly<Record<string, { readonly index: number; readonly tile: object }>> = {
  b: { index: 4, tile: { moveCost: 3, tags: ['bog'] } },
  f: { index: 5, tile: { tags: ['bracken'] } },
  s: { index: 5, tile: { tags: ['bracken'] } },
  o: { index: 6, tile: { moveCost: 2, tags: ['ford'] } },
  w: { index: 7, tile: { blocksMove: true, tags: ['beck'] } },
  p: { index: 8, tile: { moveCost: 2, tags: ['pond'] } },
  c: { index: 9, tile: { tags: ['crag'] } },
};

/** Lays the ground that `rows` ask for into a small game's files. */
function layGround(spec: ReturnType<typeof asciiGame>, rows: readonly string[]): void {
  const tiles = spec.files['content/tilesets/tiles.tileset.json'] as { count: number; tiles: Record<string, object> };
  tiles.count = 12;
  for (const { index, tile } of Object.values(GROUND)) tiles.tiles[index] = tile;
  spec.images['content/tilesets/tiles.png'] = { width: 32, height: 96 };
  for (const [y, row] of rows.entries())
    for (const [x, mark] of [...row].entries()) {
      const ground = GROUND[mark];
      if (ground === undefined) continue;
      const file = `content/maps/map/chunks/0/${Math.floor(x / 32)}_${Math.floor(y / 32)}.json`;
      const line = (spec.files[file] as { layers: { ground: number[][] } }).layers.ground[y % 32];
      if (line !== undefined) line[x % 32] = ground.index + 1;
    }
}

/**
 * A field drawn as text, for tests: `S` a sheep, `D` a dog, `P` a portal, `#` a wall, and the ground
 * `b` bog, `f` bracken, `s` a sheep in bracken, `o` ford, `p` pond, `w` beck and `c` crag. The sheep has
 * the numbers of content/stock/sheep.json, but for the ones in `stock`, which can be a whole other species.
 */
export async function field(t: ScenarioContext, rows: readonly string[], stock: Partial<Omit<Stock, 'traits'>> & { readonly traits?: readonly string[] } = {}) {
  const find = (mark: string): FloorPoint[] =>
    rows.flatMap((row, y) => [...row].flatMap((c, x) => (mark.includes(c) ? [{ x, y, floor: 0 }] : [])));
  const base = asciiGame(rows);
  const sprite = (base.config.player as { sprite: string }).sprite;
  const spec = asciiGame(rows, {
    config: { allowDiagonal: true, modules: [[flock, {}]] },
    entities: find('P').map((at, i) => ({
      id: `portal${i}`,
      type: 'portal',
      ...at,
      props: { to: { map: 'test:map', x: 1, y: 1 } },
    })),
    files: { 'content/stock/sheep.json': { ...sheep, ...stock, sprite } },
  });
  layGround(spec, rows);
  const world = await t.startGame(spec);
  let copy: MapInstance | undefined;
  const dogs: Bot[] = [];
  for (const [i, at] of find('D').entries()) {
    const dog = await world.bot(`dog${i}`);
    dogs.push(dog);
    const id = dog.self().id as EntityId;
    copy = world.server.world.instanceOf(id);
    // Put it on its mark before there are sheep to press on the way.
    const pos = copy?.entities.get(id, Position);
    if (pos !== undefined) copy?.entities.set(id, Position, { ...pos, ...at });
  }
  if (copy === undefined) throw new Error('the field needs a dog');
  const instance = copy;
  const ids = find('Ss').map((at) => {
    const id = world.server.modules.use('flock').spawn(instance, 'test:sheep', at);
    if (id === null) throw new Error('no room for a sheep');
    return id;
  });
  const at = (id: EntityId | undefined) => {
    const p = id === undefined ? undefined : instance.entities.get(id, Position);
    return { x: p?.x, y: p?.y };
  };
  const api = world.server.modules.use('flock');
  const alarm = (id: EntityId | undefined): number => (id === undefined ? Number.NaN : api.alarm(instance, id));
  return { world, instance, flock: api, dogs, sheep: ids, at, alarm };
}
