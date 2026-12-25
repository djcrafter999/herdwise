import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { Blocker, type FloorPoint, type MapInstance, MovedEvent, PlayerControlled, Position } from '@flagstone-engine/sim';
import type { flockModule } from './shared.ts';

const BESIDE = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

/**
 * On a map with a paddock, the showground, dogs walk through one another, so that a crowd can't shut a dog in where
 * it arrives. In and right beside the paddock, and on every course, they block as the engine has it: the animals
 * go round them.
 */
export function letDogsPass(ctx: ServerContext<typeof flockModule>): void {
  const paddocks = ctx.placed('herdwise:paddock');
  const paddockOf = (instance: MapInstance) => paddocks.find(({ mapId }) => mapId === instance.mapId);

  const blocks = (instance: MapInstance, at: FloorPoint): boolean => {
    const paddock = paddockOf(instance);
    if (paddock === undefined) return true;
    const { entity: { x, y, floor }, props: { width, height } } = paddock;
    return floor === at.floor && at.x >= x - 1 && at.y >= y - 1 && at.x <= x + width && at.y <= y + height;
  };

  const setBlocker = (instance: MapInstance, dog: EntityId): void => {
    const at = instance.entities.get(dog, Position);
    const blocker = instance.entities.get(dog, Blocker);
    if (at === undefined || blocker === undefined) return;
    const movement = blocks(instance, at);
    if (blocker.movement !== movement) instance.entities.set(dog, Blocker, { ...blocker, movement });
  };

  /** The nearest tile that a dog can walk to with no other dog on it. The engine only looks for dogs that block. */
  const roomNear = (instance: MapInstance, dog: EntityId, from: FloorPoint): FloorPoint => {
    const { width } = instance.grid;
    const taken = new Set<number>();
    for (const other of instance.entities.with(PlayerControlled, Position)) {
      const at = instance.entities.get(other, Position);
      if (other !== dog && at?.floor === from.floor) taken.add(at.y * width + at.x);
    }
    const seen = new Set<number>([from.y * width + from.x]);
    const queue: FloorPoint[] = [from];
    for (const at of queue) {
      if (!taken.has(at.y * width + at.x)) return at;
      for (const [dx, dy] of BESIDE) {
        const to = { x: at.x + dx, y: at.y + dy, floor: at.floor };
        const key = to.y * width + to.x;
        if (seen.has(key) || !instance.isFree(to.x, to.y, to.floor, dog) || instance.featuresAt(to.x, to.y, to.floor).length > 0) continue;
        seen.add(key);
        queue.push(to);
      }
    }
    return from;
  };

  ctx.onPlayerArrive((instance, dog) => {
    const at = instance.entities.get(dog, Position);
    if (at !== undefined && paddockOf(instance) !== undefined) {
      const { x, y } = roomNear(instance, dog, at);
      if (x !== at.x || y !== at.y) instance.entities.set(dog, Position, { ...at, x, y });
    }
    setBlocker(instance, dog);
  });
  ctx.on(MovedEvent, (instance, { entity }) => {
    const dog = entity as EntityId;
    if (instance.entities.has(dog, PlayerControlled)) setBlocker(instance, dog);
  });
}
