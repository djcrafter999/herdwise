import { type EntityId, tileProperties } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import {
  Blocker,
  defineSystem,
  findPath,
  type FloorPoint,
  hashString,
  type MapInstance,
  MovedEvent,
  Movement,
  MoveToIntent,
  Name,
  OK,
  PlayerControlled,
  Position,
  reject,
  Rng,
  Sprite,
  StepIntent,
  StopIntent,
  Unsaved,
} from '@flagstone-engine/sim';
import { letDogsPass } from './passing.ts';
import { Animal, BarkIntent, Barked, Bleated, Bolted, Bowled, BowledOver, Charged, Crouch, CrouchIntent, DugIn, Emptied, type FlockApi, flockModule, type Gait, Reach, Snorted, Splashed, type Status, Stirred, type Stock, Stocked, Stuck, Tools, WhistleIntent, Whistled } from './shared.ts';
import { add, alarmAfter, barkPush, bestStep, centre, distance, fileOrder, inTrack, isAhead, MOST_ALARM, NEIGHBOURS, nextOnPath, type Place, pressure, pull, standingNear, type Vector } from './think.ts';

/** The copy the engine makes of every map at boot. No team ever runs in it. */
const SHARED = 'shared';

/** What a copy of a course keeps for its flock. */
interface Flock {
  /** The copy's own random numbers (R2, R31). The world's shared ones would differ between teams. */
  readonly rng: Rng;
  /** Beats are counted from here, so that a run does not depend on when its copy was made. */
  origin: number;
  /** A held flock stands still. */
  held: boolean;
  /** The tick from which the next animal that starts to bolt is heard. */
  quietUntil: number;
  /** The tick from which the next splash is heard. */
  dryUntil: number;
  readonly minds: Map<EntityId, Mind>;
}

/** What an animal keeps from one beat to the next. */
interface Mind {
  /** R7: from 0 to 100. */
  alarm: number;
  /** The beat by which its last step is done. Its gait says how long it rests from there (R8). */
  arrived: number;
  /** The direction of its last step, until it chooses to stay. */
  heading: Vector | null;
  /** Its last step in a file that was driven, and the beat it was taken on (R23). */
  last: { readonly step: Vector; readonly beat: number } | null;
  /** Where it goes as the first of a file, and the beat since which it has been that (R23). */
  lead: { readonly way: Vector; readonly since: number } | null;
  /** Whether a dog made it bolt, and not another animal's panic (R23). */
  spooked: boolean;
  /** The lone dog that presses it, and since which tick (R24). */
  lone: { readonly dog: EntityId; readonly since: number } | null;
  /** The dog it has dug in against, and the tick at which it gives up (R24). */
  dug: { readonly dog: EntityId; readonly until: number } | null;
  /** R25: the dog that crowds the ram, and since which tick. */
  crowd: { readonly dog: EntityId; readonly since: number } | null;
  /** R25: the dog that the ram charges, and the steps he has taken toward it. */
  charge: { readonly dog: EntityId; steps: number } | null;
  /** Barks it still runs from, and for how many beats (R10). */
  barks: { readonly from: Vector; beats: number }[];
  /** The bog tile it is in, and the tick at which that lets it go (R20). */
  bog: { readonly tile: string; readonly until: number } | null;
  /** The tick since which it has stood calmly in one spot of bracken, and whether it has gone to ground there (R21). */
  bracken: { readonly since: number; readonly down: boolean } | null;
  /** The way to a flock it can't see, and the beat it was planned on. */
  route: { readonly beat: number; readonly path: readonly Vector[] } | null;
}

/** A step this many beats old still says which way a file goes (R23). */
const FRESH_BEATS = 8;

const NOWHERE: Vector = { x: 0, y: 0 };

