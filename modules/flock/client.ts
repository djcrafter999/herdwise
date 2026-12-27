import { defineClient, type EffectItem, type EffectLine, isTyping } from '@flagstone-engine/client';
import { PartyFrame } from '@flagstone-engine/parties/shared';
import type { IntentResult } from '@flagstone-engine/sim';
import { holdWalkingKeys } from './keys.ts';
import { Animal, BarkIntent, Bowled, Crouch, CrouchIntent, flockModule, Reach, Tools, WhistleIntent, Whistled } from './shared.ts';

/** Straight pieces in the ring; enough to look round. */
const PIECES = 48;

/** What a refused command tells the player. */
const REFUSALS: Readonly<Record<string, string>> = {
  cooldown: 'Not yet: get your breath back.',
  no_flock: 'There is nothing to work here.',
  too_far: 'Too far off for a whistle.',
  bowled_over: 'You are flat on your back.',
  not_here: 'Not on the showground. Try the ducks in the paddock.',
};

/** The ring of a crouched dog, which holds animals instead of pressing them (R12). */
const HOLD_COLOR = 0x9ad0ff;

/** The dark line round what is drawn on the ground, so that it shows on pale grass and on a road. */
const EDGE_COLOR = 0x1f3324;

/** The signs over the player's own dog and its team-mates. */
const SIGN_COLOR = 0xfff6d8;
/** Clear of a name at every size of the view, in tiles above the dog. */
const SIGN_LIFT = 0.44;

/** The warning over the ram, and the stars over a dog that he has bowled over (R25). */
const ANGRY_COLOR = 0xcf2f2a;
const STAR_COLOR = 0xffd35c;

/** The turf that a goat kicks up as it digs in (R24). */
const DUG_COLOR = 0x5f3b20;

/** A whistle mark (R14). */
const MARK_COLOR = 0xffd35c;

