import { type EntityId, z } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type MapInstance, Name, PlayerControlled } from '@flagstone-engine/sim';
import { Ended } from '../trial/shared.ts';
import type { Boards } from './boards.ts';
import type { Calendar } from './calendar.ts';
import { EMPTY_CARD, withRun } from './kennel.ts';
import type { Season } from './season.ts';
import { KennelCard, type KennelCardValue, type Met, type SeasonPrize, type showModule } from './shared.ts';

export interface Cards {
  of(player: EntityId): KennelCardValue;
  /** Puts an entry on a card. False if there is no such entry or player. */
  grant(player: EntityId, entry: string): boolean;
  /** Gives characters, logged in or not, the entries that a season gives for something. */
  award(names: readonly string[], prize: SeasonPrize): void;
  /** Notes that a dog has seen or done something on a course. */
  meet(player: EntityId, what: Met): void;
  /** Calls back for a character that plays for the first time, once it has its card. */
  onNewcomer(greet: (player: EntityId) => void): void;
}

/** What the store holds under `won:<name>`: card entries that seasons have given a character. */
const WonSchema = z.strictObject({ version: z.literal(1), entries: z.array(z.string()) });

/** The kennel cards: one for each character, saved with it. */
export function keepCards(ctx: ServerContext<typeof showModule>, boards: Boards, calendar: Calendar, season: Season): Cards {
  const entries = ctx.content('card_entries');
  const trial = ctx.use('trial');

  const nameOf = (player: EntityId): string => ctx.world.instanceOf(player)?.entities.get(player, Name)?.name ?? '';
  const of = (player: EntityId): KennelCardValue =>
    ctx.world.instanceOf(player)?.entities.get(player, KennelCard) ?? EMPTY_CARD;
  const write = (instance: MapInstance, player: EntityId, card: KennelCardValue): void => {
    instance.entities.set(player, KennelCard, card);
  };

  // What a season gave stays in the store, so that no crash can lose it on its way to a card.
  const wonBy = (name: string): readonly string[] => WonSchema.parse(ctx.store.get(`won:${name}`) ?? { version: 1, entries: [] }).entries;
  /** Puts on a card what the season says of its character. */
  const refresh = (player: EntityId): void => {
    const instance = ctx.world.instanceOf(player);
    const card = of(player);
    const points = season.points(nameOf(player));
    const won = wonBy(nameOf(player)).filter((id) => !card.entries.includes(id));
    if (instance === undefined || (card.points === points && won.length === 0)) return;
    write(instance, player, { ...card, points, entries: [...card.entries, ...won] });
  };

  const greeters: ((player: EntityId) => void)[] = [];
  ctx.onPlayerEnter((instance, player) => {
    const isNew = !instance.entities.has(player, KennelCard);
    if (isNew) write(instance, player, EMPTY_CARD);
    // Whatever was paid while the character was away.
    refresh(player);
    if (isNew) for (const greet of greeters) greet(player);
  });
  calendar.onDayBegin(() => {
    for (const { entity } of ctx.players()) refresh(entity);
  });

  ctx.on(Ended, (instance, result) => {
    const course = trial.run(instance)?.course;
    if (course === undefined) return;
    const entered = boards.enter(instance, result);
    const dogs = instance.entities.with(PlayerControlled);
    const beaten = result.score > (boards.scarsdale(result.course) ?? Number.POSITIVE_INFINITY);
    for (const dog of dogs) {
      const isFull = season.note(nameOf(dog), result);
      const card = withRun(of(dog), result, course, entries, entered, beaten);
      write(instance, dog, isFull ? { ...card, fullCard: calendar.today().season } : card);
      if (isFull) award([nameOf(dog)], 'card');
      refresh(dog);
    }
    // At once, so that no crash can leave the cards behind the boards (docs/engine-notes.md, "Saved data").
    ctx.saveNow(dogs);
  });

  const grant = (player: EntityId, entry: string): boolean => {
    const instance = ctx.world.instanceOf(player);
    if (instance === undefined || !entries.has(entry)) return false;
    const card = of(player);
    if (!card.entries.includes(entry)) write(instance, player, { ...card, entries: [...card.entries, entry] });
    return true;
  };
  ctx.command({
    name: 'show:grant',
    role: 'admin',
    usage: '<player> <card entry>',
    description: "Puts an entry on a player's kennel card, such as herdwise:class_nursery.",
    run: ([name, entry]) => {
      const player = name === undefined ? undefined : ctx.findPlayer(name);
      if (player === undefined) return { ok: false, output: `Nobody called ${name ?? ''} is playing.` };
      return entry !== undefined && grant(player.entity, entry)
        ? { ok: true, output: `${player.name} has ${entry}.` }
        : { ok: false, output: `There is no card entry ${entry ?? ''}.` };
    },
  });

  const meet = (player: EntityId, what: Met): void => {
    const instance = ctx.world.instanceOf(player);
    const card = of(player);
    if (instance !== undefined && !card.met.includes(what)) write(instance, player, { ...card, met: [...card.met, what] });
  };

  const award = (names: readonly string[], prize: SeasonPrize): void => {
    const prizes = [...entries].flatMap(([id, { when }]) => (when.season === prize ? [id] : []));
    for (const name of names) ctx.store.set(`won:${name}`, { version: 1, entries: [...new Set([...wonBy(name), ...prizes])] });
  };

  return { of, grant, award, meet, onNewcomer: (greet) => void greeters.push(greet) };
}
