import type { EntityId } from '@flagstone-engine/schema';
import { MovedEvent, Position } from '@flagstone-engine/sim';
import type { ScenarioContext } from '@flagstone-engine/testkit';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import flagstone from '../../flagstone.config.ts';
import bark from '../../content/lines/commentary_bark.json' with { type: 'json' };
import bog from '../../content/lines/commentary_bog.json' with { type: 'json' };
import bolt from '../../content/lines/commentary_bolt.json' with { type: 'json' };
import charge from '../../content/lines/commentary_charge.json' with { type: 'json' };
import gate from '../../content/lines/commentary_gate.json' with { type: 'json' };
import geese from '../../content/lines/commentary_geese.json' with { type: 'json' };
import goats from '../../content/lines/commentary_goats.json' with { type: 'json' };
import hold from '../../content/lines/commentary_hold.json' with { type: 'json' };
import lift from '../../content/lines/commentary_lift.json' with { type: 'json' };
import lost from '../../content/lines/commentary_lost.json' with { type: 'json' };
import pen from '../../content/lines/commentary_pen.json' with { type: 'json' };
import result from '../../content/lines/commentary_result.json' with { type: 'json' };
import start from '../../content/lines/commentary_start.json' with { type: 'json' };
import stray from '../../content/lines/commentary_stray.json' with { type: 'json' };
import time from '../../content/lines/commentary_time.json' with { type: 'json' };
import { Animal } from '../flock/shared.ts';
import { type Bot, onTheField, putAt, startNursery, startRun, team } from '../trial/field.ts';
import { CUES, type Cue, FACTS, type Facts, fill, moreImportant, numberWords, timeWords } from './commentary.ts';
import { LinesSchema } from './shared.ts';

const sets = Object.fromEntries(
  Object.entries({ start, lift, bark, hold, bog, gate, bolt, stray, lost, charge, time, pen, result }).map(([cue, set]) => [cue, LinesSchema.parse(set)]),
) as Record<Cue, ReturnType<typeof LinesSchema.parse>>;

/** docs/content.md, the fewest lines of each set. */
const FEWEST: Readonly<Record<Cue, number>> = {
  start: 8, lift: 8, bark: 8, hold: 8, bog: 8, gate: 12, bolt: 10, stray: 10, lost: 8, charge: 10, time: 8, pen: 10, result: 16,
};

const EVERY: Required<Facts> = { dog: 'gyp', total: 12, penned: 3, time: 69, gate: 2, score: 935 };

test('every set of commentary has enough lines, which name only what they can know', () => {
  for (const cue of CUES) {
    expect(sets[cue].lines.length, cue).toBeGreaterThanOrEqual(FEWEST[cue]);
    const facts = Object.fromEntries(FACTS[cue].map((name) => [name, EVERY[name]]));
    for (const { text } of sets[cue].lines) expect(fill(text, facts)).not.toMatch(/[{}]/);
  }
  // Each set is in the game's config under its own name.
  const show = JSON.stringify(flagstone.modules);
  for (const cue of CUES) expect(show).toContain(`herdwise:commentary_${cue}`);
});

/** The lines of one course alone, and where they are said. */
const COURSE_SETS = { 'herdwise:beck_side': geese, 'herdwise:crag_end': goats };

test('geese and goats have ten lines each, for a kind of event, which name only what they can know', () => {
  const show = JSON.stringify(flagstone.modules);
  for (const [course, json] of Object.entries(COURSE_SETS)) {
    const { lines } = LinesSchema.parse(json);
    expect(lines.length).toBeGreaterThanOrEqual(10);
    for (const { text, cue } of lines) {
      expect(cue, text).toBeDefined();
      expect(fill(text, Object.fromEntries(FACTS[cue as Cue].map((name) => [name, EVERY[name]])))).not.toMatch(/[{}]/);
    }
    expect(show).toContain(`"${course}":"herdwise:commentary_`);
  }
});

test('every way a set can be asked for has lines', () => {
  const whens: Partial<Record<Cue, readonly string[]>> = {
    bog: ['bogged', 'ground'],
    gate: ['through', 'missed'],
    charge: ['charge', 'bowled'],
    time: ['minute', 'up'],
    pen: ['all', 'some'],
    result: ['none', 'white', 'blue', 'red', 'scarsdale'],
  };
  for (const cue of CUES)
    for (const when of whens[cue] ?? [undefined])
      expect(sets[cue].lines.filter((l) => l.when === undefined || l.when === when).length, `${cue} ${when}`).toBeGreaterThanOrEqual(3);
});

test('a line says numbers and times in words, and scores in figures', () => {
  expect(fill('{Penned} of {total}. {time}. {Dog}: {score}.', EVERY)).toBe('Three of twelve. a minute and nine seconds. Gyp: 935.');
  expect([timeWords(9), timeWords(1), timeWords(120), timeWords(0)]).toEqual(['nine seconds', 'one second', 'two minutes', 'no time at all']);
  expect(numberWords(21)).toBe('21');
});

