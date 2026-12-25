import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { defineSystem, hashString, type MapInstance, Name, PlayerControlled, Position, Rng } from '@flagstone-engine/sim';
import { Animal, Barked, BowledOver, Charged, Crouch, type Status, Stirred, Stuck } from '../flock/shared.ts';
import { distance } from '../flock/think.ts';
import { Bell, Ended, GateCleared, GateMissed, Lost, MinuteLeft, Reset, Strayed } from '../trial/shared.ts';
import type { Boards } from './boards.ts';
import { type Cue, fill, fitting, moreImportant, type Remark } from './commentary.ts';
import type { showModule } from './shared.ts';

/** Animals held or bolting at once that are worth a remark (docs/content.md). */
const CROWD = 3;

/** The commentator, as heard on one course copy. */
interface Booth {
  /** Its own random numbers, so that what is said never changes what the flock does. */
  readonly rng: Rng;
  /** The tick from which the next line may be said. */
  free: number;
  waiting: Remark | null;
  /** The score, kept back until the end of the run has been told. */
  result: { readonly tick: number; readonly remark: Remark } | null;
  /** The line last used for each cue. */
  readonly last: Map<Cue, string>;
  lifted: boolean;
  held: boolean;
  bolting: boolean;
}

export interface Booths {
  /** Lets somebody else speak to the dogs on a copy, if nothing was said there just now and nothing waits. The next line has to wait then. */
  giveTurn(instance: MapInstance): boolean;
}

