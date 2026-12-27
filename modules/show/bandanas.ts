import { PartyJoined, PartyLeft } from '@flagstone-engine/parties/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { Sprite } from '@flagstone-engine/sim';
import type { showModule } from './shared.ts';

/**
 * R42: each dog in a team wears a bandana of its own colour, handed out in
 * the order they join. A dog keeps its colour while it is in the team, even
 * when another leaves or becomes the leader. A dog without a team wears the
 * first colour.
 */
export function handOutBandanas(ctx: ServerContext<typeof showModule>): void {
  const { bandanas } = ctx.config;
  if (bandanas.length === 0) return;
  const parties = ctx.has('parties') ? ctx.use('parties') : undefined;
  /** The team a dog got its colour in, and which colour. */
  const worn = new Map<EntityId, { readonly party: number; readonly colour: number }>();

  const dress = (dog: EntityId): void => {
    const entities = ctx.world.instanceOf(dog)?.entities;
    const sprite = entities?.get(dog, Sprite);
    const party = parties?.partyOf(dog);
    if (parties === undefined || party === undefined) worn.delete(dog);
    else {
      const taken = (): readonly number[] =>
        parties.members(dog).flatMap((mate) => {
          const theirs = worn.get(mate);
          return theirs?.party === party ? [theirs.colour] : [];
        });
      for (const mate of parties.members(dog)) {
        if (worn.get(mate)?.party === party) continue;
        const free = bandanas.findIndex((_, colour) => !taken().includes(colour));
        worn.set(mate, { party, colour: Math.max(free, 0) });
      }
    }
    // ENGINE-GAP: https://github.com/djcrafter999/herdwise/issues/138. A sheet for each colour, because one entity can't be tinted.
    const spriteId = bandanas[worn.get(dog)?.colour ?? 0];
    if (entities !== undefined && sprite !== undefined && spriteId !== undefined && sprite.spriteId !== spriteId)
      entities.set(dog, Sprite, { ...sprite, spriteId });
  };

  // The engine saves a dog's sprite, so one can come back in the colour of a team it has left.
  ctx.onPlayerArrive((_instance, dog) => dress(dog));
  ctx.onPlayerLeave((_instance, dog) => {
    worn.delete(dog);
  });
  const redress = (dog: number): void => {
    for (const mate of parties?.members(dog as EntityId) ?? []) dress(mate);
  };
  ctx.on(PartyJoined, (_instance, { entity }) => redress(entity));
  ctx.on(PartyLeft, (_instance, { entity }) => redress(entity));
}
