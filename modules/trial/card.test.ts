import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { Reach } from '../flock/shared.ts';
import { cardText, resultText, wayTo } from './card.ts';
import { onTheField, putAt, startNursery, startRun, team } from './field.ts';
import { scoreOf } from './score.ts';
import { Card, type CardValue, TrialConfigSchema } from './shared.ts';

const card: CardValue = {
  course: 'Nursery Field',
  phase: 'running',
  untilMs: 100_000,
  penned: 3,
  total: 12,
  nextGate: 1,
  goal: { x: 23, y: 15 },
  flock: { x: 28, y: 4 },
  strays: 0,
  calm: 100,
  pens: [],
  result: null,
  marks: { blue: 615, red: 738 },
  wantsTeam: false,
};

test('the run card says the clock, the penned, the next gate and the strays', () => {
  expect(cardText(card, 34_500)).toEqual({ clock: '1:06', penned: [{ label: 'Penned', value: '3 of 12' }], next: 'Gate 1', strays: '0', line: 'Bring the flock through gate 1.' });
  expect(cardText({ ...card, nextGate: null, strays: 2 }, 100_500)).toMatchObject({ clock: '0:00', next: 'Pen', strays: '2' });
});

test('the run card says what to do next, and which way', () => {
  const line = (over: Partial<CardValue>, me?: { x: number; y: number; seesFlock: boolean }) => cardText({ ...card, ...over }, 0, me).line;
  expect(line({ phase: 'waiting', untilMs: null })).toBe('Press E beside the start post to begin. In a team, the leader does it.');
  expect(line({ phase: 'waiting', untilMs: null, wantsTeam: true })).toContain('made for two dogs or more. Press P to invite some');
  // From the ring the flock can't be seen. Then the way to the gate is what counts, until the dog is there.
  expect(line({}, { x: 5, y: 24, seesFlock: false })).toBe('The flock is out of sight, up and to the right.');
  expect(line({}, { x: 5, y: 24, seesFlock: true })).toBe('Bring the flock through gate 1, up and to the right.');
  expect(line({}, { x: 22, y: 13, seesFlock: true })).toBe('Bring the flock through gate 1.');
  const pen = { nextGate: null, goal: { x: 33, y: 26 } };
  expect(line(pen, { x: 22, y: 20, seesFlock: true })).toBe('Bring the flock into the pen, down and to the right. Then press E beside the pen post.');
  // All of them are in the pen.
  expect(line({ ...pen, flock: null }, { x: 32, y: 25, seesFlock: false })).toBe('Bring the flock into the pen. Then press E beside the pen post.');
  expect(line({ phase: 'over', untilMs: null })).toBe('Press E beside the start post to run again, or take the arrow to leave.');
  const pens = [{ side: 'A', penned: 0, total: 5, wrong: 0, shut: false }, { side: 'B', penned: 0, total: 5, wrong: 0, shut: false }] as const;
  expect(line({ nextGate: null, goal: null, pens: [...pens] })).toContain('Marked animals go in pen A');
});

test('the way to a tile is said as it is seen on the screen', () => {
  const from = { x: 20, y: 20 };
  expect(wayTo(from, { x: 23, y: 17 })).toBeNull();
  expect(wayTo(from, { x: 20, y: 10 })).toBe('up');
  expect(wayTo(from, { x: 30, y: 24 })).toBe('to the right');
  expect(wayTo(from, { x: 10, y: 25 })).toBe('down and to the left');
});

test('the results panel says how the run ended, with lines that add up to the score', () => {
  const outcome = { gatePoints: 45, penned: 3, wrong: 0, total: 12, lost: 1, secondsLeft: 65, calm: 90, strays: 2 };
  const result = {
    course: 'herdwise:nursery_field',
    reason: 'pen',
    ...outcome,
    ...scoreOf(outcome, TrialConfigSchema.parse({ postSprite: 'test:post' })),
    rosette: null,
    dogs: 2,
    class: 'brace',
    barks: 1,
    bowled: 0,
    dipped: 0,
  } as const;
  expect(resultText(card)).toBeNull();
  expect(cardText({ ...card, phase: 'over', untilMs: null, result }, 0)).toMatchObject({ clock: '1:05', penned: [{ label: 'Penned', value: '3 of 12' }] });
  const text = resultText({ ...card, result });
  expect(text).toMatchObject({ title: 'The pen is shut', verdict: 'No rosette', score: 225 });
  expect(text?.lines).toEqual([
    ['Gates', 45],
    ['Penned, 3 of 12', 120],
    ['Time left, 1:05 (not all penned)', 0],
    ['Calm', 90],
    ['2 strays, 1 lost', -30],
  ]);
  expect(text?.lines.reduce((sum, [, points]) => sum + points, 0)).toBe(text?.score);
  expect(resultText({ ...card, result: { ...result, reason: 'time', secondsLeft: 0, rosette: 'blue' } })).toMatchObject({
    title: 'Time is up',
    rosette: 'blue',
    verdict: 'Blue rosette',
  });
});