/** Size of the arc that shows when the dog can bark again, in tiles. */
const BREATH_RADIUS = 0.62;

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
    draw: () =>
      [...marks].flatMap(([dog, { tile, from, ms }]): EffectItem[] => {
        const age = ctx.clock() - from;
        if (age >= ms) marks.delete(dog);
        if (age < 0 || age >= ms) return [];
        const { floor } = tile;
        const [x, y] = [tile.x + 0.5, tile.y + 0.5];
        // Four corners that close in on the tile once a second, round a dot.
        const out = 0.45 + (calmer?.matches === true ? 0 : 0.25 * (1 - (age % 1000) / 1000));
        const alpha = Math.min(1, (ms - age) / 500);
        const corner = (dx: number, dy: number): EffectItem[] =>
          [EDGE_COLOR, MARK_COLOR].flatMap((color, i): EffectItem[] => {
            const line = { kind: 'line' as const, color, width: i === 0 ? 0.16 : 0.08, alpha, floor, x1: x + dx * out, y1: y + dy * out };
            return [
              { ...line, x2: line.x1 - dx * 0.25, y2: line.y1 },
              { ...line, x2: line.x1, y2: line.y1 - dy * 0.25 },
            ];
          });
        return [
          ...corner(-1, -1), ...corner(1, -1), ...corner(-1, 1), ...corner(1, 1),
          { kind: 'circle', x, y, r: 0.14, color: EDGE_COLOR, alpha, floor },
          { kind: 'circle', x, y, r: 0.09, color: MARK_COLOR, alpha, floor },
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
        const tag = animal.get(Animal);
        // R25: the ram's own is red, and stays while he charges.
        const isAngry = tag?.status === 'snorting' || tag?.status === 'charging';
        if (tag?.gait !== 'bolt' && !isAngry) return [];
        const at = ctx.where(animal.id);
        if (at === undefined) return [];
        const x = at.x + 0.5;
        const { floor } = at;
        return [
          { kind: 'circle', x, y: at.y - 0.12, r: 0.25, color: EDGE_COLOR, floor },
          { kind: 'circle', x, y: at.y - 0.12, r: 0.2, color: isAngry ? ANGRY_COLOR : 0xf2a33a, floor },
          // One stroke for a bolt and two for the ram, so that the colour isn't all that tells them apart.
          ...(isAngry ? [-0.07, 0.07] : [0]).flatMap((dx): EffectItem[] => {
            const stroke = { kind: 'rect' as const, x: x + dx - 0.035, w: 0.07, color: isAngry ? SIGN_COLOR : EDGE_COLOR, floor };
            return [
              { ...stroke, y: at.y - 0.26, h: 0.16 },
              { ...stroke, y: at.y - 0.06, h: 0.07 },
            ];
          }),
        ];
      }),
  });
  ctx.effect({
    id: 'flock:bowled',
    slot: 'world',
    draw: () =>
      ctx.entities().flatMap((dog): EffectItem[] => {
        const at = dog.get(Bowled)?.down === true ? ctx.where(dog.id) : undefined;
        if (at === undefined) return [];
        return [0, 1, 2].map((i): EffectItem => {
          const turn = calmer?.matches === true ? 0 : ctx.clock() / 900;
          const angle = (turn + i / 3) * 2 * Math.PI;
          return { kind: 'circle', x: at.x + 0.5 + 0.42 * Math.cos(angle), y: at.y + 0.05 + 0.14 * Math.sin(angle), r: 0.09, color: STAR_COLOR, floor: at.floor };
        });
      }),
  });
  // R24: four short marks in the turf under a goat that has dug in.
  ctx.effect({
    id: 'flock:dug',
    slot: 'world',
    draw: () =>
      ctx.entities().flatMap((animal): EffectItem[] => {
        const at = animal.get(Animal)?.status === 'dug_in' ? ctx.where(animal.id) : undefined;
        if (at === undefined) return [];
        return [-1, 1].flatMap((side) =>
          [0.32, 0.46].map((out): EffectItem => {
            const x = at.x + 0.5 + side * out;
            return { kind: 'line', x1: x, y1: at.y + 0.98, x2: x + side * 0.1, y2: at.y + 0.72, color: DUG_COLOR, width: 0.08, floor: at.floor };
          }),
        );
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
      if (reach === undefined || reach.tiles === 0 || isBowled() || at === undefined) return [];
      const down = isDown();
      const tiles = down ? ctx.config.holdRadius : reach.tiles;
      const point = (i: number) => {
        const angle = (i / PIECES) * 2 * Math.PI;
        return { x: at.x + 0.5 + tiles * Math.cos(angle), y: at.y + 0.5 + tiles * Math.sin(angle) };
      };
      const ring = (color: number, width: number, alpha: number): EffectLine[] =>
        Array.from({ length: PIECES }, (_, i): EffectLine => {
          const from = point(i);
          const to = point(i + 1);
          return { kind: 'line', x1: from.x, y1: from.y, x2: to.x, y2: to.y, color, width, alpha, floor: at.floor };
          // A ring that holds is broken, so that the colour isn't all that tells it apart.
        }).filter((_, i) => !down || i % 3 !== 2);
      return [...ring(EDGE_COLOR, 0.12, 0.45), ...ring(down ? HOLD_COLOR : 0xffffff, 0.05, 0.85)];
    },
  });
  // Dogs without a team all wear red, and the colours of two teams are the same (R42): an arrow is over the player's own dog, and a dot over each team-mate.
  ctx.effect({
    id: 'flock:team',
    slot: 'world',
    draw: () => {
      const self = ctx.self();
      if (self === null) return [];
      const mates = ctx.entity(self)?.get(PartyFrame)?.members ?? [];
      const over = (id: number, sign: (x: number, y: number, floor: number) => EffectItem[]): EffectItem[] => {
        const at = ctx.where(id);
        return at === undefined ? [] : sign(at.x + 0.5, at.y - SIGN_LIFT, at.floor);
      };
      return [
        ...mates.filter(({ entity }) => entity !== self).flatMap(({ entity }) =>
          over(entity, (x, y, floor) => [
            { kind: 'circle', x, y: y - 0.1, r: 0.12, color: EDGE_COLOR, floor },
            { kind: 'circle', x, y: y - 0.1, r: 0.07, color: SIGN_COLOR, floor },
          ]),
        ),
        // Rows of pixels, each shorter than the one above it.
        ...over(self, (x, y, floor) =>
          [EDGE_COLOR, SIGN_COLOR].flatMap((color, i) =>
            [4, 3, 2, 1].map((half, row): EffectItem => {
              const grow = i === 0 ? 0.0625 : 0;
              const w = half / 16;
              return { kind: 'rect', x: x - w / 2 - grow, y: y - (4 - row) / 16 - grow, w: w + 2 * grow, h: 1 / 16 + 2 * grow, color, floor };
            }),
          ),
        ),
      ];
    },
  });
  return {};
});
