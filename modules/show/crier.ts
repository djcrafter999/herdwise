import { type EntityId, z } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { defineSystem, type MapInstance, PlayerControlled } from '@flagstone-engine/sim';
import { Ended } from '../trial/shared.ts';
import type { Booths } from './booth.ts';
import type { Calendar } from './calendar.ts';
import type { Cup } from './cup.ts';
import type { News } from './news.ts';
import type { Lines, showModule } from './shared.ts';
import { sayable, together } from './talk.ts';

type When = Lines['lines'][number]['when'];

/** What the store holds under `hat` once the commentator has eaten it. */
const HatSchema = z.strictObject({ version: z.literal(1), leaders: z.string() });

export const isHatEaten = (ctx: ServerContext<typeof showModule>): boolean => {
  const saved = ctx.savedStore.get('hat');
  return saved !== undefined && saved !== null && HatSchema.safeParse(saved).success;
};

/**
 * What is said to everyone on the showground as days and seasons turn, one
 * line after another; and, once ever and to everyone, the line about the hat.
 */
export function openCrier(ctx: ServerContext<typeof showModule>, { calendar, cup, news, booths, namesOn }: {
  readonly calendar: Calendar;
  readonly cup: Cup;
  readonly news: News;
  readonly booths: Booths;
  readonly namesOn: (instance: MapInstance) => readonly string[];
}): void {
  const { crier } = ctx.config;
  if (crier === undefined) return;
  const lines = ctx.content('lines');
  const chat = ctx.use('chat');
  const { world } = ctx;

  /** The lines of a set for one case. */
  const linesFor = (set: string, when: When): readonly string[] =>
    (lines.get(set)?.lines ?? []).filter((line) => line.when === when).map((line) => line.text);
  /** One of them, another each day. */
  const oneFor = (when: When): readonly string[] => {
    const all = linesFor(crier.lines, when);
    return all.slice(calendar.today().past % Math.max(all.length, 1)).slice(0, 1);
  };

  let waiting: { readonly name: string; readonly text: string }[] = [];
  let free = 0;
  const queue = (name: string, texts: readonly string[], result?: Parameters<News>[0]): void => {
    const facts = news(result);
    for (const text of texts) {
      const said = sayable(text, facts);
      if (said !== undefined) waiting.push({ name, text: said });
    }
  };

  calendar.onDayBegin(({ closesSeason }) => {
    // Nobody hears the end of yesterday's news.
    waiting = [];
    free = world.tick;
    const result = cup.last();
    if (closesSeason && result !== undefined) {
      const ending = result.won ? 'cup_home' : 'cup_away';
      queue(crier.name, linesFor(crier.lines, ending), result);
      for (const { name, lines: set } of crier.cast) queue(name, linesFor(set, ending), result);
      queue(crier.name, oneFor('new_season'));
      return;
    }
    queue(crier.name, oneFor('new_day'));
    queue(crier.name, oneFor(news().isAhead ? 'ahead' : 'behind'));
  });

  ctx.system(
    defineSystem({
      id: 'show:crier',
      run(instance) {
        if (instance.instanceKey !== 'shared' || instance.mapId !== world.config.startMap || waiting.length === 0 || world.tick < free) return;
        const next = waiting.shift();
        if (next !== undefined) chat.system(`${next.name}: ${next.text}`, instance.entities.with(PlayerControlled));
        free = world.tick + world.ticksFor(crier.everyMs);
      },
    }),
  );

  // The hat: the first time ever that a team pens every animal of one course inside par.
  let hat: { readonly copy: MapInstance; readonly leaders: string } | null = null;
  const { courses } = ctx.use('trial');
  ctx.on(Ended, (copy, run) => {
    const course = courses.get(run.course);
    if (hat !== null || isHatEaten(ctx) || run.course !== crier.hatCourse || course === undefined) return;
    if (run.penned === run.total && course.clockS - run.secondsLeft <= course.parS) hat = { copy, leaders: together(namesOn(copy)) };
  });
  ctx.system(
    defineSystem({
      id: 'show:hat',
      after: ['show:commentary'],
      run(instance) {
        // The team hears it after the score, and no sooner than any other line (R40).
        if (hat === null || instance.instanceKey !== 'shared' || instance.mapId !== world.config.startMap) return;
        if (world.instances.list().includes(hat.copy) && !booths.giveTurn(hat.copy)) return;
        const [text = ''] = oneFor('hat');
        const said = sayable(text, { ...news(), leaders: hat.leaders });
        ctx.savedStore.set('hat', { version: 1, leaders: hat.leaders });
        hat = null;
        const everyone: EntityId[] = ctx.players().map(({ entity }) => entity);
        if (said !== undefined) chat.system(`${crier.name}: ${said}`, everyone);
      },
    }),
  );
}
