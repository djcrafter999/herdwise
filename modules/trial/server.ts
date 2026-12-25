import type { EntityId, PlacedEntity } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import {
  Blocker,
  defineSystem,
  type EventDef,
  type MapInstance,
  MovedEvent,
  Name,
  OK,
  PlayerControlled,
  Position,
  reject,
  Sprite,
  Unsaved,
} from '@flagstone-engine/sim';
import { Animal, Barked, Emptied } from '../flock/shared.ts';
import { classOf, rosetteOf, scoreOf } from './score.ts';
import {
  Bell,
  Card,
  type CardValue,
  type Course,
  Ended,
  GateCleared,
  GateMissed,
  GatePassed,
  Lost,
  MinuteLeft,
  PenClosed,
  type Phase,
  Post,
  Reset,
  type Result,
  Started,
  Strayed,
  type TrialApi,
  trialModule,
  UseIntent,
} from './shared.ts';
import { type Astray, newStrays, type StrayRule } from './strays.ts';

/** The copy the engine makes of every map at boot. No team ever runs in it. */
const SHARED = 'shared';

/** R9: the calm a run starts with. */
const MOST_CALM = 100;

const POST_NAMES = { start: 'Start post', pen: 'Pen post' } as const;

interface Tile {
  readonly x: number;
  readonly y: number;
}

/** Where an animal is on its way through the gates. */
interface Progress {
  at: Tile;
  /** The gate it is standing in and came into from the right side, or 0. */
  entered: number;
  /** The last gate it has passed, or 0. */
  passed: number;
  readonly astray: Astray;
}

const DIRECTIONS = {
  north: { x: 0, y: -1 },
  east: { x: 1, y: 0 },
  south: { x: 0, y: 1 },
  west: { x: -1, y: 0 },
} as const;

/** Whether a tile is in the `width` x `height` area whose top left tile is `area.entity`. */
const covers = (
  area: { readonly entity: PlacedEntity; readonly props: { readonly width: number; readonly height: number } },
  tile: Tile & { readonly floor?: number },
): boolean => {
  const dx = tile.x - area.entity.x;
  const dy = tile.y - area.entity.y;
  if (tile.floor !== undefined && tile.floor !== area.entity.floor) return false;
  return dx >= 0 && dy >= 0 && dx < area.props.width && dy < area.props.height;
};

/** One course copy's run. */
interface Run {
  readonly id: string;
  readonly course: Course;
  phase: Phase;
  until: number | null;
  result: Result | null;
  gatePoints: number;
  total: number;
  /** R9: ticks that animals have spent bolting, added up. */
  boltTicks: number;
  calm: number;
  strays: number;
  lost: number;
  /** R29: the most dogs on the course at once since the bell. */
  dogs: number;
  barks: number;
  readonly progress: Map<EntityId, Progress>;
}

