import { defineClient, type EffectItem, type EffectLine } from '@flagstone-engine/client';
import type { IntentResult } from '@flagstone-engine/sim';
import { Animal, BarkIntent, Crouch, CrouchIntent, flockModule, Reach, Tools } from './shared.ts';

/** Straight pieces in the ring; enough to look round. */
const PIECES = 48;

/** What a refused command tells the player. */
const REFUSALS: Readonly<Record<string, string>> = {
  cooldown: 'Not yet: get your breath back.',
  no_flock: 'There is nothing to work here.',
  not_here: 'Not on the showground. Try the ducks in the paddock.',
};

/** The ring of a crouched dog, which holds animals instead of pressing them (R12). */
const HOLD_COLOR = 0x9ad0ff;

/** Size of the arc that shows when the dog can bark again, in tiles. */
const BREATH_RADIUS = 0.62;

/**
 * The dog's commands, and what is drawn round the player's own dog: a faint
 * ring where the animals of this course feel it (R3), and after a bark an arc
 * that closes as the next one gets ready (R11). A bolting animal has an alarm
 * sign over its head (R9).
 */
export const flock = defineClient(flockModule, (ctx) => {
  const tell = (answer: IntentResult): void => {
    const self = ctx.self();
    if (!answer.ok && self !== null) ctx.floatText(self, REFUSALS[answer.code] ?? answer.code, '#ffffff', 1200);
  };
  ctx.bind('Space', 'Bark', () => void ctx.send(BarkIntent, {}).then(tell));
  ctx.bind('KeyC', 'Crouch or stand up', () => void ctx.send(CrouchIntent, {}).then(tell));
  const isDown = (): boolean => {
    const self = ctx.self();
    return self !== null && ctx.entity(self)?.get(Crouch)?.down === true;
  };
  // A click to walk stands the dog up first, so that one click is enough. A held key asks again by itself.
  ctx.onTileClick((_tile, button) => {
    if (button === 'primary' && isDown()) void ctx.send(CrouchIntent, { down: false });
    return false;
  });

  ctx.effect({
    id: 'flock:breath',
    slot: 'world',
    draw: () => {
      const self = ctx.self();
      if (self === null) return [];
      const tools = ctx.entity(self)?.get(Tools);
      const at = ctx.where(self);
      if (tools === undefined || at === undefined) return [];
      const done = (ctx.clock() - tools.barkedMs) / (tools.barkReadyMs - tools.barkedMs);
      if (!(done >= 0 && done < 1)) return [];
      const point = (i: number) => {
        // From the top, clockwise.
        const angle = (i / PIECES - 0.25) * 2 * Math.PI;
        return { x: at.x + 0.5 + BREATH_RADIUS * Math.cos(angle), y: at.y + 0.5 + BREATH_RADIUS * Math.sin(angle) };
      };
      return Array.from({ length: PIECES }, (_, i): EffectLine => {
        const from = point(i);
        const to = point(i + 1);
        const ready = i < done * PIECES;
        return {
          kind: 'line',
          x1: from.x,
          y1: from.y,
          x2: to.x,
          y2: to.y,
          color: ready ? 0xf4ecd2 : 0x24482f,
          width: 0.1,
          alpha: ready ? 0.95 : 0.6,
          floor: at.floor,
        };
      });
    },
  });
  ctx.effect({
    id: 'flock:alarm',
    slot: 'world',
    draw: () =>
      ctx.entities().flatMap((animal): EffectItem[] => {
        if (animal.get(Animal)?.gait !== 'bolt') return [];
        const at = ctx.where(animal.id);
        if (at === undefined) return [];
        const x = at.x + 0.5;
        const { floor } = at;
        return [
          { kind: 'circle', x, y: at.y - 0.12, r: 0.25, color: 0x1f3324, floor },
          { kind: 'circle', x, y: at.y - 0.12, r: 0.2, color: 0xf2a33a, floor },
          { kind: 'rect', x: x - 0.035, y: at.y - 0.26, w: 0.07, h: 0.16, color: 0x1f3324, floor },
          { kind: 'rect', x: x - 0.035, y: at.y - 0.06, w: 0.07, h: 0.07, color: 0x1f3324, floor },
        ];
      }),
  });
  ctx.effect({
    id: 'flock:reach',
    slot: 'world',
    draw: () => {
      const self = ctx.self();
      if (self === null) return [];
      const reach = ctx.entity(self)?.get(Reach);
      const at = ctx.where(self);
      if (reach === undefined || reach.tiles === 0 || at === undefined) return [];
      const down = isDown();
      const tiles = down ? ctx.config.holdRadius : reach.tiles;
      const point = (i: number) => {
        const angle = (i / PIECES) * 2 * Math.PI;
        return { x: at.x + 0.5 + tiles * Math.cos(angle), y: at.y + 0.5 + tiles * Math.sin(angle) };
      };
      return Array.from({ length: PIECES }, (_, i): EffectLine => {
        const from = point(i);
        const to = point(i + 1);
        return {
          kind: 'line',
          x1: from.x,
          y1: from.y,
          x2: to.x,
          y2: to.y,
          color: down ? HOLD_COLOR : 0xffffff,
          width: 0.06,
          alpha: down ? 0.8 : 0.45,
          floor: at.floor,
        };
      });
    },
  });
  return {};
});
