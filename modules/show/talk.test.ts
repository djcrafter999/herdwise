import { readdirSync, readFileSync } from 'node:fs';
import type { EntityId } from '@flagstone-engine/schema';
import { Name, Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { describe, expect, it } from 'vitest';
import commentator from '../../content/lines/lines_commentator.json' with { type: 'json' };
import goatherd from '../../content/lines/lines_goatherd.json' with { type: 'json' };
import gooseWife from '../../content/lines/lines_goose_wife.json' with { type: 'json' };
import judge from '../../content/lines/lines_judge.json' with { type: 'json' };
import rival from '../../content/lines/lines_rival.json' with { type: 'json' };
import secretary from '../../content/lines/lines_secretary.json' with { type: 'json' };
import shepherd from '../../content/lines/lines_shepherd.json' with { type: 'json' };
import steward from '../../content/lines/lines_steward.json' with { type: 'json' };
import teaLady from '../../content/lines/lines_tea_lady.json' with { type: 'json' };
import { type Bot, finishRun, onTheField, putAt, startNursery, startRun } from '../trial/field.ts';
import { EMPTY_CARD } from './kennel.ts';
import { LinesSchema } from './shared.ts';
import { nextLine, type SeasonFacts, sayable, together } from './talk.ts';

const said = (dog: Bot): string[] =>
  dog
    .events()
    .filter((e) => e.name === 'chat:line')
    .map((e) => (e.data as { text: string }).text);

/** The season as it stands on its second day. */
const NEWS = { day: 'two', days: 'seven', left: 'five days', hours: 'nine hours', season: 1, home: 900, scarsdale: 6797, gap: 5897, isAhead: false, isLastDay: false, holder: 'never', isHatEaten: false } as const;

describe('what the show folk say', () => {
  const facts = { dog: 'gyp' };

  it('has as many lines as docs/content.md asks of milestone 5', () => {
    const spoken = (set: { lines: { text: string; when?: string }[] }): number => set.lines.filter((line) => line.when === undefined).length;
    expect(spoken(steward)).toBeGreaterThanOrEqual(12);
    expect(spoken(shepherd)).toBeGreaterThanOrEqual(14);
    expect(spoken(commentator)).toBeGreaterThanOrEqual(10);
    expect(spoken(secretary)).toBeGreaterThanOrEqual(10);
    expect(spoken(teaLady)).toBeGreaterThanOrEqual(16);
    expect(spoken(rival)).toBeGreaterThanOrEqual(14);
    expect(spoken(gooseWife)).toBeGreaterThanOrEqual(8);
    expect(spoken(goatherd)).toBeGreaterThanOrEqual(8);
    expect(spoken(judge)).toBeGreaterThanOrEqual(10);
  });

  it('never promises that a show day ends at a clock time or on a date (R33)', () => {
    const files = readdirSync(new URL('../../content/lines/', import.meta.url));
    expect(files.length).toBeGreaterThan(20);
    // A weekday alone is no promise: a lost sheep isn't seen "before Tuesday".
    const promise = /o'clock|midnight|midday|\bnoon\b|tomorrow|tonight|\d[:.]\d\d\b|\b(ends?|over|until|till|back|closes?) (on|by|at)? ?(mon|tues|wednes|thurs|fri|satur|sun)day/i;
    for (const file of files) {
      const { lines } = LinesSchema.parse(JSON.parse(readFileSync(new URL(`../../content/lines/${file}`, import.meta.url), 'utf8')));
      expect(lines.filter(({ text }) => promise.test(text)), file).toEqual([]);
    }
  });

  it('has Mrs Garside tell a dog of the other courses only once the Nursery is on its card (R38)', () => {
    const set = LinesSchema.parse(steward);
    /** All that she says to a dog that asks again and again. */
    const all = (entries: string[]): string => {
      const heard = new Set<number>();
      return steward.lines.map(() => nextLine(set, { ...EMPTY_CARD, entries }, facts, heard)).join('\n');
    };
    const others = ['Tarn Fell is', 'Beck Side', 'Crag End', 'Shedding Ring', 'Champions Class', 'Drove Road'];
    const fresh = all([]);
    expect(fresh).toContain('Nursery Field first');
    expect(others.filter((name) => fresh.includes(name))).toEqual([]);
    const passed = all(['herdwise:class_nursery']);
    expect(others.filter((name) => !passed.includes(name))).toEqual([]);
  });

  it('names only facts that there are', () => {
    const all = { dog: 'gyp', course: 'Tarn Fell', theirs: 950, best: 900, leaders: 'gyp', leading: 900, field: 'Tarn Fell', ...NEWS, left: 'two days', newest: 'gyp', points: 9 };
    for (const { lines } of [steward, shepherd, commentator, secretary, teaLady, rival, gooseWife, goatherd, judge])
      for (const { text } of lines) expect(sayable(text, all)).not.toMatch(/[{}]/);
  });

  it('leaves out a line that names something not known yet', () => {
    expect(sayable('{leaders} lead.', facts)).toBeUndefined();
    expect(sayable('{dog} leads.', facts)).toBe('gyp leads.');
  });

  it('gives a line made possible by the card before the ones heard already, and starts again after the last', () => {
    const set = LinesSchema.parse({ lines: [{ text: 'Lie down.', if: { met: 'bolt' } }, { text: 'One.' }, { text: 'Two.' }] });
    const heard = new Set<number>();
    expect(nextLine(set, EMPTY_CARD, facts, heard)).toBe('One.');
    const card = { ...EMPTY_CARD, met: ['bolt' as const] };
    expect(['Lie down.', 'Two.', 'Lie down.', 'One.']).toEqual([1, 2, 3, 4].map(() => nextLine(set, card, facts, heard)));
  });

  it('says a score over Scarsdale only to the one who has it', () => {
    const set = LinesSchema.parse({ lines: [{ text: 'Well done.', if: { beat: true } }, { text: 'Ours is {theirs}.', if: { beat: false } }] });
    const say = (best?: number) => nextLine(set, EMPTY_CARD, { ...facts, theirs: 950, ...(best !== undefined && { best }) }, new Set());
    expect([say(951), say(950), say()]).toEqual(['Well done.', 'Ours is 950.', undefined]);
  });

  it('chooses by the season, the Cup and how often the dog has beaten Scarsdale', () => {
    const say = (cond: object, over: Partial<SeasonFacts>, beaten: string[] = []) =>
      nextLine(LinesSchema.parse({ lines: [{ text: 'Yes.', if: cond }] }), { ...EMPTY_CARD, beaten }, { ...facts, ...NEWS, ...over }, new Set()) === 'Yes.';
    const cases: [cond: object, yes: Partial<SeasonFacts>, no: Partial<SeasonFacts>][] = [
      [{ ahead: true }, { isAhead: true }, {}],
      [{ lastDay: true }, { isLastDay: true }, {}],
      [{ hat: true }, { isHatEaten: true }, {}],
      [{ engraved: true }, { newest: 'gyp' }, {}],
      [{ cup: 'home' }, { holder: 'home' }, {}],
      [{ cup: 'away' }, { holder: 'never' }, { holder: 'home' }],
      [{ cup: 'never' }, { holder: 'never' }, { holder: 'away' }],
    ];
    for (const [cond, yes, no] of cases) expect([say(cond, yes), say(cond, no)], JSON.stringify(cond)).toEqual([true, false]);
    const beaten = { beaten: { least: 1, most: 3 } };
    expect([0, 1, 3, 4].map((n) => say(beaten, {}, Array.from({ length: n }, (_, i) => `course${i}`)))).toEqual([false, true, true, false]);
  });

  it('puts names together', () => {
    expect([['Gyp'], ['Gyp', 'Moss'], ['Gyp', 'Moss', 'Nell']].map(together)).toEqual(['Gyp', 'Gyp and Moss', 'Gyp, Moss and Nell']);
  });
});

scenario('Mrs Garside welcomes a new character, and has another line once it has finished the Nursery', async (t) => {
  const world = await startNursery(t);
  const gyp = await world.bot('gyp');
  await world.advance({ ticks: 2 });
  expect(said(gyp)).toEqual([expect.stringContaining('Mrs Garside: Welcome to the two hundredth Tarn Fell Show, gyp.')]);

  const show = world.server.modules.use('show');
  const id = gyp.self().id as EntityId;
  const ground = world.server.world.instanceOf(id);
  if (ground === undefined) throw new Error('no showground');
  expect(show.folk(ground)).toHaveLength(9);
  show.grant(id, 'herdwise:class_nursery');
  putAt(ground, gyp, 27, 35);
  const figure = show.folk(ground).find((folk) => ground.entities.get(folk, Name)?.name === 'Mrs Garside');
  expect(await gyp.intent('show:talk', { entity: figure ?? 0 })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(said(gyp).at(-1)).toBe('Mrs Garside: The Nursery Class, finished, and in ink. The other courses are open to you now, gyp.');

  // Nobody is welcomed twice.
  gyp.close();
  await world.advance({ seconds: 11 });
  const again = await world.bot('gyp');
  await world.advance({ ticks: 2 });
  expect(said(again)).toEqual([]);
});

scenario("Corbett Strang quotes Scarsdale's 950 to a dog whose last run was on Tarn Fell, and Wilf's tips follow what it has met", async (t) => {
  const world = await startNursery(t);
  const gyp = await world.bot('gyp');
  const copy = await onTheField(world, gyp, 'tarnFell');
  await startRun(world, gyp, 'tarnFell');
  expect(await gyp.intent('flock:crouch', { down: true })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  const id = gyp.self().id as EntityId;
  const show = world.server.modules.use('show');
  expect(show.card(id).met).toEqual(['crouch']);
  expect(await gyp.intent('flock:crouch', { down: false })).toEqual({ ok: true });
  await finishRun(world, copy, gyp, 6, 'tarnFell');
  expect(show.card(id).lastCourse).toBe('herdwise:tarn_fell');

  const ground = world.server.world.instances.list().find((instance) => instance.mapId === 'herdwise:showground');
  if (ground === undefined) throw new Error('no showground');
  copy.requestTransfer(id, { map: ground.mapId, x: 32, y: 21, floor: 0 });
  await gyp.waitFor(() => gyp.mapId() === 'herdwise:showground', { what: 'the showground', timeoutTicks: 100 });
  await world.advance({ ticks: 4 });
  const figure = show.folk(ground).find((folk) => ground.entities.get(folk, Name)?.name === 'Corbett Strang');
  expect(await gyp.intent('show:talk', { entity: figure ?? 0 })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(said(gyp).at(-1)).toMatch(/^Corbett Strang: 950 on Tarn Fell is ours\./);
});

scenario('Everyone at the show answers a click with a line of their own', async (t) => {
  const world = await startNursery(t);
  const gyp = await world.bot('gyp');
  const show = world.server.modules.use('show');
  const ground = world.server.world.instanceOf(gyp.self().id as EntityId);
  if (ground === undefined) throw new Error('no showground');
  const names: string[] = [];
  for (const folk of show.folk(ground)) {
    const at = ground.entities.get(folk, Position);
    const name = ground.entities.get(folk, Name)?.name ?? '';
    names.push(name);
    // Beside them, on a tile that a dog can walk to.
    putAt(ground, gyp, (at?.x ?? 0) - (name === 'Hartley Throstle' ? 0 : 1), (at?.y ?? 0) + (name === 'Hartley Throstle' ? 1 : 0));
    expect(await gyp.intent('show:talk', { entity: folk })).toEqual({ ok: true });
    await world.advance({ ticks: 2 });
    expect(said(gyp).at(-1)?.startsWith(`${name}: `), name).toBe(true);
  }
  expect(names.sort()).toEqual(['Colonel Fenwick-Hale', 'Corbett Strang', 'Dot Mossop', 'Hartley Throstle', 'Miss Aske', 'Mrs Garside', 'Nan Peascod', 'Tibby Ullock', 'Wilf Dobson']);
});
