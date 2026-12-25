import type { EntityId } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import { Blocker, type MapInstance, Name, OK, Position, reject, Sprite, Unsaved } from '@flagstone-engine/sim';
import { handOutBandanas } from './bandanas.ts';
import { openBooths } from './booth.ts';
import { keepCards } from './cards.ts';
import { Folk, type ShowApi, showModule, TalkIntent } from './shared.ts';

export const show = defineServer(showModule, (ctx): ShowApi => {
  const lines = ctx.content('lines');
  const placed = ctx.placed('herdwise:show_folk');
  const chat = ctx.use('chat');
  /** How many lines of each set a player has heard. Forgotten when the player leaves. */
  const heard = new Map<EntityId, Map<string, number>>();

  const placeFolk = (instance: MapInstance): void => {
    for (const { mapId, entity: at, props } of placed) {
      if (mapId !== instance.mapId) continue;
      const id = instance.entities.create();
      instance.entities.set(id, Unsaved, {});
      instance.entities.set(id, Position, { x: at.x, y: at.y, floor: at.floor, facing: 'south' });
      instance.entities.set(id, Sprite, { spriteId: props.sprite, animation: 'idle' });
      instance.entities.set(id, Blocker, { movement: true, sight: false });
      instance.entities.set(id, Name, { name: props.name });
      instance.entities.set(id, Folk, { lines: props.lines });
    }
  };
  // The shared copies are there before the modules, and are not announced.
  for (const instance of ctx.world.instances.list()) placeFolk(instance);
  ctx.onInstanceCreated(placeFolk);
  ctx.onPlayerLeave((_instance, player) => {
    heard.delete(player);
  });

  // Each click gives the next line of the set, and the first one again after the last.
  ctx.intent(TalkIntent, (instance, player, { entity }) => {
    const id = entity as EntityId;
    const folk = instance.entities.get(id, Folk);
    const at = instance.entities.get(id, Position);
    const from = instance.entities.get(player, Position);
    const set = folk === undefined ? undefined : lines.get(folk.lines)?.lines;
    if (folk === undefined || set === undefined || at === undefined || from === undefined) return reject('not_folk');
    if (at.floor !== from.floor || Math.max(Math.abs(at.x - from.x), Math.abs(at.y - from.y)) > 1) return reject('too_far');
    const counts = heard.get(player) ?? new Map<string, number>();
    heard.set(player, counts);
    const count = counts.get(folk.lines) ?? 0;
    counts.set(folk.lines, count + 1);
    const line = set[count % set.length];
    if (line !== undefined) chat.system(`${instance.entities.get(id, Name)?.name}: ${line.text}`, [player]);
    return OK;
  });

  const cards = keepCards(ctx);
  openBooths(ctx);
  handOutBandanas(ctx);

  return { config: ctx.config, folk: (instance) => instance.entities.with(Folk), card: cards.of, grant: cards.grant };
});
