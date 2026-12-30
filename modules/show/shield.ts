import { z } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type Engraving, EngravingSchema, type showModule } from './shared.ts';

export interface Shield {
  /** The seasons on the Shield, the oldest first. */
  engraved(): readonly Engraving[];
  /** Adds a season with its best handlers, the best first. One that is there already stays, and one without a name is left out. */
  engrave(season: number, names: readonly string[]): void;
}

/** What the store holds under `herdwise:tarn_fell_shield`. */
const RecordSchema = z.strictObject({ version: z.literal(1), seasons: z.array(EngravingSchema) });
const KEY = 'herdwise:tarn_fell_shield';

/** The Tarn Fell Shield: the best handlers of the last seasons. Its first line is in the config, and never comes off. */
export function keepShield(ctx: ServerContext<typeof showModule>): Shield {
  const { kept } = ctx.config.shield;
  const engraved = (): readonly Engraving[] => {
    const saved = ctx.savedStore.get(KEY);
    return saved === undefined || saved === null ? [] : RecordSchema.parse(saved).seasons;
  };
  return {
    engraved,
    engrave(season, names) {
      const seasons = engraved();
      if (names.length === 0 || seasons.some((other) => other.season === season)) return;
      ctx.savedStore.set(KEY, { version: 1, seasons: [...seasons, { season, names: [...names] }].slice(-kept) });
    },
  };
}