test('on a shedding course the card and the results show both pens (R26)', () => {
  const pens = [
    { side: 'A', penned: 4, total: 5, wrong: 1, shut: true },
    { side: 'B', penned: 2, total: 5, wrong: 0, shut: false },
  ] as const;
  const shedding: CardValue = { ...card, total: 10, penned: 6, pens: [...pens] };
  expect(cardText(shedding, 34_500).penned).toEqual([
    { label: 'Pen A, shut, 1 wrong', value: '4 of 5' },
    { label: 'Pen B', value: '2 of 5' },
  ]);
  const outcome = { gatePoints: 50, penned: 6, wrong: 1, total: 10, lost: 0, secondsLeft: 20, calm: 100, strays: 0 };
  const sum = scoreOf(outcome, TrialConfigSchema.parse({ postSprite: 'test:post' }));
  const result = { course: 'herdwise:shedding_ring', reason: 'pen', ...outcome, ...sum, rosette: 'white', dogs: 3, class: 'pack', barks: 0, bowled: 0, dipped: 0 } as const;
  const text = resultText({ ...shedding, result });
  expect(text?.title).toBe('Both pens are shut');
  expect(text?.lines.at(-1)).toEqual(['In the wrong pen, 1', -20]);
  expect(text?.lines.reduce((total, [, points]) => total + points, 0)).toBe(text?.score);
});

scenario('Every dog on a course has the run card and its reach, and neither off it', async (t) => {
  const world = await startNursery(t);
  const [gyp, moss] = await team(world, ['gyp', 'moss']);
  const copy = await onTheField(world, gyp);
  const get = (dog: typeof gyp) => copy.entities.get(dog.self().id as EntityId, Card)?.run;
  await world.advance({ ticks: 2 });
  expect(get(gyp)).toMatchObject({ phase: 'waiting', penned: 0, total: 12, nextGate: 1, goal: { x: 23, y: 15 }, flock: { x: 28, y: 8 }, untilMs: null, strays: 0, calm: 100, result: null });
  expect(copy.entities.get(gyp.self().id as EntityId, Reach)).toEqual({ tiles: 5 });

  await startRun(world, gyp);
  await world.advance({ ticks: 1 });
  expect(get(gyp)).toMatchObject({ phase: 'running', untilMs: (world.server.modules.use('trial').run(copy)?.until ?? 0) * 50 });
  // A dog that comes later has the card too.
  await onTheField(world, moss);
  await world.advance({ ticks: 2 });
  expect(get(moss)).toEqual(get(gyp));

  const [sheep] = world.server.modules.use('flock').animals(copy);
  const pos = copy.entities.get(sheep as EntityId, Position);
  if (pos === undefined) throw new Error('no sheep');
  copy.entities.set(sheep as EntityId, Position, { ...pos, x: 37, y: 27 });
  await world.advance({ ticks: 1 });
  expect(get(gyp)).toMatchObject({ penned: 1 });

  putAt(copy, moss, 2, 25);
  expect(await moss.intent('core:moveTo', { x: 1, y: 25, floor: 0 })).toEqual({ ok: true });
  await moss.waitFor(() => moss.mapId() === 'herdwise:showground', { what: 'the showground', timeoutTicks: 100 });
  await world.advance({ ticks: 2 });
  const showground = world.server.world.instanceOf(moss.self().id as EntityId);
  expect(showground?.entities.get(moss.self().id as EntityId, Card)).toEqual({ run: null });
  expect(showground?.entities.get(moss.self().id as EntityId, Reach)).toEqual({ tiles: 0 });
});

scenario('The run card tells a dog that is alone on a course for teams, until another one comes', async (t) => {
  const world = await startNursery(t);
  const [gyp, moss] = await team(world, ['gyp', 'moss']);
  const nursery = await onTheField(world, moss);
  await world.advance({ ticks: 2 });
  // The Nursery Field is where a new dog goes alone.
  expect(nursery.entities.get(moss.self().id as EntityId, Card)?.run?.wantsTeam).toBe(false);
  const fell = await onTheField(world, gyp, 'tarnFell');
  const wantsTeam = () => fell.entities.get(gyp.self().id as EntityId, Card)?.run?.wantsTeam;
  await world.advance({ ticks: 2 });
  expect(wantsTeam()).toBe(true);
  putAt(nursery, moss, 2, 25);
  expect(await moss.intent('core:moveTo', { x: 1, y: 25, floor: 0 })).toEqual({ ok: true });
  await moss.waitFor(() => moss.mapId() === 'herdwise:showground', { what: 'the showground', timeoutTicks: 100 });
  expect(await onTheField(world, moss, 'tarnFell')).toBe(fell);
  await world.advance({ ticks: 2 });
  expect(wantsTeam()).toBe(false);
});