export const flock = defineServer(flockModule, (ctx): FlockApi => {
  const { config } = ctx;
  const stock = ctx.content('stock');
  const releasePoints = ctx.placed('herdwise:release_point');
  const paddocks = ctx.placed('herdwise:paddock');

  const paddockOf = (instance: MapInstance) => paddocks.find((paddock) => paddock.mapId === instance.mapId);
  /** R41: whether a tile belongs to the animals and the dog commands: on a map with a paddock, only what is inside it. */
  const isWorked = (instance: MapInstance, at: FloorPoint): boolean => {
    const paddock = paddockOf(instance);
    if (paddock === undefined) return true;
    const { entity, props } = paddock;
    return at.floor === entity.floor && at.x >= entity.x && at.y >= entity.y && at.x < entity.x + props.width && at.y < entity.y + props.height;
  };

  /** R8: the beats an animal rests after a step. */
  const restBeats: Readonly<Record<Gait, number>> = { walk: config.walkRestBeats, trot: config.trotRestBeats, bolt: 0 };
  const gaitAt = (alarm: number, def: Stock): Gait => {
    if (alarm >= def.boltThreshold) return 'bolt';
    return alarm >= config.trotThreshold ? 'trot' : 'walk';
  };
  const settling: ((instance: MapInstance, at: FloorPoint) => boolean)[] = [];

  /** R31: the show day that the draw goes by. */
  let day = (): number => 0;
  const flocks = new Map<MapInstance, Flock>();
  /** Copies whose flock is to stand still, whether it is there yet or not. */
  const held = new Set<MapInstance>();
  const flockOf = (instance: MapInstance): Flock => {
    let flock = flocks.get(instance);
    if (flock === undefined) {
      const seed = Number.parseInt(hashString(`${instance.mapId}:${config.seed + day()}`).slice(0, 8), 16);
      flock = { rng: new Rng(seed), origin: instance.tick, held: held.has(instance), quietUntil: 0, dryUntil: 0, minds: new Map() };
      flocks.set(instance, flock);
    }
    return flock;
  };

  const isPortal = (instance: MapInstance, x: number, y: number, floor: number): boolean =>
    instance.featuresAt(x, y, floor).some((f) => f.type === 'portal');

  /** Whether a tile has a tag, such as `bog` (docs/content.md, "Tile tags"). */
  const hasTag = (instance: MapInstance, { x, y, floor }: FloorPoint, tag: string): boolean =>
    instance.map.meta.layers.some(({ id }) => {
      const tile = instance.tileAt(x, y, floor, id);
      return tile !== 0 && tileProperties(instance.world.project, instance.map, tile).tags.includes(tag);
    });

  /** R23, R24: the tile with a tag that is nearest to an animal, within `range` and in its sight. */
  const nearestWith = (instance: MapInstance, from: FloorPoint, tag: string, range: number): FloorPoint | null => {
    let best: FloorPoint | null = null;
    const reach = Math.floor(range);
    for (let y = from.y - reach; y <= from.y + reach; y++)
      for (let x = from.x - reach; x <= from.x + reach; x++) {
        const at = { x, y, floor: from.floor };
        const far = distance(from, at);
        if (far > range || (best !== null && far >= distance(from, best))) continue;
        if (hasTag(instance, at, tag) && instance.canSee(from, at)) best = at;
      }
    return best;
  };

  /** R20: an animal that steps into a bog is stuck there for a while, and comes out of it calm. */
  const isBogged = (instance: MapInstance, mind: Mind, at: FloorPoint): boolean => {
    if (!hasTag(instance, at, 'bog')) {
      mind.bog = null;
      return false;
    }
    const tile = `${at.x},${at.y}`;
    if (mind.bog?.tile !== tile) mind.bog = { tile, until: instance.tick + instance.ticksFor(config.bogMs) };
    if (instance.tick < mind.bog.until) return true;
    // Let go: once for each time it gets stuck.
    if (Number.isFinite(mind.bog.until)) mind.alarm = config.boggedAlarm;
    mind.bog = { tile, until: Number.NEGATIVE_INFINITY };
    return false;
  };

  /** R21: whether an animal has gone to ground. `dogs` are the standing ones it can see. */
  const isDown = (instance: MapInstance, mind: Mind, at: FloorPoint, dogs: readonly Vector[]): boolean => {
    const flushed = dogs.some((dog) => distance(dog, at) <= config.flushRadius);
    if (flushed || mind.alarm >= config.trotThreshold || !hasTag(instance, at, 'bracken')) {
      mind.bracken = null;
      return false;
    }
    const since = mind.bracken?.since ?? instance.tick;
    const down = mind.bracken?.down === true || instance.tick - since >= instance.ticksFor(config.brackenMs);
    mind.bracken = { since, down };
    return down;
  };

  /** R24: whether an animal that `digs` stands its ground. `dogs` are the standing ones that press it. */
  const isDugIn = (instance: MapInstance, mind: Mind, dogs: readonly { readonly id: EntityId }[]): boolean => {
    const { tick } = instance;
    if (mind.dug !== null) {
      if (tick < mind.dug.until && mind.barks.length === 0 && dogs.every(({ id }) => id === mind.dug?.dog)) return true;
      mind.dug = null;
      mind.lone = null;
    }
    const [dog] = dogs;
    if (dog === undefined || dogs.length > 1 || mind.barks.length > 0) mind.lone = null;
    else if (mind.lone?.dog !== dog.id) mind.lone = { dog: dog.id, since: tick };
    else if (tick - mind.lone.since >= instance.ticksFor(config.digInAfterMs)) mind.dug = { dog: dog.id, until: tick + instance.ticksFor(config.digInMs) };
    return mind.dug !== null;
  };

  /** R25: whether a dog lies bowled over. */
  const isBowled = (instance: MapInstance, dog: EntityId): boolean => instance.entities.get(dog, Bowled)?.down === true;
  /** Lays a dog down, or lets it get up. */
  const setBowled = (instance: MapInstance, dog: EntityId, down: boolean): void => {
    instance.entities.set(dog, Bowled, { down, upTick: down ? instance.tick + instance.ticksFor(config.bowledOverMs) : 0 });
    const sprite = instance.entities.get(dog, Sprite);
    if (sprite !== undefined) instance.entities.set(dog, Sprite, { ...sprite, animation: down ? 'crouch' : 'idle' });
    const mov = instance.entities.get(dog, Movement);
    // Not emptied: the dog's own client may be drawing the next step already, and would have to take it back.
    if (down && mov !== undefined) instance.entities.set(dog, Movement, { ...mov, path: mov.path.slice(0, 1) });
  };
  ctx.system(
    defineSystem({
      id: 'flock:getUp',
      run(instance) {
        for (const dog of instance.entities.with(Bowled)) if (isBowled(instance, dog) && instance.tick >= (instance.entities.get(dog, Bowled)?.upTick ?? 0)) setBowled(instance, dog, false);
      },
    }),
  );

  /** R25: the ram's temper on this beat. `dogs` are the standing ones he can see. */
  const temper = (instance: MapInstance, id: EntityId, mind: Mind, from: FloorPoint, dogs: readonly (FloorPoint & { readonly id: EntityId })[]): Status | null => {
    if (mind.charge !== null) {
      const { charge } = mind;
      const dog = dogs.find((other) => other.id === charge.dog);
      const isThere = dog !== undefined && Math.max(Math.abs(dog.x - from.x), Math.abs(dog.y - from.y)) <= 1;
      if (dog !== undefined && !isThere && charge.steps < config.chargeTiles) return 'charging';
      mind.charge = null;
      mind.crowd = null;
      if (!isThere) return null;
      setBowled(instance, dog.id, true);
      instance.events.emit(BowledOver, { entity: dog.id, by: id });
      return null;
    }
    const facing = instance.entities.get(id, Position)?.facing ?? 'south';
    const near = dogs.filter((dog) => distance(dog, from) <= config.crowdTiles && isAhead(from, facing, dog));
    const dog = near.find((other) => other.id === mind.crowd?.dog) ?? near[0];
    if (dog === undefined) {
      mind.crowd = null;
      return null;
    }
    if (mind.crowd?.dog !== dog.id) mind.crowd = { dog: dog.id, since: instance.tick };
    const crowded = instance.tick - mind.crowd.since;
    if (crowded < instance.ticksFor(config.chargeAfterMs)) return crowded >= instance.ticksFor(config.chargeAfterMs) - instance.ticksFor(config.snortMs) ? 'snorting' : null;
    charge(instance, id, mind, dog.id);
    return 'charging';
  };
  const charge = (instance: MapInstance, id: EntityId, mind: Mind, dog: EntityId): void => {
    mind.charge = { dog, steps: 0 };
    instance.events.emit(Charged, { entity: id, dog });
  };

  // ENGINE-GAP: https://github.com/djcrafter999/herdwise/issues/137. The animals are entities of this module, because it can't steer an npc-module NPC.
  const spawn = (instance: MapInstance, stockId: string, def: Stock, at: FloorPoint): EntityId => {
    const id = instance.entities.create();
    flockOf(instance).minds.set(id, { alarm: 0, arrived: Number.NEGATIVE_INFINITY, heading: null, last: null, lead: null, spooked: false, lone: null, dug: null, crowd: null, charge: null, barks: [], bog: null, bracken: null, route: null });
    instance.entities.set(id, Unsaved, {});
    instance.entities.set(id, Position, { ...at, facing: 'south' });
    instance.entities.set(id, Movement, { speedMs: config.stepMs, path: [], step: null });
    instance.entities.set(id, Sprite, { spriteId: def.sprite, animation: 'idle' });
    instance.entities.set(id, Blocker, { movement: true, sight: false });
    if (def.nameplate === true) instance.entities.set(id, Name, { name: def.name });
    instance.entities.set(id, Animal, { stock: stockId, gait: 'walk', status: null });
    return id;
  };

  /** Free tiles of an area, in reading order. Never a portal: an animal must not leave its course. */
  const freeTiles = (instance: MapInstance, at: FloorPoint, width: number, height: number): FloorPoint[] => {
    const tiles: FloorPoint[] = [];
    for (let y = at.y; y < at.y + height; y++)
      for (let x = at.x; x < at.x + width; x++) {
        if (!instance.isFree(x, y, at.floor) || isPortal(instance, x, y, at.floor)) continue;
        tiles.push({ x, y, floor: at.floor });
      }
    return tiles;
  };

  /** Puts animals on tiles drawn from the free ones among `tiles`. */
  const draw = (instance: MapInstance, stockId: string, count: number, tiles: FloorPoint[]): void => {
    const { rng } = flockOf(instance);
    const def = stock.get(stockId);
    if (def === undefined) return;
    if (tiles.length < count) ctx.log(`${instance.mapId}: room for ${tiles.length} of ${count} ${stockId}`);
    for (let i = 0; i < count && tiles.length > 0; i++) {
      const [tile] = tiles.splice(rng.int(0, tiles.length - 1), 1);
      if (tile !== undefined) spawn(instance, stockId, def, tile);
    }
  };

  /** Places a course's animals. The draw is seeded by the course and the show day, so every team that day meets the same flock (R31). */
  const release = (instance: MapInstance): void => {
    flockOf(instance);
    for (const { mapId, entity, props } of releasePoints) {
      if (mapId !== instance.mapId) continue;
      const { stock: stockId, count, radius } = props;
      const corner = { x: entity.x - radius, y: entity.y - radius, floor: entity.floor };
      draw(instance, stockId, count, freeTiles(instance, corner, 2 * radius + 1, 2 * radius + 1));
    }
  };

  // R37: the budget. A copy asks for its whole flock at once, and keeps that share until its last dog has left.
  const stocked = new Map<MapInstance, number>();
  const waiting: MapInstance[] = [];
  /** Copies that a dog has been on since they last asked. A new one waits for its first. */
  const visited = new Set<MapInstance>();
  const inWorld = (): number => [...stocked.values()].reduce((sum, count) => sum + count, 0);
  const wants = (instance: MapInstance): number =>
    releasePoints.reduce((sum, { mapId, props }) => sum + (mapId === instance.mapId ? props.count : 0), 0);
  /** Gives the copies that wait their animals, in the order they asked. The first one is never passed over. */
  const serve = (): void => {
    for (let next = waiting[0]; next !== undefined && inWorld() + wants(next) <= config.stockBudget; next = waiting[0]) {
      waiting.shift();
      stocked.set(next, wants(next));
      release(next);
      next.events.emit(Stocked, {});
    }
  };
  const ask = (instance: MapInstance): void => {
    if (stocked.has(instance) || waiting.includes(instance) || wants(instance) === 0) return;
    waiting.push(instance);
    serve();
  };
  const giveBack = (instance: MapInstance): void => {
    visited.delete(instance);
    stocked.delete(instance);
    const at = waiting.indexOf(instance);
    if (at !== -1) waiting.splice(at, 1);
    serve();
  };

  // The animals of a paddock live on the shared copy, which is there before the modules.
  for (const instance of ctx.world.instances.list()) {
    const paddock = paddockOf(instance);
    if (paddock === undefined) continue;
    const { x, y, floor } = paddock.entity;
    const { width, height, stock: stockId, count } = paddock.props;
    draw(instance, stockId, count, freeTiles(instance, { x, y, floor }, width, height));
    stocked.set(instance, count);
  }

  ctx.onInstanceCreated((instance) => {
    if (instance.instanceKey !== SHARED) ask(instance);
  });

  const setCrouch = (instance: MapInstance, dog: EntityId, down: boolean): void => {
    const was = instance.entities.get(dog, Crouch)?.down === true;
    const sprite = instance.entities.get(dog, Sprite);
    if (sprite !== undefined) instance.entities.set(dog, Sprite, { ...sprite, animation: down ? 'crouch' : 'idle' });
    // Lying down twice changes nothing, and nor does standing up twice.
    if (was === down) return;
    const upTick = down ? 0 : instance.tick + instance.ticksFor(config.standUpMs);
    instance.entities.set(dog, Crouch, { down, upTick });
    const mov = instance.entities.get(dog, Movement);
    if (down && mov !== undefined && mov.path.length > 0) instance.entities.set(dog, Movement, { ...mov, path: [] });
  };

  /** How near this dog presses the animals here (R3): nothing on a map without any, and nothing beside a paddock (R41). */
  const setReach = (instance: MapInstance, dog: EntityId): void => {
    const at = instance.entities.get(dog, Position);
    const kept = paddockOf(instance) ?? releasePoints.find((p) => p.mapId === instance.mapId);
    const def = kept === undefined || at === undefined || !isWorked(instance, at) ? undefined : stock.get(kept.props.stock);
    const tiles = def?.flightDistance ?? 0;
    if (instance.entities.get(dog, Reach)?.tiles !== tiles) instance.entities.set(dog, Reach, { tiles });
  };
  ctx.on(MovedEvent, (instance, { entity }) => {
    const dog = entity as EntityId;
    if (paddockOf(instance) !== undefined && instance.entities.has(dog, PlayerControlled)) setReach(instance, dog);
  });

  // R22: a splash for every dog and animal that steps into water.
  ctx.on(MovedEvent, (instance, { entity }) => {
    const id = entity as EntityId;
    const flock = flocks.get(instance);
    const at = instance.entities.get(id, Position);
    if (flock === undefined || at === undefined) return;
    const water = (['ford', 'pond'] as const).find((tag) => hasTag(instance, at, tag));
    if (water === undefined) return;
    const heard = instance.tick >= flock.dryUntil;
    if (heard) flock.dryUntil = instance.tick + instance.ticksFor(config.splashGapMs);
    instance.events.emit(Splashed, { entity: id, water, heard });
  });

  // First, because an arriving dog may be put on another tile.
  letDogsPass(ctx);
  ctx.onPlayerArrive((instance, dog) => {
    setReach(instance, dog);
    if (instance.instanceKey !== SHARED) ask(instance);
    visited.add(instance);
    // The engine keeps a player's animation: nobody arrives crouched.
    if (isBowled(instance, dog)) setBowled(instance, dog, false);
    if (instance.entities.get(dog, Sprite)?.animation === 'crouch') setCrouch(instance, dog, false);
  });

  const clear = (instance: MapInstance): void => {
    for (const id of instance.entities.with(Animal)) instance.entities.destroy(id);
    flocks.delete(instance);
  };

  ctx.onInstanceReleased((instance) => {
    flocks.delete(instance);
    held.delete(instance);
    giveBack(instance);
  });
  // R37: a copy without a dog keeps no animals. A dog that comes back asks for them again.
  ctx.system(
    defineSystem({
      id: 'flock:budget',
      run(instance) {
        if (instance.instanceKey === SHARED || !visited.has(instance) || instance.entities.with(PlayerControlled).length > 0) return;
        clear(instance);
        giveBack(instance);
        instance.events.emit(Emptied, {});
      },
    }),
  );
  ctx.command({
    name: 'flock:stock',
    role: 'admin',
    usage: '',
    description: 'How many animals there are in the world, and how many teams wait for theirs.',
    run: () => ({ ok: true, output: `${inWorld()} of ${config.stockBudget} animals out, ${waiting.length} waiting.` }),
  });

  /** Where an entity stands, or the tile it is stepping onto. */
  const footing = (instance: MapInstance, id: EntityId): FloorPoint | undefined => {
    const pos = instance.entities.get(id, Position);
    if (pos === undefined) return undefined;
    const to = instance.entities.get(id, Movement)?.step?.to ?? pos;
    return { x: to.x, y: to.y, floor: pos.floor };
  };

  /** R5: the pull toward the flockmates within range, round walls when their centre is out of sight. */
  const cohesion = (
    instance: MapInstance,
    beat: number,
    mind: Mind,
    def: Stock,
    from: FloorPoint,
    others: readonly FloorPoint[],
  ): Vector => {
    const mates = others.filter((mate) => mate.floor === from.floor && distance(from, mate) <= def.cohesionRange);
    const middle = centre(mates);
    if (middle === null || distance(from, middle) <= def.comfortRadius) {
      mind.route = null;
      return NOWHERE;
    }
    const tile = { x: Math.round(middle.x), y: Math.round(middle.y) };
    if (!instance.grid.blocksSight(tile.x, tile.y, from.floor) && instance.canSee(from, tile)) {
      mind.route = null;
      return pull(from, middle, def.cohesionWeight);
    }
    if (mind.route === null || beat - mind.route.beat >= config.pathEveryBeats) {
      // The centre itself may be a wall, so make for the flockmate nearest to it.
      const goal = mates.reduce((a, b) => (distance(b, middle) < distance(a, middle) ? b : a));
      const path = findPath(from, goal, {
        width: instance.grid.width,
        height: instance.grid.height,
        allowDiagonal: instance.allowDiagonal,
        isBlocked: (x, y, floor) =>
          instance.grid.blocksMove(x, y, floor) ||
          isPortal(instance, x, y, floor) ||
          hasTag(instance, { x, y, floor }, 'bog'),
        cost: (x, y, floor) => instance.grid.moveCost(x, y, floor),
        minCost: instance.grid.minMoveCost,
        maxNodes: config.pathBudget,
      });
      mind.route = { beat, path: path ?? [] };
    }
    const next = nextOnPath(from, mind.route.path);
    return next === null ? NOWHERE : pull(from, next, def.cohesionWeight);
  };

  const raiseDust = (id: EntityId, on: boolean): void => {
    if (config.dust === undefined || !ctx.has('particles')) return;
    if (on) ctx.use('particles').attach(id, config.dust);
    else ctx.use('particles').detach(id, config.dust);
  };

  /** The species that one flocks with. */
  const herdOf = (species: string | undefined): string | undefined => (species === undefined ? undefined : (stock.get(species)?.herd ?? species));

  const think = (instance: MapInstance, flock: Flock, beat: number): void => {
    // A dog presses from the tile it stands on.
    const dogs = instance.entities.with(PlayerControlled, Position).flatMap((id) => {
      const pos = instance.entities.get(id, Position);
      // R25: no animal minds a dog that lies bowled over.
      if (pos === undefined || isBowled(instance, id)) return [];
      const crouch = instance.entities.get(id, Crouch);
      // R13: a dog that has just stood up doesn't press yet, but no longer holds.
      const down = crouch?.down === true;
      const crouched = down || instance.tick < (crouch?.upTick ?? 0);
      return [{ id, x: pos.x, y: pos.y, floor: pos.floor, crouched, holds: down }];
    });
    // Where every animal is as the beat starts, by the species it flocks with: each keeps to its own kind.
    const herds = new Map<string, Map<EntityId, FloorPoint>>();
    for (const id of instance.entities.with(Animal, Position)) {
      const species = herdOf(instance.entities.get(id, Animal)?.stock);
      const at = footing(instance, id);
      if (species === undefined || at === undefined) continue;
      const herd = herds.get(species) ?? new Map<EntityId, FloorPoint>();
      herds.set(species, herd.set(id, at));
    }
    // R23: who follows whom in a file of geese.
    const files = new Map<EntityId, Place>();
    // R23: the geese that a dog has made bolt frighten the others round them.
    const panics = new Map<string, readonly FloorPoint[]>();
    for (const [species, herd] of herds) {
      const def = stock.get(species);
      if (def === undefined) continue;
      if (def.traits.includes('panics'))
        panics.set(species, [...herd].flatMap(([id, at]) => (instance.entities.get(id, Animal)?.gait === 'bolt' && flock.minds.get(id)?.spooked === true ? [at] : [])));
      if (!def.traits.includes('files')) continue;
      const order = fileOrder(
        [...herd].map(([id, at]) => {
          const mind = flock.minds.get(id);
          const last = mind?.last ?? null;
          const inSight = dogs.filter((dog) => dog.floor === at.floor && instance.canSee(dog, at));
          const push = (mind?.barks ?? []).reduce((sum, bark) => add(sum, barkPush(at, bark.from, 1)), pressure(at, inSight, def.flightDistance));
          return {
            ...at,
            step: last !== null && beat - last.beat <= FRESH_BEATS ? last.step : null,
            push,
            bound: mind?.lead?.way ?? null,
            stuck: mind?.lead != null && beat - Math.max(mind.lead.since, last?.beat ?? 0) > FRESH_BEATS,
            room: NEIGHBOURS.some((step) => instance.isFree(at.x + step.x, at.y + step.y, at.floor)),
          };
        }),
        def.cohesionRange,
      );
      for (const [i, id] of [...herd.keys()].entries()) {
        const place = order[i];
        if (place) files.set(id, place);
      }
    }
    // R25: where the animals stand that the others of their herd are drawn to.
    const leaders = new Map<string, readonly FloorPoint[]>();
    for (const [species, herd] of herds)
      leaders.set(species, [...herd].flatMap(([id, at]) => (stock.get(instance.entities.get(id, Animal)?.stock ?? '')?.traits.includes('leads') === true ? [at] : [])));
    // Tiles chosen on this beat: the steps start on the next tick, so the engine doesn't know them yet.
    const claimed = new Set<string>();
    for (const id of instance.entities.with(Animal, Position, Movement)) {
      let tag = instance.entities.get(id, Animal);
      const def = tag === undefined ? undefined : stock.get(tag.stock);
      const from = footing(instance, id);
      const mind = flock.minds.get(id);
      let mov = instance.entities.get(id, Movement);
      if (tag === undefined || def === undefined || from === undefined || mind === undefined || mov === undefined)
        continue;
      // The step of the last beat found its tile taken. Drop it, before the engine picks a way round by itself.
      if (mov.path.length > 0) {
        mov = { ...mov, path: [] };
        instance.entities.set(id, Movement, mov);
      }

      let seen = dogs.filter((dog) => dog.floor === from.floor && instance.canSee(dog, from));
      // A step starts on the tick after its beat, so one that is due ends on the tick after this one.
      const arrived = mov.step === null || mov.step.startTick + mov.step.ticks <= instance.tick + 1;
      const down = arrived && isDown(instance, mind, from, seen.filter((dog) => !dog.crouched));
      // One that has gone to ground takes no notice of any dog that hasn't flushed it.
      if (down) seen = [];
      // R23: on a pond a goose takes no notice of a single dog.
      // R25: the ram's temper, and then: he takes no notice of fewer than two standing dogs.
      const mood = def.traits.includes('charges') ? temper(instance, id, mind, from, seen.filter((dog) => !dog.crouched)) : null;
      if (def.traits.includes('pairs') && standingNear(from, seen, def.flightDistance).length < 2) seen = [];
      const afloat = def.traits.includes('swims') && hasTag(instance, from, 'pond');
      if (afloat && standingNear(from, seen, def.flightDistance).length === 1) seen = seen.filter((dog) => dog.crouched);
      const dug = def.traits.includes('digs') && isDugIn(instance, mind, seen.filter((dog) => !dog.crouched && distance(dog, from) <= def.flightDistance));
      if (dug) seen = seen.filter((dog) => dog.id !== mind.dug?.dog);
      // R12: held by a crouched dog, while no standing dog presses it.
      const held =
        seen.some((dog) => dog.holds && distance(dog, from) <= config.holdRadius) &&
        standingNear(from, seen, def.flightDistance).length === 0;
      const calmer = held || settling.some((settles) => settles(instance, from)) ? config.settleFactor : 1;
      mind.alarm = alarmAfter(mind.alarm, from, seen, def, calmer);
      // R23: panic goes from a goose that a dog has frightened to those round it, until they bolt too, and no
      // further. Passed on by every one, or back and forth, it would keep a flock at full alarm for good.
      const herd = herds.get(herdOf(tag.stock) ?? '');
      const scares = (panics.get(herdOf(tag.stock) ?? '') ?? []).filter((at) => at !== herd?.get(id) && at.floor === from.floor && distance(at, from) <= config.panicRadius);
      const before = mind.alarm;
      if (before < def.boltThreshold) mind.alarm = Math.min(MOST_ALARM, before + scares.length * config.panicAlarm);
      if (before < def.boltThreshold) mind.spooked = false;
      else if (tag.gait !== 'bolt' || mind.barks.length > 0 || standingNear(from, seen, def.flightDistance).length > 0) mind.spooked = true;
      const bogged = arrived && isBogged(instance, mind, from);
      const gait = gaitAt(mind.alarm, def);
      const status: Status | null = bogged ? 'bogged' : mood !== null ? mood : down ? 'gone_to_ground' : dug ? 'dug_in' : held ? 'held' : null;
      if (status === 'dug_in' && status !== tag.status) instance.events.emit(DugIn, { entity: id, stock: tag.stock });
      else if (status === 'snorting' && status !== tag.status) instance.events.emit(Snorted, { entity: id });
      else if ((status === 'bogged' || status === 'gone_to_ground') && status !== tag.status) instance.events.emit(Stuck, { entity: id, status });
      if (gait === 'bolt' && tag.gait !== 'bolt' && instance.tick >= flock.quietUntil) {
        flock.quietUntil = instance.tick + instance.ticksFor(config.bleatGapMs);
        instance.events.emit(Bleated, { entity: id, stock: tag.stock });
      }
      if (gait === 'bolt' && tag.gait !== 'bolt') instance.events.emit(Bolted, { entity: id, stock: tag.stock });
      const rushes = (at: Gait, state: Status | null): boolean => at !== 'walk' || state === 'charging';
      if (rushes(gait, status) !== rushes(tag.gait, tag.status)) raiseDust(id, rushes(gait, status));
      if (gait !== tag.gait || status !== tag.status) {
        tag = { ...tag, gait, status };
        instance.entities.set(id, Animal, tag);
      }
      const { barks } = mind;
      mind.barks = barks.filter((bark) => --bark.beats > 0);
      if (status !== null) mind.heading = null;
      const charged = status === 'charging' ? dogs.find((dog) => dog.id === mind.charge?.dog) : undefined;
      if (charged === undefined && (status !== null || beat < mind.arrived + restBeats[gait])) continue;
      if (charged !== undefined && beat < mind.arrived) continue;

      let pushed = pressure(from, seen, def.flightDistance);
      for (const bark of barks) pushed = add(pushed, barkPush(from, bark.from, config.barkPush));
      const others = [...(herd ?? [])].flatMap(([other, at]) => (other === id ? [] : [at]));
      const bolting = gait === 'bolt';
      // R9: an animal that bolts forgets the flock. R23: a goose that only caught the panic runs on in its file.
      const forgets = bolting && (mind.spooked || !def.traits.includes('panics'));
      const place = forgets || afloat ? undefined : files.get(id);
      const leads = place !== undefined && 'way' in place;
      mind.lead = leads ? { way: place.way, since: mind.lead?.since ?? beat } : null;
      let drawn = NOWHERE;
      if (leads) drawn = pull(NOWHERE, place.way, def.cohesionWeight);
      else if (place !== undefined) {
        const { ahead } = place;
        const track: Vector = ahead.step === null ? ahead : { x: ahead.x - ahead.step.x, y: ahead.y - ahead.step.y };
        if (instance.canSee(from, track)) drawn = pull(from, inTrack(from, ahead), def.cohesionWeight);
        else drawn = cohesion(instance, beat, mind, def, from, [{ ...ahead, floor: from.floor }]);
      } else if (!forgets) drawn = cohesion(instance, beat, mind, def, from, others);
      // R23: water draws a goose that isn't on it yet.
      const pond = bolting || afloat || !def.traits.includes('swims') ? null : nearestWith(instance, from, 'pond', config.pondRange);
      if (pond !== null) drawn = add(drawn, pull(from, pond, config.pondWeight));
      // R24: high ground draws an uneasy goat that isn't on it yet.
      const uneasy = def.traits.includes('climbs') && mind.alarm >= config.trotThreshold && !hasTag(instance, from, 'crag');
      const crag = uneasy ? nearestWith(instance, from, 'crag', config.cragRange) : null;
      if (crag !== null) drawn = add(drawn, pull(from, crag, config.cragWeight));
      // R25: a sheep that isn't near the ram yet goes where he is.
      const ram = forgets || def.traits.includes('leads') ? undefined : leaders.get(herdOf(tag.stock) ?? '')?.find((at) => at.floor === from.floor && distance(at, from) <= config.leadRange);
      if (ram !== undefined && distance(ram, from) > def.comfortRadius && instance.canSee(from, ram)) drawn = add(drawn, pull(from, ram, config.leadWeight));
      const momentum = mind.heading === null ? NOWHERE : pull(NOWHERE, mind.heading, config.momentumWeight);
      // R25: a charge goes straight for the dog.
      const total = charged !== undefined ? pull(from, charged, config.stayThreshold) : add(add(pushed, drawn), momentum);
      if (charged !== undefined && mind.charge !== null) mind.charge.steps += 1;
      if (Math.hypot(total.x, total.y) < config.stayThreshold) {
        mind.heading = null;
        continue;
      }

      const free = (x: number, y: number) => instance.isFree(x, y, from.floor, id) && !claimed.has(`${x},${y}`);
      const canStep = (at: FloorPoint, step: Vector): boolean => {
        const to = { x: at.x + step.x, y: at.y + step.y };
        if (!free(to.x, to.y) || isPortal(instance, to.x, to.y, at.floor)) return false;
        if (!isWorked(instance, { ...to, floor: at.floor })) return false;
        // R20: only an animal that bolts runs into a bog.
        if (!bolting && hasTag(instance, { ...to, floor: at.floor }, 'bog')) return false;
        if (step.x === 0 || step.y === 0) return true;
        // The engine re-plans a diagonal past a taken corner, so never ask for one (docs/engine-notes.md).
        return instance.allowDiagonal && free(to.x, at.y) && free(at.x, to.y);
      };
      // Only a pressed animal slips sideways. A flock left alone would never settle if its outer animals did.
      const pressed = pushed.x !== 0 || pushed.y !== 0;
      const slips = pressed || leads || charged !== undefined;
      const pick = (n: number) => flock.rng.int(0, n - 1);
      let to = bestStep(from, total, canStep, pick, slips);
      if (bolting && to !== null && pick(config.boltWobble) === 0) {
        const { x, y } = to;
        const others = (at: FloorPoint, step: Vector) => (at.x + step.x !== x || at.y + step.y !== y) && canStep(at, step);
        to = bestStep(from, total, others, pick, slips) ?? to;
      }
      if (to === null) {
        mind.heading = null;
        continue;
      }
      claimed.add(`${to.x},${to.y}`);
      if (pressed && mind.heading === null) instance.events.emit(Stirred, { entity: id });
      instance.entities.set(id, Movement, { ...mov, path: [to] });
      mind.heading = { x: to.x - from.x, y: to.y - from.y };
      if (files.has(id) || pressed) mind.last = { step: mind.heading, beat };
      mind.bracken = null;
      // R20, R22: a step into a bog or through water takes longer.
      mind.arrived = beat + Math.ceil(instance.grid.moveCost(to.x, to.y, to.floor));
    }
  };

  const msOf = (instance: MapInstance, tick: number): number => (tick * 1000) / instance.ticksFor(1000);

  /** Why a dog may not give a command where it stands; undefined if it may. */
  const refusal = (instance: MapInstance, dog: EntityId): string | undefined => {
    const at = instance.entities.get(dog, Position);
    if (!flocks.has(instance) || at === undefined) return 'no_flock';
    if (isBowled(instance, dog)) return 'bowled_over';
    return isWorked(instance, at) ? undefined : 'not_here';
  };

  ctx.intent(CrouchIntent, (instance, dog, { down }) => {
    const why = refusal(instance, dog);
    if (why !== undefined) return reject(why);
    setCrouch(instance, dog, down ?? instance.entities.get(dog, Crouch)?.down !== true);
    return OK;
  });
  // R12, R13: a crouched dog cannot step, and any move order stands it up.
  ctx.guard((instance, dog, intent) => {
    // A stop would empty the walk that `setBowled` has left it.
    if (isBowled(instance, dog) && [StepIntent.name, MoveToIntent.name, StopIntent.name].includes(intent)) return 'bowled_over';
    if (intent !== StepIntent.name && intent !== MoveToIntent.name) return undefined;
    if (instance.entities.get(dog, Crouch)?.down !== true) return undefined;
    setCrouch(instance, dog, false);
    return 'crouched';
  });

  /** R10, R11: a dog barks. A flock that is held hears nothing, so that every team meets the same one. */
  ctx.intent(BarkIntent, (instance, dog) => {
    const flock = flocks.get(instance);
    const at = instance.entities.get(dog, Position);
    const why = refusal(instance, dog);
    if (flock === undefined || at === undefined || why !== undefined) return reject(why ?? 'no_flock');
    const now = msOf(instance, instance.tick);
    if (now < (instance.entities.get(dog, Tools)?.barkReadyMs ?? 0)) return reject('cooldown');
    instance.entities.set(dog, Tools, { barkedMs: now, barkReadyMs: now + config.barkCooldownMs });
    let reached = 0;
    for (const id of flock.held ? [] : instance.entities.with(Animal)) {
      const from = footing(instance, id);
      const mind = flock.minds.get(id);
      const def = stock.get(instance.entities.get(id, Animal)?.stock ?? '');
      if (from === undefined || mind === undefined || def === undefined || from.floor !== at.floor) continue;
      if (distance(at, from) > config.barkRadius || !instance.canSee(at, from)) continue;
      mind.alarm = Math.min(MOST_ALARM, mind.alarm + def.barkAlarm);
      // R21: a bark flushes an animal that has gone to ground.
      mind.bracken = null;
      reached += 1;
      // R25: the ram doesn't run from a bark. One near him he takes badly, unless the dog is lying down.
      if (def.traits.includes('charges')) {
        const isUp = instance.entities.get(dog, Crouch)?.down !== true;
        if (isUp && mind.charge === null && distance(at, from) <= config.provokeTiles) charge(instance, id, mind, dog);
        continue;
      }
      mind.barks.push({ from: { x: at.x, y: at.y }, beats: config.barkBeats });
    }
    // ENGINE-GAP: https://github.com/djcrafter999/herdwise/issues/139. The ring and the sound of this event stand for a bark animation.
    instance.events.emit(Barked, { entity: dog, x: at.x, y: at.y, floor: at.floor, reached });
    return OK;
  });

  /** R14: a mark for the dog's team. Nothing here touches an animal. */
  const whistleReady = new Map<EntityId, number>();
  ctx.intent(WhistleIntent, (instance, dog, { x, y }) => {
    const at = instance.entities.get(dog, Position);
    const why = refusal(instance, dog);
    if (at === undefined || (why !== undefined && why !== 'bowled_over')) return reject(why ?? 'no_flock');
    const isOnMap = x >= 0 && y >= 0 && x < instance.grid.width && y < instance.grid.height;
    if (!isOnMap || distance(at, { x, y }) > config.whistleRange) return reject('too_far');
    if (instance.tick < (whistleReady.get(dog) ?? 0)) return reject('cooldown');
    whistleReady.set(dog, instance.tick + instance.ticksFor(config.whistleCooldownMs));
    const team = ctx.has('parties') ? ctx.use('parties').members(dog) : [];
    const here = [dog, ...team.filter((mate) => mate !== dog && instance.entities.has(mate, PlayerControlled))];
    ctx.notify(Whistled, { entity: dog, tile: { x, y, floor: at.floor }, ms: config.whistleMs }, here);
    return OK;
  });
  // Every copy counts its own ticks.
  ctx.onPlayerArrive((_instance, dog) => void whistleReady.delete(dog));
  ctx.onPlayerLeave((_instance, dog) => void whistleReady.delete(dog));

  ctx.system(
    defineSystem({
      id: 'flock:think',
      run(instance) {
        const flock = flocks.get(instance);
        if (flock === undefined || flock.held) return;
        // R2: a beat is as long as a step.
        const beatTicks = instance.ticksFor(config.stepMs);
        const age = instance.tick - flock.origin;
        if (age % beatTicks === 0) think(instance, flock, age / beatTicks);
      },
    }),
  );

  return {
    config,
    stockOf: (instance, id) => stock.get(instance.entities.get(id, Animal)?.stock ?? ''),
    animals: (instance) => instance.entities.with(Animal),
    // A course without a release point has nothing to wait for.
    isStocked: (instance) => stocked.has(instance) || wants(instance) === 0,
    alarm: (instance, animal) => flocks.get(instance)?.minds.get(animal)?.alarm ?? 0,
    setAlarm(instance, animal, alarm) {
      const mind = flocks.get(instance)?.minds.get(animal);
      if (mind !== undefined) mind.alarm = Math.min(Math.max(alarm, 0), MOST_ALARM);
    },
    drawBy(which) {
      day = which;
    },
    settleOn(isSettling) {
      settling.push(isSettling);
    },
    spawn(instance, stockId, at) {
      const def = stock.get(stockId);
      if (def === undefined) throw new Error(`flock: no stock ${stockId}`);
      if (!instance.isFree(at.x, at.y, at.floor)) return null;
      return spawn(instance, stockId, def, at);
    },
    remove(instance, animal) {
      if (!instance.entities.has(animal, Animal)) return;
      flocks.get(instance)?.minds.delete(animal);
      instance.entities.destroy(animal);
    },
    clear,
    reset(instance) {
      clear(instance);
      if (stocked.has(instance)) release(instance);
    },
    hold(instance, still) {
      if (still) held.add(instance);
      else held.delete(instance);
      const flock = flockOf(instance);
      flock.held = still;
      flock.origin = instance.tick;
    },
  };
});
