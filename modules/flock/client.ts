import { defineClient, isTyping } from '@flagstone-engine/client';
import { PartyFrame } from '@flagstone-engine/parties/shared';
import type { IntentResult } from '@flagstone-engine/sim';
import { holdWalkingKeys } from './keys.ts';
import { breath, type Mark, mark, ring } from './marks.ts';
import { Animal, BarkIntent, Bowled, Crouch, CrouchIntent, flockModule, Reach, Tools, WhistleIntent, Whistled } from './shared.ts';

/** What a refused command tells the player. */
const REFUSALS: Readonly<Record<string, string>> = {
  cooldown: 'Not yet: get your breath back.',
  no_flock: 'There is nothing to work here.',
  too_far: 'Too far off for a whistle.',
  bowled_over: 'You are flat on your back.',
  not_here: 'Not on the showground. Try the ducks in the paddock.',
};

/** Clear of a name at every size of the view, in tiles above the dog. */
const SIGN_LIFT = 0.44;

/**
 * The dog's commands, and what is drawn round the player's own dog: a faint
 * ring where the animals of this course feel it (R3), and after a bark an arc
 * that closes as the next one gets ready (R11). An arrow is over it, and a dot over each team-mate. A bolting animal has an alarm
 * sign over its head (R9), one that has dug in has torn the turf (R24), the ram snorts under a red sign before he charges, a dog bowled over sees stars (R25), and a tile that a team-mate whistled for has a mark (R14).
 */
