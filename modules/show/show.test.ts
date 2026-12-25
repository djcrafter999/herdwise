import type { EntityId } from '@flagstone-engine/schema';
import { Name } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import shepherd from '../../content/lines/lines_shepherd.json' with { type: 'json' };
import { type Bot, putAt, startNursery } from '../trial/field.ts';
import type {} from './shared.ts';

/** The system lines a player has been sent. */
const said = (dog: Bot): string[] =>
  dog
    .events()
    .filter((e) => e.name === 'chat:line')
    .map((e) => e.data as { channel: string; text: string })
    .filter((m) => m.channel === 'system')
    .map((m) => m.text);

scenario('A click on Wilf sends his next line, to that player only', async (t) => {
  const world = await startNursery(t);
  const gyp = await world.bot('gyp');
  const moss = await world.bot('moss');
  const showground = world.server.world.instanceOf(gyp.self().id as EntityId);
  if (showground === undefined) throw new Error('the dog is on no map');
  const wilf = world.server.modules.use('show').folk(showground).find((id) => showground.entities.get(id, Name)?.name === 'Wilf Dobson');
  const talk = () => gyp.intent('show:talk', { entity: wilf ?? 0 });

  expect(await talk()).toMatchObject({ ok: false, code: 'too_far' });
  expect(await gyp.intent('show:talk', { entity: moss.self().id })).toMatchObject({ ok: false, code: 'not_folk' });

  putAt(showground, gyp, 34, 35);
  putAt(showground, moss, 35, 35);
  // Of his lines a new dog hears those that ask nothing of its card, in order.
  const lines = shepherd.lines.filter((line) => line.if === undefined && line.when === undefined).map((line) => `Wilf Dobson: ${line.text}`);
  expect(lines).toHaveLength(5);
  for (let i = 1; i <= 5; i++) {
    expect(await talk()).toEqual({ ok: true });
    await world.advance({ ticks: 2 });
    expect(said(gyp).slice(1)).toEqual(lines.slice(0, i));
  }
  // After the last line comes the first.
  expect(await talk()).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(said(gyp).at(-1)).toBe(lines[0]);
  // The other dog has had its welcome, and nothing from Wilf.
  expect(said(moss)).toHaveLength(1);
  expect(said(moss)[0]).toMatch(/^Mrs Garside: /);
});