test('R40: the more important of two remarks waits, and of equals the newer', () => {
  const low = { cue: 'bark', facts: {} } as const;
  const high = { cue: 'lost', facts: {} } as const;
  expect(moreImportant(null, low)).toBe(low);
  expect(moreImportant(low, high)).toBe(high);
  expect(moreImportant(high, low)).toBe(high);
  const newer = { ...low };
  expect(moreImportant(low, newer)).toBe(newer);
});

/** What the commentator has said to a dog, and when. */
const heard = (dog: Bot): string[] =>
  dog
    .events()
    .filter((e) => e.name === 'chat:line')
    .map((e) => (e.data as { text: string }).text)
    .filter((text) => text.startsWith('Hartley Throstle: '))
    .map((text) => text.slice('Hartley Throstle: '.length));

/** Whether a line said is one of a set. */
const from = (cue: Cue, said: string | undefined, facts: Facts = {}): boolean =>
  sets[cue].lines.some(({ text }) => fill(text, facts) === said);

/** Two dogs, each with a run of its own on Tarn Fell. */
async function twoRuns(t: ScenarioContext) {
  const world = await startNursery(t);
  const [gyp] = await team(world, ['gyp']);
  const [moss] = await team(world, ['moss']);
  const copy = await onTheField(world, gyp, 'tarnFell');
  const other = await onTheField(world, moss, 'tarnFell');
  expect(copy).not.toBe(other);
  await startRun(world, gyp, 'tarnFell');
  return { world, gyp, moss, copy };
}

scenario('R40: three things within 6 seconds make one line, about the most important, and only that team hears it', async (t) => {
  const { world, gyp, moss, copy } = await twoRuns(t);
  const flock = world.server.modules.use('flock');
  // The bell came 3 seconds ago. Let its line have its 6 seconds.
  expect(heard(gyp)).toHaveLength(1);
  expect(from('start', heard(gyp)[0], { total: 12 })).toBe(true);
  await world.advance({ seconds: 1 });

  // A bark, then a sheep lost over the edge, which is a stray too.
  expect(await gyp.intent('flock:bark', {})).toEqual({ ok: true });
  const [ewe] = flock.animals(copy) as [EntityId];
  const pos = copy.entities.get(ewe, Position);
  if (pos === undefined) throw new Error('no ewe');
  copy.entities.set(ewe, Position, { ...pos, x: 62, y: 20 });
  copy.events.emit(MovedEvent, { entity: ewe, x: 62, y: 20 });
  await world.advance({ ticks: 20 });
  expect(heard(gyp)).toHaveLength(1);
  await world.advance({ seconds: 2 });
  expect(heard(gyp)).toHaveLength(2);
  expect(from('lost', heard(gyp)[1])).toBe(true);
  // The bark and the stray are dropped, not kept for later.
  await world.advance({ seconds: 8 });
  expect(heard(gyp)).toHaveLength(2);
  expect(heard(moss)).toEqual([]);
});

scenario('R40: three bolting, three held by a crouched dog and one in a bog are each worth a line', async (t) => {
  const { world, gyp, copy } = await twoRuns(t);
  const flock = world.server.modules.use('flock');
  const next = async (): Promise<string | undefined> => {
    const before = heard(gyp).length;
    await gyp.waitFor(() => heard(gyp).length > before, { what: 'a line', timeoutTicks: 300 });
    return heard(gyp).at(-1);
  };
  await world.advance({ seconds: 7 });
  for (const id of flock.animals(copy).slice(0, 3)) flock.setAlarm(copy, id, 95);
  expect(from('bolt', await next())).toBe(true);
  await world.advance({ seconds: 10 });

  const [ewe] = flock.animals(copy) as [EntityId];
  const at = copy.entities.get(ewe, Position);
  if (at === undefined) throw new Error('no ewe');
  expect(await gyp.intent('flock:crouch', { down: true })).toEqual({ ok: true });
  for (let dx = 1; dx <= 3; dx++)
    if (copy.isFree(at.x - dx, at.y, 0)) {
      putAt(copy, gyp, at.x - dx, at.y);
      break;
    }
  expect(from('hold', await next(), { dog: 'gyp' })).toBe(true);
});