export const flock = defineClient(flockModule, (ctx) => {
  /** Whether the player's system asks for less movement. It can change while the game is open. Tests run with no page. */
  const calmer = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');
  const tell = (answer: IntentResult): void => {
    const self = ctx.self();
    if (!answer.ok && self !== null) ctx.floatText(self, REFUSALS[answer.code] ?? answer.code, '#ffffff', 1200);
  };
  ctx.bind('Space', 'Bark', () => void ctx.send(BarkIntent, {}).then(tell));
  ctx.bind('KeyC', 'Crouch or stand up', () => void ctx.send(CrouchIntent, {}).then(tell));
  ctx.bind('KeyQ', 'Whistle: mark the tile under the mouse', () => {
    const tile = ctx.pointerTile();
    if (tile !== null) void ctx.send(WhistleIntent, { x: tile.x, y: tile.y }).then(tell);
  });
  /** R14: the marks that can be seen now, by the dog that made them: a new one takes the place of its last. */
  const marks = new Map<number, { readonly tile: { x: number; y: number; floor: number }; readonly from: number; readonly ms: number }>();
  ctx.on(Whistled, ({ entity, tile, ms }) => void marks.set(entity, { tile, from: ctx.clock(), ms }));
  ctx.effect({
    id: 'flock:mark',
    slot: 'world',
    draw: (): Mark[] =>
      [...marks].flatMap(([dog, { tile, from, ms }]): Mark[] => {
        const age = ctx.clock() - from;
        if (age >= ms) marks.delete(dog);
        if (age < 0 || age >= ms) return [];
        const [x, y] = [tile.x + 0.5, tile.y + 0.5];
        // Four corners that close in on the tile once a second, round a dot.
        const out = 0.45 + (calmer?.matches === true ? 0 : 0.25 * (1 - (age % 1000) / 1000));
        const look = { floor: tile.floor, alpha: Math.min(1, (ms - age) / 500) };
        return [
          mark('cornerNW', x - out, y - out, look),
          mark('cornerNE', x + out, y - out, look),
          mark('cornerSW', x - out, y + out, look),
          mark('cornerSE', x + out, y + out, look),
          mark('dot', x, y, look),
        ];
      }),
  });
  const isDown = (): boolean => {
    const self = ctx.self();
    return self !== null && ctx.entity(self)?.get(Crouch)?.down === true;
  };
  const isBowled = (): boolean => {
    const self = ctx.self();
    return self !== null && ctx.entity(self)?.get(Bowled)?.down === true;
  };
  // R25: a dog bowled over doesn't walk, by key or by click. Tests run with no page.
  if (typeof window !== 'undefined') ctx.onFrame(holdWalkingKeys(window, isBowled, isTyping));
  ctx.onTileClick((_tile, button) => button === 'primary' && isBowled());
  // A click to walk stands the dog up first, so that one click is enough. A held key asks again by itself.
  ctx.onTileClick((_tile, button) => {
    if (button === 'primary' && isDown()) void ctx.send(CrouchIntent, { down: false });
    return false;
  });

  ctx.effect({
    id: 'flock:breath',
    slot: 'world',
    draw: (): Mark[] => {
      const self = ctx.self();
      if (self === null) return [];
      const tools = ctx.entity(self)?.get(Tools);
      const at = ctx.where(self);
      if (tools === undefined || at === undefined) return [];
      const done = (ctx.clock() - tools.barkedMs) / (tools.barkReadyMs - tools.barkedMs);
      if (!(done >= 0 && done < 1)) return [];
      return [breath(done, at.x + 0.5, at.y + 0.5, { floor: at.floor })];
    },
  });
  ctx.effect({
    id: 'flock:alarm',
    slot: 'world',
    draw: (): Mark[] =>
      ctx.entities().flatMap((animal): Mark[] => {
        const tag = animal.get(Animal);
        // R25: the ram's own is red, and stays while he charges.
        const isAngry = tag?.status === 'snorting' || tag?.status === 'charging';
        if (tag?.gait !== 'bolt' && !isAngry) return [];
        const at = ctx.where(animal.id);
        if (at === undefined) return [];
        // One stroke for a bolt and two for the ram, so that the colour isn't all that tells them apart.
        return [mark(isAngry ? 'angry' : 'bolt', at.x + 0.5, at.y - 0.12, { floor: at.floor })];
      }),
  });
  ctx.effect({
    id: 'flock:bowled',
    slot: 'world',
    draw: (): Mark[] =>
      ctx.entities().flatMap((dog): Mark[] => {
        const at = dog.get(Bowled)?.down === true ? ctx.where(dog.id) : undefined;
        if (at === undefined) return [];
        return [0, 1, 2].map((i): Mark => {
          const turn = calmer?.matches === true ? 0 : ctx.clock() / 900;
          const angle = (turn + i / 3) * 2 * Math.PI;
          return mark('star', at.x + 0.5 + 0.42 * Math.cos(angle), at.y + 0.05 + 0.14 * Math.sin(angle), { floor: at.floor });
        });
      }),
  });
  // R24: four short marks in the turf under a goat that has dug in.
  ctx.effect({
    id: 'flock:dug',
    slot: 'world',
    draw: (): Mark[] =>
      ctx.entities().flatMap((animal): Mark[] => {
        const at = animal.get(Animal)?.status === 'dug_in' ? ctx.where(animal.id) : undefined;
        if (at === undefined) return [];
        return [mark('dug', at.x + 0.5, at.y + 0.85, { floor: at.floor })];
      }),
  });
  ctx.effect({
    id: 'flock:reach',
    slot: 'world',
    draw: (): Mark[] => {
      const self = ctx.self();
      if (self === null) return [];
      const reach = ctx.entity(self)?.get(Reach);
      const at = ctx.where(self);
      if (reach === undefined || reach.tiles === 0 || isBowled() || at === undefined) return [];
      const down = isDown();
      const tiles = down ? ctx.config.holdRadius : reach.tiles;
      return [ring(tiles, down, at.x + 0.5, at.y + 0.5, { floor: at.floor })];
    },
  });
  // Dogs without a team all wear red, and the colours of two teams are the same (R42): an arrow is over the player's own dog, and a dot over each team-mate.
  ctx.effect({
    id: 'flock:team',
    slot: 'world',
    draw: (): Mark[] => {
      const self = ctx.self();
      if (self === null) return [];
      const mates = ctx.entity(self)?.get(PartyFrame)?.members ?? [];
      const over = (id: number, sign: 'own' | 'mate', lift: number): Mark[] => {
        const at = ctx.where(id);
        return at === undefined ? [] : [mark(sign, at.x + 0.5, at.y - SIGN_LIFT - lift, { floor: at.floor })];
      };
      return [...mates.filter(({ entity }) => entity !== self).flatMap(({ entity }) => over(entity, 'mate', 0.1)), ...over(self, 'own', 0.125)];
    },
  });
  return {};
});
