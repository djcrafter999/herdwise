import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { describe, expect, it } from 'vitest';
import brace from '../../content/card_entries/feat_brace.json' with { type: 'json' };
import cleanSheet from '../../content/card_entries/feat_clean_sheet.json' with { type: 'json' };
import cleggsRespect from '../../content/card_entries/feat_cleggs_respect.json' with { type: 'json' };
import dryGeese from '../../content/card_entries/feat_dry_geese.json' with { type: 'json' };
import fullPack from '../../content/card_entries/feat_full_pack.json' with { type: 'json' };
import silentRun from '../../content/card_entries/feat_silent_run.json' with { type: 'json' };
import wilfsDozen from '../../content/card_entries/feat_wilfs_dozen.json' with { type: 'json' };
import { runOf, startNursery } from '../trial/field.ts';
import type { Result } from '../trial/shared.ts';
import { earns } from './kennel.ts';
import { CardEntrySchema } from './shared.ts';

const TARN_FELL = 'herdwise:tarn_fell';
const course = { clockS: 240, parS: 150 };

/** A run that earns nothing but a white rosette: two dogs, one bark, one stray, some animals left out and little time left. */
const plain: Result = {
  ...{ course: 'herdwise:nursery_field', reason: 'pen', secondsLeft: 10, penned: 7, wrong: 0, total: 12, strays: 1, lost: 0 },
  ...{ gatePoints: 60, penPoints: 280, timePoints: 0, calm: 95, strayPoints: -15, wrongPoints: 0, score: 420 },
  ...{ rosette: 'white', dogs: 2, class: 'brace', barks: 1, bowled: 1, dipped: 1 },
};

/** For each feat, what a run has to have. Without any one of these it is not earned. */
const FEATS: Readonly<Record<string, readonly [entry: object, needs: Partial<Result>]>> = {
  'Clean sheet': [cleanSheet, { penned: 12, strays: 0, calm: 100 }],
  'Not a word': [silentRun, { rosette: 'red', barks: 0 }],
  'A proper brace': [brace, { rosette: 'red', course: TARN_FELL }],
  'Full pack': [fullPack, { dogs: 5 }],
  'Dry geese': [dryGeese, { course: 'herdwise:beck_side', dipped: 0 }],
  "Clegg's respect": [cleggsRespect, { course: 'herdwise:champions_class', bowled: 0 }],
  "Wilf's dozen": [wilfsDozen, { penned: 12, secondsLeft: 90 }],
};

describe('a feat is earned by a run that has all it asks for, and by no other', () => {
  for (const [name, [json, needs]] of Object.entries(FEATS))
    it(name, () => {
      const entry = CardEntrySchema.parse(json);
      expect(entry).toMatchObject({ name, kind: 'feat' });
      expect(earns(entry, { ...plain, ...needs }, course, false)).toBe(true);
      for (const key of Object.keys(needs) as (keyof Result)[])
        expect(earns(entry, { ...plain, ...needs, [key]: plain[key] }, course, false), `without ${key}`).toBe(false);
    });

  it('and one that asks for more than the plain run gives in class, course or rosette', () => {
    const run = { ...plain, course: TARN_FELL, rosette: 'red' as const };
    expect(earns(CardEntrySchema.parse(brace), { ...run, class: 'pack', dogs: 3 }, course, false)).toBe(false);
    expect(earns(CardEntrySchema.parse(fullPack), { ...plain, dogs: 5, rosette: null }, course, false)).toBe(false);
    expect(earns(CardEntrySchema.parse(wilfsDozen), { ...plain, course: TARN_FELL, penned: 12, secondsLeft: 90 }, course, false)).toBe(false);
  });
});

scenario('Five quiet dogs that pen all twelve at once have four feats on their cards', async (t) => {
  const world = await startNursery(t);
  const { dogs } = await runOf(world, ['gyp', 'moss', 'nell', 'fly', 'cap'], 12);
  for (const dog of dogs) {
    const { entries } = world.server.modules.use('show').card(dog.self().id as EntityId);
    expect(entries.filter((id) => id.startsWith('herdwise:feat_')).sort()).toEqual(
      ['clean_sheet', 'full_pack', 'silent_run', 'wilfs_dozen'].map((id) => `herdwise:feat_${id}`),
    );
  }
});
