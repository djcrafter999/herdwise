import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type MapInstance, PlayerControlled } from '@flagstone-engine/sim';
import { Ended } from '../trial/shared.ts';
import type { Boards } from './boards.ts';
import { EMPTY_CARD, withRun } from './kennel.ts';
import { KennelCard, type KennelCardValue, type showModule } from './shared.ts';

export interface Cards {
  of(player: EntityId): KennelCardValue;
  /** Puts an entry on a card. False if there is no such entry or player. */
  grant(player: EntityId, entry: string): boolean;
}

/** The kennel cards: one for each character, saved with it. */
export function keepCards(ctx: ServerContext<typeof showModule>, boards: Boards): Cards {
  const entries = ctx.content('card_entries');
  const trial = ctx.use('trial');

  const of = (player: EntityId): KennelCardValue =>
    ctx.world.instanceOf(player)?.entities.get(player, KennelCard) ?? EMPTY_CARD;
  const write = (instance: MapInstance, player: EntityId, card: KennelCardValue): void => {
    instance.entities.set(player, KennelCard, card);
  };

  ctx.onPlayerEnter((instance, player) => {
    if (!instance.entities.has(player, KennelCard)) write(instance, player, EMPTY_CARD);
  });

  ctx.on(Ended, (instance, result) => {
    const course = trial.run(instance)?.course;
    if (course === undefined) return;
    const entered = boards.enter(instance, result);
    const dogs = instance.entities.with(PlayerControlled);
    for (const dog of dogs) write(instance, dog, withRun(of(dog), result, course, entries, entered));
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

  return { of, grant };
}
