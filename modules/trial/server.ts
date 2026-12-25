import type { EntityId, PlacedEntity } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import {
  Blocker,
  defineSystem,
  type EventDef,
  type MapInstance,
  Name,
  OK,
  PlayerControlled,
  Position,
  reject,
  Sprite,
  Unsaved,
} from '@flagstone-engine/sim';
import {
  Bell,
  type Course,
  Ended,
  type Phase,
  Post,
  type Result,
  Started,
  type TrialApi,
  trialModule,
  UseIntent,
} from './shared.ts';

/** The copy the engine makes of every map at boot. No team ever runs in it. */
const SHARED = 'shared';

const POST_NAMES = { start: 'Start post' } as const;

/** One course copy's run. */
interface Run {
  readonly id: string;
  readonly course: Course;
  phase: Phase;
  until: number | null;
  result: Result | null;
}

export const trial = defineServer(trialModule, (ctx): TrialApi => {
  const { config } = ctx;
  const courses = ctx.content('courses');
  const rings = ctx.placed('herdwise:handlers_ring');
  const startPosts = ctx.placed('herdwise:start_post');
  const runs = new Map<MapInstance, Run>();

  const dogsOn = (instance: MapInstance): readonly EntityId[] => instance.entities.with(PlayerControlled, Position);

  /** Tells the other modules, and the players on this copy. */
  const announce = <E extends EventDef>(instance: MapInstance, event: E, data: Parameters<typeof ctx.notify<E['schema']>>[1]) => {
    instance.events.emit(event, data);
    ctx.notify(event, data, dogsOn(instance));
  };

  const ringOf = (instance: MapInstance) => rings.find((ring) => ring.mapId === instance.mapId);

  const setRing = (instance: MapInstance, open: boolean): void => {
    const ring = ringOf(instance);
    const layer = instance.map.meta.layers[0]?.id;
    if (ring === undefined || layer === undefined) return;
    for (const { x, y } of ring.props.mouth) {
      if (open) instance.clearTile(x, y, ring.entity.floor, layer);
      else instance.setTile(x, y, ring.entity.floor, layer, ring.props.fence);
    }
  };

  const inRing = (instance: MapInstance, dog: EntityId): boolean => {
    const ring = ringOf(instance);
    const pos = instance.entities.get(dog, Position);
    if (ring === undefined || pos === undefined) return false;
    const dx = pos.x - ring.entity.x;
    const dy = pos.y - ring.entity.y;
    return pos.floor === ring.entity.floor && dx >= 0 && dy >= 0 && dx < ring.props.width && dy < ring.props.height;
  };

  const placePost = (instance: MapInstance, kind: keyof typeof POST_NAMES, at: PlacedEntity): void => {
    const id = instance.entities.create();
    instance.entities.set(id, Unsaved, {});
    instance.entities.set(id, Position, { x: at.x, y: at.y, floor: at.floor, facing: 'south' });
    instance.entities.set(id, Sprite, { spriteId: config.postSprite, animation: kind });
    instance.entities.set(id, Blocker, { movement: true, sight: false });
    instance.entities.set(id, Name, { name: POST_NAMES[kind] });
    instance.entities.set(id, Post, { kind });
  };

  ctx.onInstanceCreated((instance) => {
    const course = courses.get(instance.mapId);
    if (course === undefined || instance.instanceKey === SHARED) return;
    runs.set(instance, { id: instance.mapId, course, phase: 'waiting', until: null, result: null });
    setRing(instance, false);
    for (const post of startPosts) if (post.mapId === instance.mapId) placePost(instance, 'start', post.entity);
  });
  ctx.onInstanceReleased((instance) => {
    runs.delete(instance);
  });

  /** The post on or beside a dog's tile. */
  const postBeside = (instance: MapInstance, dog: EntityId) => {
    const pos = instance.entities.get(dog, Position);
    if (pos === undefined) return undefined;
    for (const id of instance.entities.with(Post, Position)) {
      const at = instance.entities.get(id, Position);
      if (at === undefined || at.floor !== pos.floor) continue;
      if (Math.max(Math.abs(at.x - pos.x), Math.abs(at.y - pos.y)) <= 1) return instance.entities.get(id, Post)?.kind;
    }
    return undefined;
  };

  /** R30: the leader starts the run when every dog on the course is in the ring. */
  const start = (instance: MapInstance, run: Run, dog: EntityId) => {
    if (run.phase === 'over') return reject('over');
    if (run.phase !== 'waiting') return reject('running');
    const leader = ctx.has('parties') ? ctx.use('parties').leader(dog) : undefined;
    if (leader !== undefined && leader !== dog) return reject('not_leader');
    if (!dogsOn(instance).every((id) => inRing(instance, id))) return reject('not_in_ring');
    run.phase = 'bell';
    run.until = instance.tick + instance.ticksFor(config.bellMs);
    announce(instance, Bell, { course: run.id });
    return OK;
  };

  ctx.intent(UseIntent, (instance, dog) => {
    const run = runs.get(instance);
    const post = postBeside(instance, dog);
    if (run === undefined || post === undefined) return reject('no_post');
    return start(instance, run, dog);
  });

  const end = (instance: MapInstance, run: Run, reason: Result['reason']): void => {
    const ticksLeft = Math.max(0, (run.until ?? instance.tick) - instance.tick);
    run.phase = 'over';
    run.until = null;
    run.result = { course: run.id, reason, secondsLeft: Math.floor(ticksLeft / instance.ticksFor(1000)) };
    announce(instance, Ended, run.result);
  };

  ctx.system(
    defineSystem({
      id: 'trial:clock',
      run(instance) {
        const run = runs.get(instance);
        if (run === undefined || run.until === null || instance.tick < run.until) return;
        if (run.phase === 'bell') {
          run.phase = 'running';
          run.until = instance.tick + instance.ticksFor(run.course.clockS * 1000);
          setRing(instance, true);
          announce(instance, Started, { course: run.id, endTick: run.until });
        } else if (run.phase === 'running') end(instance, run, 'time');
      },
    }),
  );

  return { config, run: (instance) => runs.get(instance) };
});
