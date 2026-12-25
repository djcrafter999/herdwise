import type { EntityId } from '@flagstone-engine/schema';
import { MovedEvent, Position } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import barkRing from '../../content/particles/bark_ring.json' with { type: 'json' };
import flourish from '../../content/particles/pen_flourish.json' with { type: 'json' };
import bark from '../../content/sounds/snd_bark.json' with { type: 'json' };
import bleat from '../../content/sounds/snd_bleat_alarm.json' with { type: 'json' };
import clack from '../../content/sounds/snd_gate_clack.json' with { type: 'json' };
import close from '../../content/sounds/snd_pen_close.json' with { type: 'json' };
import { FlockConfigSchema } from '../flock/shared.ts';
import { type Bot, onTheField, putAt, startNursery, startRun, team } from './field.ts';

/** The events that make a sound: the browser plays it when the event reaches the player. */
const HEARD = [bark, bleat, clack, close].flatMap((sound) => sound.on.map((cue) => cue.event));

const heard = (dog: Bot): string[] =>
  dog.events().flatMap((e) => {
    if (e.name === 'audio:play') return [(e.data as { id: string }).id];
    return HEARD.includes(e.name) ? [e.name] : [];
  });

test('the ring of a bark goes out exactly as far as the bark reaches (R10)', () => {
  const tiles = (barkRing.speed * barkRing.lifetimeMs) / 1000;
  expect(tiles).toBe(FlockConfigSchema.parse({}).barkRadius);
  expect([barkRing.speedSpread, barkRing.lifetimeSpread]).toEqual([0, 0]);
  expect(flourish.on.map((cue) => cue.event)).toEqual(['trial:penClosed']);
});

scenario('The bell, a bark, a bleat, the gate and the pen are heard on their own copy of the course and on no other', async (t) => {
  const world = await startNursery(t);
  const [gyp, moss] = await team(world, ['gyp', 'moss']);
  const [nell] = await team(world, ['nell']);
  const copy = await onTheField(world, gyp);
  await onTheField(world, moss);
  await onTheField(world, nell);
  putAt(copy, moss, 3, 25);
  await startRun(world, gyp);
  const flock = world.server.modules.use('flock');
  const [ewe, wild] = flock.animals(copy) as [EntityId, EntityId];
  const put = (x: number, y: number): void => {
    const pos = copy.entities.get(ewe, Position);
    if (pos === undefined) throw new Error('no ewe');
    copy.entities.set(ewe, Position, { ...pos, x, y });
    copy.events.emit(MovedEvent, { entity: ewe, x, y });
  };
  expect(await gyp.intent('flock:bark', {})).toEqual({ ok: true });
  flock.setAlarm(copy, wild, 95);
  await world.advance({ ticks: 8 });
  // Through the gate alone, far ahead of the others, and into the pen.
  for (const other of flock.animals(copy)) if (other !== ewe) flock.remove(copy, other);
  await world.advance({ ticks: 20 });
  put(22, 14);
  put(22, 15);
  put(22, 16);
  await world.advance({ ticks: 1 });
  put(36, 27);
  putAt(copy, gyp, 31, 24);
  expect(await gyp.intent('trial:use', {})).toEqual({ ok: true });
  await world.advance({ ticks: 2 });

  const all = ['herdwise:snd_bell', 'flock:barked', 'flock:bleated', 'trial:gateCleared', 'trial:penClosed'];
  expect(heard(gyp)).toEqual(all);
  expect(heard(moss)).toEqual(all);
  expect(heard(nell)).toEqual([]);
});

scenario('The bell rings again at one minute left, and the horn sounds when the time is up', async (t) => {
  const world = await startNursery(t);
  const [gyp] = await team(world, ['gyp']);
  await onTheField(world, gyp);
  await startRun(world, gyp);
  const played = () => heard(gyp).filter((id) => id.startsWith('herdwise:'));
  await world.advance({ ticks: 3605 });
  expect(played()).toEqual(['herdwise:snd_bell', 'herdwise:snd_bell']);
  await world.advance({ ticks: 1200 });
  expect(played()).toEqual(['herdwise:snd_bell', 'herdwise:snd_bell', 'herdwise:snd_horn']);
});