export const trial = defineServer(trialModule, (ctx): TrialApi => {
  const { config } = ctx;
  const courses = ctx.content('courses');
  const rings = ctx.placed('herdwise:handlers_ring');
  const startPosts = ctx.placed('herdwise:start_post');
  const gates = ctx.placed('herdwise:gate');
  const pens = ctx.placed('herdwise:pen');
  const edges = ctx.placed('herdwise:escape_edge');
  const penPosts = ctx.placed('herdwise:pen_post');
  const flock = ctx.use('flock');
  const runs = new Map<MapInstance, Run>();

  const dogsOn = (instance: MapInstance): readonly EntityId[] => instance.entities.with(PlayerControlled, Position);

  /** Tells the other modules, and the players on this copy. */
  const announce = <E extends EventDef>(instance: MapInstance, event: E, data: Parameters<typeof ctx.notify<E['schema']>>[1]) => {
    instance.events.emit(event, data);
    ctx.notify(event, data, dogsOn(instance));
  };

  /** A sound for every dog on this copy, wherever it stands. */
  const sound = (instance: MapInstance, which: keyof NonNullable<typeof config.sounds>): void => {
    if (config.sounds !== undefined && ctx.has('audio')) ctx.use('audio').play(config.sounds[which], null, dogsOn(instance));
  };

  const ringOf = (instance: MapInstance) => rings.find((ring) => ring.mapId === instance.mapId);

  const penOf = (instance: MapInstance) => pens.find((pen) => pen.mapId === instance.mapId);

  /** Opens or shuts the mouth of the ring or the pen. The engine moves anyone in a mouth that shuts to a free tile. */
  const setMouth = (instance: MapInstance, area: ReturnType<typeof ringOf | typeof penOf>, open: boolean): void => {
    const layer = instance.map.meta.layers[0]?.id;
    if (area === undefined || layer === undefined) return;
    for (const { x, y } of area.props.mouth) {
      if (open) instance.clearTile(x, y, area.entity.floor, layer);
      else instance.setTile(x, y, area.entity.floor, layer, area.props.fence);
    }
  };

  /** R16: the animals that stand inside the pen now. One that walks out again doesn't count. */
  const penned = (instance: MapInstance): number => {
    const pen = penOf(instance);
    if (pen === undefined) return 0;
    return flock.animals(instance).filter((id) => {
      const pos = instance.entities.get(id, Position);
      return pos !== undefined && covers(pen, pos);
    }).length;
  };

  // R16: alarm falls faster in the pen.
  flock.settleOn((instance, at) => {
    const pen = penOf(instance);
    return pen !== undefined && covers(pen, at);
  });

  const inRing = (instance: MapInstance, dog: EntityId): boolean => {
    const ring = ringOf(instance);
    const pos = instance.entities.get(dog, Position);
    return ring !== undefined && pos !== undefined && covers(ring, pos);
  };

  /** Puts a dog that is outside the ring into it. */
  const toRing = (instance: MapInstance, dog: EntityId): void => {
    const ring = ringOf(instance);
    if (ring === undefined || inRing(instance, dog)) return;
    const { x, y, floor } = ring.entity;
    const middle = { x: x + Math.floor(ring.props.width / 2), y: y + Math.floor(ring.props.height / 2), floor };
    instance.requestTransfer(dog, { map: instance.mapId, ...middle });
  };
  // R39: a dog that logs in where it left off can find a fresh copy, with the ring shut and itself outside.
  ctx.onPlayerArrive((instance, dog) => {
    if (runs.get(instance)?.phase === 'waiting') toRing(instance, dog);
  });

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
    runs.set(instance, { id: instance.mapId, course, phase: 'waiting', until: null, result: null, gatePoints: 0, total: 0, boltTicks: 0, calm: MOST_CALM, strays: 0, lost: 0, dogs: 0, barks: 0, progress: new Map() });
    setMouth(instance, ringOf(instance), false);
    flock.hold(instance, true);
    for (const post of startPosts) if (post.mapId === instance.mapId) placePost(instance, 'start', post.entity);
    for (const post of penPosts) if (post.mapId === instance.mapId) placePost(instance, 'pen', post.entity);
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

  /** R31: puts the course back exactly as it began, with every dog in the ring and the flock where it stood. */
  const reset = (instance: MapInstance, run: Run): void => {
    run.phase = 'waiting';
    run.until = null;
    run.result = null;
    run.gatePoints = 0;
    run.total = 0;
    run.boltTicks = 0;
    run.calm = MOST_CALM;
    run.strays = 0;
    run.lost = 0;
    run.dogs = 0;
    run.barks = 0;
    run.progress.clear();
    setMouth(instance, penOf(instance), true);
    setMouth(instance, ringOf(instance), false);
    for (const dog of dogsOn(instance)) toRing(instance, dog);
    flock.reset(instance);
    flock.hold(instance, true);
    announce(instance, Reset, { course: run.id });
  };
  // R37: with its last dog gone and its animals too, a run is over without a result.
  ctx.on(Emptied, (instance) => {
    const run = runs.get(instance);
    if (run !== undefined) reset(instance, run);
  });

  /** R30: the leader starts the run when every dog on the course is in the ring. */
  const start = (instance: MapInstance, run: Run, dog: EntityId) => {
    if (run.phase === 'bell' || run.phase === 'running') return reject('running');
    // R39: a dog that has dropped out of its team is still on the copy, and has no say there.
    const leaders = ctx.has('parties') ? dogsOn(instance).flatMap((id) => ctx.use('parties').leader(id) ?? []) : [];
    if (leaders.length > 0 && !leaders.includes(dog)) return reject('not_leader');
    if (run.phase === 'over') {
      reset(instance, run);
      return OK;
    }
    if (!flock.isStocked(instance)) return reject('not_ready');
    if (!dogsOn(instance).every((id) => inRing(instance, id))) return reject('not_in_ring');
    run.phase = 'bell';
    run.until = instance.tick + instance.ticksFor(config.bellMs);
    announce(instance, Bell, { course: run.id });
    sound(instance, 'bell');
    return OK;
  };

  ctx.intent(UseIntent, (instance, dog) => {
    const run = runs.get(instance);
    const post = postBeside(instance, dog);
    if (run === undefined || post === undefined) return reject('no_post');
    return post === 'start' ? start(instance, run, dog) : closePen(instance, run);
  });

  /** R16: any dog beside the pen post closes the pen, once an animal is inside. */
  const closePen = (instance: MapInstance, run: Run) => {
    if (run.phase !== 'running') return reject('not_running');
    if (penned(instance) === 0) return reject('pen_empty');
    const pen = penOf(instance);
    const post = penPosts.find((at) => at.mapId === instance.mapId)?.entity;
    setMouth(instance, pen, false);
    if (pen !== undefined && post !== undefined) {
      const { entity, props } = pen;
      const middle = { x: entity.x + (props.width - 1) / 2, y: entity.y + (props.height - 1) / 2, floor: entity.floor };
      announce(instance, PenClosed, { post: { x: post.x, y: post.y, floor: post.floor }, pen: middle });
    }
    end(instance, run, 'pen');
    return OK;
  };

  const countStray = (instance: MapInstance, run: Run, entity: EntityId): void => {
    run.strays += 1;
    announce(instance, Strayed, { entity, strays: run.strays });
  };

  /** R19: an animal that leaves the course is one stray, whether or not it was counted as one on its way out. */
  const lose = (instance: MapInstance, run: Run, entity: EntityId, astray: Astray): void => {
    flock.remove(instance, entity);
    run.progress.delete(entity);
    run.lost += 1;
    announce(instance, Lost, { entity, lost: run.lost });
    if (!astray.counted) countStray(instance, run, entity);
  };

  /**
   * R15: an animal scores when it has come into a gate from the right side
   * and steps out on the other, unless it has passed that gate or a later
   * one before.
   */
  ctx.on(MovedEvent, (instance, { entity, x, y }) => {
    const id = entity as EntityId;
    const run = runs.get(instance);
    const progress = run?.progress.get(id);
    if (run === undefined || progress === undefined || !instance.entities.has(id, Animal)) return;
    const from = progress.at;
    const to = { x, y };
    progress.at = to;
    if (run.phase === 'running' && edges.some((edge) => edge.mapId === instance.mapId && covers(edge, to))) {
      lose(instance, run, id, progress.astray);
      return;
    }
    for (const gate of gates) {
      if (gate.mapId !== instance.mapId) continue;
      const { number, direction } = gate.props;
      const way = DIRECTIONS[direction];
      const ahead = (to.x - from.x) * way.x + (to.y - from.y) * way.y > 0;
      const wasIn = covers(gate, from);
      const isIn = covers(gate, to);
      if (!wasIn && isIn) progress.entered = ahead ? number : 0;
      if (!wasIn || isIn) continue;
      const through = ahead && progress.entered === number;
      progress.entered = 0;
      if (!through || progress.passed >= number) continue;
      const { passed } = progress;
      progress.passed = number;
      if (run.phase !== 'running') continue;
      run.gatePoints += config.gatePoints;
      announce(instance, GatePassed, { entity, gate: number, points: config.gatePoints });
      const missed = gates.map((g) => (g.mapId === instance.mapId ? g.props.number : 0)).filter((n) => n > passed && n < number);
      for (const gate of missed) announce(instance, GateMissed, { entity, gate });
      const behind = [...run.progress].some(
        ([animal, other]) =>
          other.passed < number &&
          instance.entities.has(animal, Animal) && Math.hypot(other.at.x - to.x, other.at.y - to.y) <= flock.config.strayDistance,
      );
      if (!behind) announce(instance, GateCleared, { entity, gate: number });
    }
  });

  /** Starts following the animals on the course, from where they stand. */
  const follow = (instance: MapInstance, run: Run): void => {
    run.progress.clear();
    for (const id of flock.animals(instance)) {
      const pos = instance.entities.get(id, Position);
      if (pos !== undefined) run.progress.set(id, { at: { x: pos.x, y: pos.y }, entered: 0, passed: 0, astray: { since: null, counted: false } });
    }
    run.total = run.progress.size;
  };

  const countDogs = (instance: MapInstance, run: Run): void => {
    run.dogs = Math.max(run.dogs, dogsOn(instance).length);
  };
  ctx.on(Barked, (instance) => {
    const run = runs.get(instance);
    if (run?.phase === 'running') run.barks += 1;
  });

  const end = (instance: MapInstance, run: Run, reason: Result['reason']): void => {
    const ticksLeft = Math.max(0, (run.until ?? instance.tick) - instance.tick);
    run.phase = 'over';
    run.until = null;
    const outcome = {
      secondsLeft: Math.floor(ticksLeft / instance.ticksFor(1000)),
      penned: penned(instance),
      total: run.total,
      strays: run.strays,
      lost: run.lost,
      gatePoints: run.gatePoints,
      calm: run.calm,
    };
    const sum = scoreOf(outcome, config);
    const rosette = rosetteOf({ ...outcome, score: sum.score }, run.course);
    countDogs(instance, run);
    run.result = { course: run.id, reason, ...outcome, ...sum, rosette, dogs: run.dogs, class: classOf(run.dogs), barks: run.barks };
    announce(instance, Ended, run.result);
    if (reason === 'time') sound(instance, 'horn');
  };

  const strayRule: StrayRule = {
    distance: flock.config.strayDistance,
    seconds: flock.config.strayMs / 1000,
    back: flock.config.strayReturn,
    gap: config.groupGap,
  };
  // R18: strays are looked for once a second.
  ctx.system(
    defineSystem({
      id: 'trial:strays',
      before: ['trial:clock'],
      run(instance) {
        const run = runs.get(instance);
        const second = instance.tick / instance.ticksFor(1000);
        if (run?.phase !== 'running' || !Number.isInteger(second)) return;
        const at = new Map([...run.progress].map(([id, animal]) => [id, animal.at]));
        const known = new Map([...run.progress].map(([id, animal]) => [id, animal.astray]));
        for (const id of newStrays(at, known, second, strayRule)) countStray(instance, run, id);
      },
    }),
  );

  // R9: every second that an animal bolts takes 1 from the calm.
  ctx.system(
    defineSystem({
      id: 'trial:calm',
      before: ['trial:clock'],
      run(instance) {
        const run = runs.get(instance);
        if (run?.phase !== 'running') return;
        run.boltTicks += flock.animals(instance).filter((id) => instance.entities.get(id, Animal)?.gait === 'bolt').length;
        run.calm = Math.max(0, MOST_CALM - Math.floor(run.boltTicks / instance.ticksFor(1000)));
      },
    }),
  );

  ctx.system(
    defineSystem({
      id: 'trial:clock',
      run(instance) {
        const run = runs.get(instance);
        if (run === undefined || run.until === null) return;
        countDogs(instance, run);
        if (run.phase === 'running' && run.until - instance.tick === instance.ticksFor(60_000)) {
          announce(instance, MinuteLeft, { course: run.id });
          sound(instance, 'bell');
        }
        if (instance.tick < run.until) return;
        if (run.phase === 'bell') {
          run.phase = 'running';
          run.until = instance.tick + instance.ticksFor(run.course.clockS * 1000);
          setMouth(instance, ringOf(instance), true);
          follow(instance, run);
          flock.hold(instance, false);
          announce(instance, Started, { course: run.id, endTick: run.until });
        } else if (run.phase === 'running') end(instance, run, 'time');
      },
    }),
  );

  /** The first gate that an animal outside the pen still has to pass; null when none has. */
  const nextGate = (instance: MapInstance, run: Run): number | null => {
    const pen = penOf(instance);
    const outside = [...run.progress.values()].filter(({ at }) => pen === undefined || !covers(pen, at));
    const passed = run.progress.size === 0 ? 0 : Math.min(...outside.map((animal) => animal.passed));
    const ahead = gates.filter((g) => g.mapId === instance.mapId && g.props.number > passed).map((g) => g.props.number);
    return ahead.length === 0 ? null : Math.min(...ahead);
  };

  const cardOf = (instance: MapInstance, run: Run): CardValue => ({
    course: run.course.name,
    phase: run.phase === 'waiting' && !flock.isStocked(instance) ? 'queued' : run.phase,
    untilMs: run.until === null ? null : (run.until * 1000) / instance.ticksFor(1000),
    penned: run.result?.penned ?? penned(instance),
    total: run.total === 0 ? flock.animals(instance).length : run.total,
    nextGate: nextGate(instance, run),
    strays: run.strays,
    calm: run.calm,
    result: run.result,
    marks: { blue: run.course.blueMark, red: run.course.redMark },
  });

  // Every dog on a course has the card, whenever it came. It is sent only when something on it changes.
  ctx.system(
    defineSystem({
      id: 'trial:card',
      after: ['trial:clock'],
      run(instance) {
        const run = runs.get(instance);
        const card = { run: run === undefined ? null : cardOf(instance, run) };
        const text = JSON.stringify(card);
        for (const dog of dogsOn(instance))
          if (JSON.stringify(instance.entities.get(dog, Card)) !== text) instance.entities.set(dog, Card, card);
      },
    }),
  );

  return { config, courses, run: (instance) => runs.get(instance), penned };
});
