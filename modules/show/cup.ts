import { z } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { CupResultSchema, type CupResult, type showModule } from './shared.ts';

export interface Cup {
  /** Scarsdale's standing score on a course, from the score it started with (R35). */
  scarsdale(start: number): number;
  /** The result of the last season; undefined before the first has ended. */
  last(): CupResult | undefined;
  /** Whether the home valley holds the Cup. */
  isHome(): boolean;
  /** How often the home valley has won it since the game began. */
  wins(): number;
  /** Ends a season: records who won, and moves Scarsdale's scores. A season that is settled already stays as it is. */
  settle(season: number, home: number, theirs: number): CupResult;
}

/** What the store holds under `herdwise:valley_cup_record`. `percent`: Scarsdale's scores, of those they started with. `wins`: seasons that the home valley has won. */
const RecordSchema = z.strictObject({ version: z.literal(1), percent: z.number().int().min(1), wins: z.number().int().min(0), results: z.array(CupResultSchema) });
const KEY = 'herdwise:valley_cup_record';

/** R35: the Valley Cup. */
export function keepCup(ctx: ServerContext<typeof showModule>): Cup {
  const { step, least, most, kept } = ctx.config.cup;
  const read = (): z.output<typeof RecordSchema> => {
    const saved = ctx.savedStore.get(KEY);
    return saved === undefined || saved === null ? { version: 1, percent: 100, wins: 0, results: [] } : RecordSchema.parse(saved);
  };
  const last = (): CupResult | undefined => read().results.at(-1);
  return {
    scarsdale: (start) => Math.round((start * read().percent) / 100),
    last,
    isHome: () => last()?.won === true,
    wins: () => read().wins,
    settle(season, home, theirs) {
      const { percent, wins, results } = read();
      const before = results.at(-1);
      if (before?.season === season) return before;
      // Level totals leave the Cup where the rule leaves it: with Scarsdale, whose total has to be beaten.
      const result = { season, home, theirs, won: home > theirs };
      const next = Math.min(most, Math.max(least, percent + (result.won ? step : -step)));
      ctx.savedStore.set(KEY, { version: 1, percent: next, wins: wins + (result.won ? 1 : 0), results: [...results, result].slice(-kept) });
      return result;
    },
  };
}
