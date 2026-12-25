import type { EntityId } from '@flagstone-engine/schema';
import { Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { Reach } from '../flock/shared.ts';
import { cardText } from './card.ts';
import { onTheField, putAt, startNursery, startRun, team } from './field.ts';
import { Card, type CardValue } from './shared.ts';

const card: CardValue = {
  course: 'Nursery Field',
  phase: 'running',
  untilMs: 100_000,
  secondsLeft: null,
  penned: 3,
  total: 12,
  nextGate: 1,
  gatePoints: 0,
};

test('the run card says the clock, the penned and the next gate, and then how the run ended', () => {
  expect(cardText(card, 34_500)).toEqual({ clock: '1:06', penned: '3 of 12', next: 'Gate 1', line: '' });
  expect(cardText({ ...card, nextGate: null }, 100_500)).toMatchObject({ clock: '0:00', next: 'Pen' });
  const over = { ...card, phase: 'over', untilMs: null, gatePoints: 45 } as const;
  expect(cardText({ ...over, secondsLeft: 65 }, 0)).toMatchObject({
    clock: '1:05',
    line: expect.stringContaining('The pen is shut: 3 of 12 penned, 45 gate points.'),
  });
  expect(cardText({ ...over, secondsLeft: 0 }, 0).line).toContain('Time is up: 3 of 12 penned');
});

scenario('Every dog on a course has the run card and its reach, and neither off it', async (t) => {
  const world = await startNursery(t);
  const [gyp, moss] = await team(world, ['gyp', 'moss']);
  const copy = await onTheField(world, gyp);
  const get = (dog: typeof gyp) => copy.entities.get(dog.self().id as EntityId, Card)?.run;
  await world.advance({ ticks: 2 });
  expect(get(gyp)).toMatchObject({ phase: 'waiting', penned: 0, total: 12, nextGate: 1, untilMs: null });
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