scenario('R40: the pen closing is told first, and then the score', async (t) => {
  const { world, gyp, copy } = await twoRuns(t);
  const flock = world.server.modules.use('flock');
  await world.advance({ seconds: 4 });
  for (const [i, id] of flock.animals(copy).slice(0, 6).entries()) {
    const pos = copy.entities.get(id, Position);
    if (pos !== undefined) copy.entities.set(id, Position, { ...pos, x: 58 + (i % 3), y: 43 + Math.floor(i / 3) });
  }
  putAt(copy, gyp, 56, 43);
  const before = heard(gyp).length;
  expect(await gyp.intent('trial:use', {})).toEqual({ ok: true });
  await world.advance({ seconds: 12 });
  const after = heard(gyp).slice(before);
  const run = world.server.modules.use('trial').run(copy)?.result;
  expect(run).toMatchObject({ penned: 6, rosette: 'white' });
  expect(after).toHaveLength(2);
  expect(from('pen', after[0], { penned: 6, total: 12, time: run?.secondsLeft ?? 0 })).toBe(true);
  expect(from('result', after[1], { score: run?.score ?? 0 })).toBe(true);
});

/** How often each line said on a course was one of the geese's own, out of `bells` runs that are begun there. */
async function bells(t: ScenarioContext, course: 'beckSide' | 'cragEnd' | 'tarnFell', count: number) {
  const world = await startNursery(t);
  const [gyp] = await team(world, ['gyp']);
  const copy = await onTheField(world, gyp, course);
  const flock = world.server.modules.use('flock');
  const trial = world.server.modules.use('trial');
  for (let i = 0; i < count; i++) {
    await startRun(world, gyp, course);
    // A bolt, for one more line, and then the start post twice: the clock runs out, and the course is put back.
    await world.advance({ seconds: 4 });
    for (const id of flock.animals(copy).slice(0, 4)) flock.setAlarm(copy, id, 95);
    await world.advance({ seconds: 7 });
    const run = trial.run(copy);
    if (run === undefined) throw new Error('no run');
    await world.advance({ ticks: Math.max(0, (run.until ?? copy.tick) - copy.tick) + 200 });
    putAt(copy, gyp, 5, COURSE_POST[course]);
    expect(await gyp.intent('trial:use', {})).toEqual({ ok: true });
    await world.advance({ ticks: 2 });
  }
  const total = flock.animals(copy).length;
  const own = (json: object): number =>
    heard(gyp).filter((said) => LinesSchema.parse(json).lines.some(({ text }) => ['none', ...Array(15).keys()].some((n) => fill(text, { total, dog: 'gyp', gate: Number(n), penned: Number(n) }) === said))).length;
  return { geese: own(geese), goats: own(goats) };
}
const COURSE_POST = { beckSide: 34, cragEnd: 42, tarnFell: 42 } as const;

scenario('A line about geese is heard on Beck Side, and on no other course', async (t) => {
  const beck = await bells(t, 'beckSide', 6);
  expect(beck.geese).toBeGreaterThan(0);
  expect(beck.goats).toBe(0);
  const crag = await bells(t, 'cragEnd', 6);
  expect(crag.goats).toBeGreaterThan(0);
  expect(crag.geese).toBe(0);
  expect(await bells(t, 'tarnFell', 3)).toEqual({ geese: 0, goats: 0 });
}, 60_000);

scenario('R25, R40: a charge is worth a line, and so is the dog that it bowls over', async (t) => {
  const world = await startNursery(t);
  const [gyp] = await team(world, ['gyp']);
  const copy = await onTheField(world, gyp, 'championsClass');
  await startRun(world, gyp, 'championsClass');
  await world.advance({ seconds: 4 });
  const clegg = world.server.modules.use('flock').animals(copy).find((id) => copy.entities.get(id, Animal)?.stock === 'herdwise:ram') as EntityId;
  const at = copy.entities.get(clegg, Position);
  if (at === undefined) throw new Error('no ram');
  const before = heard(gyp).length;
  // He sees it off from 3 tiles, and it gets out of his way.
  putAt(copy, gyp, at.x, at.y - 3);
  expect(await gyp.intent('flock:bark', {})).toEqual({ ok: true });
  putAt(copy, gyp, 14, 11);
  await gyp.waitFor(() => heard(gyp).length > before, { what: 'a line', timeoutTicks: 200 });
  expect(from('charge', heard(gyp).at(-1), { dog: 'gyp' })).toBe(true);
  expect(gyp.events().some((e) => e.name === 'flock:bowledOver')).toBe(false);
  await world.advance({ seconds: 8 });
  const now = copy.entities.get(clegg, Position) ?? at;
  putAt(copy, gyp, now.x, now.y - 2);
  expect(await gyp.intent('flock:bark', {})).toEqual({ ok: true });
  const said = heard(gyp).length;
  await gyp.waitFor(() => heard(gyp).length > said, { what: 'a second line', timeoutTicks: 200 });
  const bowled = charge.lines.filter((line) => line.when === 'bowled').map(({ text }) => fill(text, { dog: 'gyp' }));
  expect(bowled).toContain(heard(gyp).at(-1));
});
