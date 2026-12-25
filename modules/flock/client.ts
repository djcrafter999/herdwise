import { defineClient, type EffectLine } from '@flagstone-engine/client';
import { flockModule, Reach } from './shared.ts';

/** Straight pieces in the ring; enough to look round. */
const PIECES = 48;

/** Draws a faint ring round the player's own dog at the distance where the animals of this course feel it (R3). */
export const flock = defineClient(flockModule, (ctx) => {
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
