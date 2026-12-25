import { defineClient, type EffectLine } from '@flagstone-engine/client';
import { BarkIntent, flockModule, Reach, Tools } from './shared.ts';

/** Straight pieces in the ring; enough to look round. */
const PIECES = 48;

/** What a refused command tells the player. */
const REFUSALS: Readonly<Record<string, string>> = {
  cooldown: 'Not yet: get your breath back.',
  no_flock: 'There is nothing to work here.',
};

/** Size of the arc that shows when the dog can bark again, in tiles. */
const BREATH_RADIUS = 0.62;

/**
 * The dog's commands, and what is drawn round the player's own dog: a faint
 * ring where the animals of this course feel it (R3), and after a bark an arc
 * that closes as the next one gets ready (R11).
 */
export const flock = defineClient(flockModule, (ctx) => {
  const bark = async (): Promise<void> => {
    const answer = await ctx.send(BarkIntent, {});
    const self = ctx.self();
    if (!answer.ok && self !== null) ctx.floatText(self, REFUSALS[answer.code] ?? answer.code, '#ffffff', 1200);
  };
  ctx.bind('Space', 'Bark', () => void bark());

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
    id: 'flock:reach',
    slot: 'world',
    draw: () => {
      const self = ctx.self();
      if (self === null) return [];
      const reach = ctx.entity(self)?.get(Reach);
      const at = ctx.where(self);
      if (reach === undefined || reach.tiles === 0 || at === undefined) return [];
      const point = (i: number) => {
        const angle = (i / PIECES) * 2 * Math.PI;
        return { x: at.x + 0.5 + reach.tiles * Math.cos(angle), y: at.y + 0.5 + reach.tiles * Math.sin(angle) };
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
          color: 0xffffff,
          width: 0.06,
          alpha: 0.45,
          floor: at.floor,
        };
      });
    },
  });
  return {};
});
