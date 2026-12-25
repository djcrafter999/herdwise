import type { EntityId } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import { Blocker, type FloorPoint, hashString, type MapInstance, Movement, Name, Position, Rng, Sprite, Unsaved } from '@flagstone-engine/sim';
import { Animal, type FlockApi, flockModule, type Stock } from './shared.ts';

/** The copy the engine makes of every map at boot. No team ever runs in it. */
const SHARED = 'shared';

export const flock = defineServer(flockModule, (ctx): FlockApi => {
  const { config } = ctx;
  const stock = ctx.content('stock');
  const releasePoints = ctx.placed('herdwise:release_point');

  const spawn = (instance: MapInstance, stockId: string, def: Stock, at: FloorPoint): EntityId => {
    const id = instance.entities.create();
    instance.entities.set(id, Unsaved, {});
    instance.entities.set(id, Position, { ...at, facing: 'south' });
    instance.entities.set(id, Movement, { speedMs: config.stepMs, path: [], step: null });
    instance.entities.set(id, Sprite, { spriteId: def.sprite, animation: 'idle' });
    instance.entities.set(id, Blocker, { movement: true, sight: false });
    instance.entities.set(id, Name, { name: def.name });
    instance.entities.set(id, Animal, { stock: stockId });
    return id;
  };

  /** Free tiles within `radius` of a point, in reading order. Never a portal: an animal must not leave its course. */
  const freeTiles = (instance: MapInstance, at: FloorPoint, radius: number): FloorPoint[] => {
    const tiles: FloorPoint[] = [];
    for (let y = at.y - radius; y <= at.y + radius; y++)
      for (let x = at.x - radius; x <= at.x + radius; x++) {
        if (!instance.isFree(x, y, at.floor)) continue;
        if (instance.featuresAt(x, y, at.floor).some((f) => f.type === 'portal')) continue;
        tiles.push({ x, y, floor: at.floor });
      }
    return tiles;
  };

  /**
   * Places a course's animals. The draw has its own random numbers, seeded
   * by the course, so that every team meets the same flock (R31). The
   * world's shared ones would differ between teams.
   */
  const release = (instance: MapInstance): void => {
    const rng = new Rng(Number.parseInt(hashString(`${instance.mapId}:${config.seed}`).slice(0, 8), 16));
    for (const point of releasePoints) {
      if (point.mapId !== instance.mapId) continue;
      const { stock: stockId, count, radius } = point.props;
      const def = stock.get(stockId);
      if (def === undefined) continue;
      const { x, y, floor } = point.entity;
      const tiles = freeTiles(instance, { x, y, floor }, radius);
      if (tiles.length < count) ctx.log(`${instance.mapId}: room for ${tiles.length} of ${count} ${stockId}`);
      for (let i = 0; i < count && tiles.length > 0; i++) {
        const [tile] = tiles.splice(rng.int(0, tiles.length - 1), 1);
        if (tile !== undefined) spawn(instance, stockId, def, tile);
      }
    }
  };

  ctx.onInstanceCreated((instance) => {
    if (instance.instanceKey !== SHARED) release(instance);
  });

  return { config, animals: (instance) => instance.entities.with(Animal) };
});
