import { z } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { defineSystem } from '@flagstone-engine/sim';
import type { showModule } from './shared.ts';

/** The shared copy of a map, which is there from boot. */
const SHARED = 'shared';

/** A show day by its place in the calendar. */
export interface ShowDay {
  /** From 1 on. */
  readonly season: number;
  /** From 1 to the last day of the season. */
  readonly day: number;
  /** Show days that have ended since the game began, over all seasons. */
  readonly past: number;
}

/** A day that is over. */
export interface DayOver extends ShowDay {
  /** Whether its season is over too. */
  readonly closesSeason: boolean;
}

export interface Calendar {
  today(): ShowDay;
  /** Seconds of running time since the first show day began. A day that was ended early counts as a whole one. */
  seconds(): number;
  /** Seconds of running time left in the show day. */
  secondsLeft(): number;
  /** Runs at the end of each day while it is still that day, in the order asked. It is saved whole or not at all. */
  onDayEnd(run: (over: DayOver) => void): void;
  /** Runs once the next day has begun, with the day that is over. */
  onDayBegin(run: (over: DayOver) => void): void;
}

/** What the store holds under `calendar`. `ticks` have passed of the day. */
const SavedSchema = z.strictObject({
  version: z.literal(1),
  season: z.number().int().min(1),
  day: z.number().int().min(1),
  past: z.number().int().min(0),
  ticks: z.number().int().min(0),
});

/**
 * R33: show days and seasons, counted in ticks of running time. The engine's
 * own count starts again at 0 with the server, so this one is saved.
 */
export function keepCalendar(ctx: ServerContext<typeof showModule>): Calendar {
  const { dayMs, days, saveMs } = ctx.config.calendar;
  const { world } = ctx;
  const saved = ctx.savedStore.get('calendar');
  let now: ShowDay & { readonly ticks: number } =
    saved === undefined || saved === null ? { season: 1, day: 1, past: 0, ticks: 0 } : SavedSchema.parse(saved);
  /** The tick at which `now.ticks` was right. */
  let since = world.tick;

  const passed = (): number => now.ticks + world.tick - since;
  const save = (): void => {
    const { season, day, past } = now;
    now = { season, day, past, ticks: passed() };
    since = world.tick;
    ctx.savedStore.set('calendar', { version: 1, ...now });
  };

  const enders: ((over: DayOver) => void)[] = [];
  const beginners: ((over: DayOver) => void)[] = [];
  const endDay = (closesSeason: boolean): void => {
    const { season, day, past } = now;
    const over = { season, day, past, closesSeason };
    for (const run of enders) run(over);
    now = { ...(closesSeason ? { season: season + 1, day: 1 } : { season, day: day + 1 }), past: past + 1, ticks: 0 };
    since = world.tick;
    save();
    for (const run of beginners) run(over);
    // The day, its points, the boards and the cards go into one save.
    ctx.saveNow([]);
  };

  ctx.system(
    defineSystem({
      id: 'show:calendar',
      run(instance) {
        if (instance.instanceKey !== SHARED || instance.mapId !== world.config.startMap) return;
        if (passed() >= world.ticksFor(dayMs)) endDay(now.day >= days);
        else if (world.tick - since >= world.ticksFor(saveMs)) save();
      },
    }),
  );

  const secondsLeft = (): number => Math.max(0, Math.ceil((world.ticksFor(dayMs) - passed()) / world.ticksFor(1000)));
  const seconds = (): number => Math.floor(((now.past + 1) * dayMs) / 1000) - secondsLeft();
  const text = (): string => {
    const minutes = Math.ceil(secondsLeft() / 60);
    return `Season ${now.season}, day ${now.day} of ${days}, with ${Math.floor(minutes / 60)} h ${minutes % 60} min left.`;
  };
  ctx.command({
    name: 'show:calendar',
    role: 'admin',
    usage: '',
    description: 'The season, the show day and how long it has left.',
    run: () => ({ ok: true, output: text() }),
  });
  ctx.command({
    name: 'show:day-end',
    role: 'admin',
    usage: '',
    description: 'Ends the show day now, and the season with its last day.',
    run: () => {
      endDay(now.day >= days);
      return { ok: true, output: text() };
    },
  });
  ctx.command({
    name: 'show:season-end',
    role: 'admin',
    usage: '',
    description: 'Ends the show day and the season now.',
    run: () => {
      endDay(true);
      return { ok: true, output: text() };
    },
  });

  return {
    today: () => ({ season: now.season, day: now.day, past: now.past }),
    seconds,
    secondsLeft,
    onDayEnd: (run) => void enders.push(run),
    onDayBegin: (run) => void beginners.push(run),
  };
}
