import type { EntityId } from '@flagstone-engine/schema';
import { type FloorPoint, type MapInstance, Position } from '@flagstone-engine/sim';
import { asciiGame, type ScenarioContext, type TestWorld } from '@flagstone-engine/testkit';
import sheep from '../../content/stock/sheep.json' with { type: 'json' };
import { flock } from './server.ts';
import type { Stock } from './shared.ts';

type Bot = Awaited<ReturnType<TestWorld['bot']>>;

/**
 * A field drawn as text, for tests: `S` a sheep, `D` a dog, `P` a portal, `#` a wall. The sheep has
 * the numbers of content/stock/sheep.json, but for the ones in `stock`.
 */
export async function field(t: ScenarioContext, rows: readonly string[], stock: Partial<Stock> = {}) {
  const find = (mark: string): FloorPoint[] =>
    rows.flatMap((row, y) => [...row].flatMap((c, x) => (c === mark ? [{ x, y, floor: 0 }] : [])));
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
    files: { 'content/stock/sheep.json': { ...sheep, sprite, ...stock } },
  });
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
  const ids = find('S').map((at) => {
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