/** R40: the commentator speaks to the dogs on a course copy about what happens there. */
export function openBooths(ctx: ServerContext<typeof showModule>, boards: Pick<Boards, 'scarsdale'>): Booths {
  const { commentary } = ctx.config;
  if (commentary === undefined) return { giveTurn: () => true };
  const lines = ctx.content('lines');
  const chat = ctx.use('chat');
  const flock = ctx.use('flock');
  const trial = ctx.use('trial');
  const booths = new Map<MapInstance, Booth>();
  ctx.onInstanceReleased((instance) => {
    booths.delete(instance);
  });

  const boothOf = (instance: MapInstance): Booth => {
    let booth = booths.get(instance);
    if (booth === undefined) {
      const seed = Number.parseInt(hashString(`${instance.mapId}:commentary`).slice(0, 8), 16);
      booth = { rng: new Rng(seed), free: instance.tick, waiting: null, result: null, last: new Map(), lifted: false, held: false, bolting: false };
      booths.set(instance, booth);
    }
    return booth;
  };

  const remark = (instance: MapInstance, next: Remark): void => {
    const booth = boothOf(instance);
    booth.waiting = moreImportant(booth.waiting, next);
  };
  const running = (instance: MapInstance): boolean => trial.run(instance)?.phase === 'running';

  ctx.on(Bell, (instance) => {
    const booth = boothOf(instance);
    booth.lifted = false;
    booth.held = false;
    booth.bolting = false;
    remark(instance, { cue: 'start', facts: { total: flock.animals(instance).length } });
  });
  ctx.on(Stirred, (instance) => {
    const booth = boothOf(instance);
    if (booth.lifted || !running(instance)) return;
    booth.lifted = true;
    remark(instance, { cue: 'lift', facts: {} });
  });
  ctx.on(Barked, (instance, { entity }) => {
    if (running(instance)) remark(instance, { cue: 'bark', facts: { dog: nameOf(instance, entity as EntityId) } });
  });
  ctx.on(Stuck, (instance, { status }) => {
    if (running(instance)) remark(instance, { cue: 'bog', when: status === 'bogged' ? 'bogged' : 'ground', facts: {} });
  });
  ctx.on(GateCleared, (instance, { gate }) => remark(instance, { cue: 'gate', when: 'through', facts: { gate } }));
  ctx.on(GateMissed, (instance, { gate }) => remark(instance, { cue: 'gate', when: 'missed', facts: { gate } }));
  ctx.on(Strayed, (instance) => remark(instance, { cue: 'stray', facts: {} }));
  ctx.on(Lost, (instance) => remark(instance, { cue: 'lost', facts: {} }));

  ctx.on(Charged, (instance, { dog }) => {
    if (running(instance)) remark(instance, { cue: 'charge', when: 'charge', facts: { dog: nameOf(instance, dog as EntityId) } });
  });
  ctx.on(BowledOver, (instance, { entity }) => {
    if (running(instance)) remark(instance, { cue: 'charge', when: 'bowled', facts: { dog: nameOf(instance, entity as EntityId) } });
  });

  const count = (instance: MapInstance) => ({ penned: trial.penned(instance), total: trial.run(instance)?.total ?? 0 });
  ctx.on(MinuteLeft, (instance) => remark(instance, { cue: 'time', when: 'minute', facts: count(instance) }));
  ctx.on(Ended, (instance, { reason, penned, total, secondsLeft, score, rosette }) => {
    if (reason === 'time') remark(instance, { cue: 'time', when: 'up', facts: { penned, total } });
    else remark(instance, { cue: 'pen', when: penned === total ? 'all' : 'some', facts: { penned, total, time: secondsLeft } });
    const theirs = boards.scarsdale(instance.mapId) ?? Number.POSITIVE_INFINITY;
    const when = rosette === null ? 'none' : score > theirs ? 'scarsdale' : rosette;
    boothOf(instance).result = {
      tick: instance.tick + instance.ticksFor(commentary.resultMs),
      remark: { cue: 'result', when, facts: { score } },
    };
  });
  // The next run has nothing to do with the last one's score.
  ctx.on(Reset, (instance) => {
    const booth = boothOf(instance);
    booth.waiting = null;
    booth.result = null;
  });

  const nameOf = (instance: MapInstance, id: EntityId): string => instance.entities.get(id, Name)?.name ?? 'the dog';

  /** The animals held by a dog, and those that bolt: worth a remark as they become a crowd. */
  const watch = (instance: MapInstance, booth: Booth): void => {
    const which = (check: (animal: { readonly gait: string; readonly status: Status | null }) => boolean): EntityId[] =>
      flock.animals(instance).filter((id) => {
        const animal = instance.entities.get(id, Animal);
        return animal !== undefined && check(animal);
      });
    const held = which((animal) => animal.status === 'held');
    if (held.length >= CROWD && !booth.held) {
      const dog = holderOf(instance, held);
      if (dog !== undefined) remark(instance, { cue: 'hold', facts: { dog: nameOf(instance, dog) } });
    }
    booth.held = held.length >= CROWD;
    const bolting = which((animal) => animal.gait === 'bolt').length >= CROWD;
    if (bolting && !booth.bolting) remark(instance, { cue: 'bolt', facts: {} });
    booth.bolting = bolting;
  };

  /** The crouched dog nearest to a held animal. */
  const holderOf = (instance: MapInstance, held: readonly EntityId[]): EntityId | undefined => {
    const places = held.flatMap((id) => instance.entities.get(id, Position) ?? []);
    const far = (dog: EntityId): number => {
      const at = instance.entities.get(dog, Position);
      return at === undefined ? Number.POSITIVE_INFINITY : Math.min(...places.map((place) => distance(at, place)));
    };
    return instance.entities
      .with(PlayerControlled, Crouch)
      .filter((dog) => instance.entities.get(dog, Crouch)?.down === true)
      .sort((a, b) => far(a) - far(b))[0];
  };

  const say = (instance: MapInstance, booth: Booth, { cue, when, facts }: Remark): void => {
    const set = lines.get(commentary.sets[cue]);
    if (set === undefined) return;
    const all = fitting(set, { cue, when, facts }, lines.get(commentary.courses[instance.mapId] ?? ''));
    // Not the same line twice running, while there is another.
    const fresh = all.filter((line) => line !== booth.last.get(cue));
    const choice = fresh.length > 0 ? fresh : all;
    const line = choice[booth.rng.int(0, choice.length - 1)];
    if (line === undefined) return;
    booth.last.set(cue, line);
    chat.system(`${commentary.name}: ${fill(line, facts)}`, instance.entities.with(PlayerControlled));
    booth.free = instance.tick + instance.ticksFor(commentary.everyMs);
  };

  ctx.system(
    defineSystem({
      id: 'show:commentary',
      after: ['trial:clock'],
      run(instance) {
        const booth = booths.get(instance);
        if (booth === undefined) return;
        if (running(instance)) watch(instance, booth);
        if (booth.result !== null && booth.waiting === null && instance.tick >= booth.result.tick) {
          booth.waiting = booth.result.remark;
          booth.result = null;
        }
        if (booth.waiting === null || instance.tick < booth.free) return;
        const next = booth.waiting;
        booth.waiting = null;
        say(instance, booth, next);
      },
    }),
  );

  return {
    giveTurn(instance) {
      const booth = booths.get(instance);
      if (booth === undefined) return true;
      if (booth.waiting !== null || booth.result !== null || instance.tick < booth.free) return false;
      booth.free = instance.tick + instance.ticksFor(commentary.everyMs);
      return true;
    },
  };
}
