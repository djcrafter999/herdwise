import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { FlockConfigSchema, type Stock, StockSchema } from './shared.ts';

/**
 * The two tables under "The flock" in docs/design.md, against the content and
 * the config. A number that is in neither, or differs, fails here.
 */

const root = (path: string): string => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const read = (path: string): string => readFileSync(root(path), 'utf8');

/** The rows of the table whose header starts with `| <first> |`. */
function table(first: string): { header: string[]; rows: string[][] } {
  const cells = (line: string): string[] => line.split('|').slice(1, -1).map((cell) => cell.trim());
  const lines = read('docs/design.md').split('\n');
  const at = lines.findIndex((line) => line.startsWith(`| ${first} |`));
  const end = lines.findIndex((line, i) => i > at && !line.startsWith('|'));
  return { header: cells(lines[at] ?? ''), rows: lines.slice(at + 2, end).map(cells) };
}

const STOCK: Readonly<Record<string, keyof Stock>> = {
  'Flight distance F (tiles)': 'flightDistance',
  'Cohesion weight': 'cohesionWeight',
  'Cohesion range (tiles)': 'cohesionRange',
  'Comfort radius (tiles)': 'comfortRadius',
  'Alarm gain, near, per dog per beat': 'alarmGainNear',
  'Alarm gain, far, per dog per beat': 'alarmGainFar',
  'Alarm decay per beat': 'alarmDecay',
  'Bolt threshold': 'boltThreshold',
  'Bark alarm': 'barkAlarm',
};

const config = FlockConfigSchema.parse({});
const S = 1000;

/** Each row's fields, and what they must be to say what the row says. */
const SHARED: Readonly<Record<string, readonly [says: string, ...fields: [keyof typeof config, number][]]>> = {
  'Beat (ticks)': ['4', ['stepMs', 4 * 50]],
  'Trot threshold': ['30', ['trotThreshold', 30]],
  'Momentum weight': ['1', ['momentumWeight', 1]],
  'Stay threshold': ['1.5', ['stayThreshold', 1.5]],
  'Bolt wobble': ['1 beat in 4', ['boltWobble', 4]],
  'Bark radius (tiles)': ['6', ['barkRadius', 6]],
  'Bark push weight and length': ['10 for 5 beats', ['barkPush', 10], ['barkBeats', 5]],
  'Bark cooldown (s)': ['8', ['barkCooldownMs', 8 * S]],
  'Crouch hold radius (tiles)': ['5', ['holdRadius', 5]],
  'Stand-up delay (ms)': ['400', ['standUpMs', 400]],
  'Stray distance, time, return (tiles, s, tiles)': [
    '10, 5, 4',
    ['strayDistance', 10],
    ['strayMs', 5 * S],
    ['strayReturn', 4],
  ],
  'Bog time (s)': ['8', ['bogMs', 8 * S]],
  'Bracken time to go to ground (s)': ['3', ['brackenMs', 3 * S]],
  'Goat dig-in after and for (s)': ['3, 4', ['digInAfterMs', 3 * S], ['digInMs', 4 * S]],
  'Ram charge trigger, reach, bowl time': [
    '2 s, 4 tiles, 3 s',
    ['chargeAfterMs', 2 * S],
    ['chargeTiles', 4],
    ['bowledOverMs', 3 * S],
  ],
};

/** What the table says of the ram in words, and the number or the trait that makes it so (R25). */
const WORDS: Readonly<Record<string, Partial<Record<keyof Stock, number>> & { readonly trait?: Stock['traits'][number] }>> = {
  '4, two dogs only': { flightDistance: 4, trait: 'pairs' },
  none: { cohesionWeight: 0, cohesionRange: 1, comfortRadius: 0 },
  'never bolts': { boltThreshold: 101 },
  charges: { barkAlarm: 0, trait: 'charges' },
};

test('every species has the numbers of the table in docs/design.md', () => {
  const { header, rows } = table('Number | Sheep');
  expect(rows.map(([name]) => name).sort()).toEqual(Object.keys(STOCK).sort());
  let species = 0;
  // Between the first column and the range. A species without a file has not shipped yet.
  for (const [i, name] of header.entries()) {
    const path = `content/stock/${name.toLowerCase()}.json`;
    if (i === 0 || i === header.length - 1 || !existsSync(root(path))) continue;
    species += 1;
    const stock = StockSchema.parse(JSON.parse(read(path)));
    for (const row of rows) {
      const field = STOCK[row[0] ?? ''] as keyof Stock;
      const words = WORDS[row[i] ?? ''];
      expect(String(stock[field]), `${name}: ${row[0]}`).toBe(String(words?.[field] ?? row[i]));
      if (words?.trait !== undefined) expect(stock.traits).toContain(words.trait);
    }
  }
  expect(species).toBeGreaterThanOrEqual(1);
});

test('a marked sheep is a sheep in all but its name, its looks and its mark (R26)', () => {
  const [plain, marked] = ['sheep', 'marked_sheep'].map((name) => StockSchema.parse(JSON.parse(read(`content/stock/${name}.json`))));
  expect(marked).toEqual({ ...plain, name: 'Marked ewe', sprite: 'herdwise:marked_sheep', herd: 'herdwise:sheep', traits: ['marked'] });
});

test('the config has the shared numbers of the table in docs/design.md', () => {
  const { rows } = table('Number | Value');
  expect(rows.map(([name]) => name).sort()).toEqual(Object.keys(SHARED).sort());
  for (const [name = '', value = ''] of rows) {
    const [says = '', ...fields] = SHARED[name] ?? [];
    expect(value, name).toBe(says);
    for (const [field, number] of fields) expect(config[field], field).toBe(number);
  }
});

test('the rules read every one of those numbers', () => {
  const code = ['modules/flock/server.ts', 'modules/flock/think.ts', 'modules/trial/server.ts'].map(read).join('\n');
  const isRead = (field: string): boolean => new RegExp(`\\.${field}\\b`).test(code);
  const fields = Object.values(SHARED).flatMap(([, ...pairs]) => pairs.map(([field]) => field));
  expect(fields.filter((field) => !isRead(field))).toEqual([]);
  expect(Object.values(STOCK).filter((field) => !isRead(field))).toEqual([]);
});
