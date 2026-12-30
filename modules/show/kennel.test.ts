import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { type Bot, finishRun, onTheField, startNursery, startRun, team } from '../trial/field.ts';
import type { Result } from '../trial/shared.ts';
import { earns, EMPTY_CARD, kennelText, withRun } from './kennel.ts';
import { CardEntrySchema, KennelCard } from './shared.ts';

const NURSERY = 'herdwise:nursery_field';
const course = { clockS: 240, parS: 150 };

/** A run, but for what a test says. */
const run = (over: Partial<Result> = {}): Result => ({
  ...{ course: NURSERY, reason: 'pen', secondsLeft: 90, penned: 12, wrong: 0, total: 12, strays: 0, lost: 0 },
  ...{ gatePoints: 60, penPoints: 480, timePoints: 180, calm: 100, strayPoints: 0, wrongPoints: 0, score: 820 },
  ...{ rosette: 'red', dogs: 2, class: 'brace', barks: 0, bowled: 0, dipped: 0 },
  ...over,
});

test('R28: a card keeps the better score and the better rosette, each by itself, per course and class', () => {
  const first = withRun(EMPTY_CARD, run({ score: 500, rosette: 'white' }), course, new Map(), false);
  expect(first.courses[NURSERY]).toEqual({ brace: { score: 500, rosette: 'white' } });
  const worse = withRun(first, run({ score: 400, rosette: null }), course, new Map(), false);
  expect(worse.courses).toEqual(first.courses);
  // Many gates and much calm can beat a white rosette without earning one.
  const higher = withRun(first, run({ score: 510, rosette: null }), course, new Map(), false);
  expect(higher.courses[NURSERY]?.brace).toEqual({ score: 510, rosette: 'white' });
  const alone = withRun(first, run({ class: 'lone', score: 700, rosette: 'blue' }), course, new Map(), false);
  expect(alone.courses[NURSERY]).toEqual({ brace: { score: 500, rosette: 'white' }, lone: { score: 700, rosette: 'blue' } });
});

test('a card entry asks for all that it names', () => {
  const entry = (when: object) => CardEntrySchema.parse({ name: 'x', description: 'x', kind: 'feat', when });
  const cases: [object, Partial<Result>, Partial<Result>][] = [
    [{ course: NURSERY }, {}, { course: 'herdwise:tarn_fell' }],
    [{ class: 'brace' }, {}, { class: 'pack' }],
    [{ rosette: 'blue' }, { rosette: 'red' }, { rosette: 'white' }],
    [{ rosette: 'white' }, { rosette: 'white' }, { rosette: null }],
    [{ dogs: 5 }, { dogs: 5 }, { dogs: 4 }],
    [{ penned: 6 }, { penned: 6 }, { penned: 5 }],
    [{ allPenned: true }, {}, { penned: 11, lost: 1 }],
    [{ mostStrays: 0 }, {}, { strays: 1 }],
    [{ mostBarks: 0 }, {}, { barks: 1 }],
    [{ calm: 100 }, {}, { calm: 99 }],
    [{ withinPar: true }, { secondsLeft: 90 }, { secondsLeft: 89 }],
  ];
  for (const [when, yes, no] of cases) {
    expect(earns(entry(when), run(yes), course, false), JSON.stringify(when)).toBe(true);
    expect(earns(entry(when), run(no), course, false), JSON.stringify(when)).toBe(false);
  }
  expect(earns(entry({ board: true }), run(), course, true)).toBe(true);
  expect(earns(entry({ board: true }), run(), course, false)).toBe(false);
});

test('the card panel has a line for each course and entry, earned or not', () => {
  const courses = new Map([[NURSERY, { name: 'Nursery Field', ...course, blueMark: 615, redMark: 738, scarsdaleStart: 780 }]]);
  const entries = new Map([['herdwise:class_nursery', CardEntrySchema.parse({ name: 'The Nursery Class', description: 'Pen six.', kind: 'class', when: {} })]]);
  expect(kennelText(EMPTY_CARD, courses, entries)).toEqual({
    courses: [{ name: 'Nursery Field', beaten: false, bests: [0, 1, 2].map(() => ({ score: '-', rosette: null })) }],
    entries: [{ name: 'The Nursery Class', description: 'Pen six.', earned: false }],
    points: '0',
  });
  const text = kennelText(withRun(EMPTY_CARD, run(), course, entries, false), courses, entries);
  expect(text.courses[0]?.bests[1]).toEqual({ score: '820', rosette: 'red' });
  expect(text.entries[0]?.earned).toBe(true);
  expect(kennelText(withRun(EMPTY_CARD, run(), course, entries, false, true), courses, entries).courses[0]?.beaten).toBe(true);
});

scenario('R28: a finished Nursery run goes on the cards of the team, stays after a restart, and is not lost to a worse run', async (t) => {
  const world = await startNursery(t);
  const [gyp, moss] = await team(world, ['gyp', 'moss']);
  const copy = await onTheField(world, gyp);
  await onTheField(world, moss);
  await startRun(world, gyp);
  await finishRun(world, copy, gyp, 7);
  await world.advance({ ticks: 2 });
  const score = world.server.modules.use('trial').run(copy)?.result?.score ?? 0;
  expect(score).toBeGreaterThan(280);
  const cardOf = (dog: Bot) => world.server.modules.use('show').card(dog.self().id as EntityId);
  for (const dog of [gyp, moss]) {
    expect(cardOf(dog)).toMatchObject({
      courses: { [NURSERY]: { brace: { score, rosette: 'white' } } },
      entries: ['herdwise:class_nursery', 'herdwise:first_board'],
      lastCourse: NURSERY,
    });
    // The player has it, and nobody else's.
    expect(dog.self().get(KennelCard)).toEqual(cardOf(dog));
  }
  expect(gyp.entities().find((e) => e.id === moss.self().id)?.get(KennelCard)).toBeUndefined();

  world.restart();
  const again = await world.bot('gyp');
  expect(cardOf(again)).toMatchObject({ courses: { [NURSERY]: { brace: { score, rosette: 'white' } } }, entries: ['herdwise:class_nursery', 'herdwise:first_board'] });

  // The dog wakes on a fresh field, inside its ring. A run with one sheep, alone, leaves the Brace line as it was.
  const field = world.server.world.instanceOf(again.self().id as EntityId);
  if (field?.mapId !== NURSERY) throw new Error('the dog is not on the field');
  await world.advance({ ticks: 2 });
  expect(again.self()).toMatchObject({ x: 4, y: 25 });
  await startRun(world, again);
  await finishRun(world, field, again, 1);
  await world.advance({ ticks: 2 });
  expect(cardOf(again).courses[NURSERY]?.brace).toEqual({ score, rosette: 'white' });
  expect(cardOf(again).courses[NURSERY]?.lone).toMatchObject({ rosette: null });
});
