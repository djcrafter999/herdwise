import type { EntityId, PlacedEntity } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import { Blocker, type MapInstance, Name, OK, Position, reject, Sprite, Unsaved } from '@flagstone-engine/sim';
import { sendBack } from './arrivals.ts';
import { handOutBandanas } from './bandanas.ts';
import { openBooths } from './booth.ts';
import { keepCalendar } from './calendar.ts';
import { keepCards } from './cards.ts';
import { keepBoards } from './boards.ts';
import { openTalk } from './folk.ts';
import { keepSeason } from './season.ts';
import { BoardsRead, Folk, Noticeboard, ReadIntent, type SeasonNews, type ShowApi, showModule, TalkIntent } from './shared.ts';

export const show = defineServer(showModule, (ctx): ShowApi => {
  const placed = ctx.placed('herdwise:show_folk');
  const placedBoards = ctx.placed('herdwise:noticeboard');
  const calendar = keepCalendar(ctx);
  const boards = keepBoards(ctx, calendar);
  // The order of a day's end: the points are paid by the boards, and then the boards are cleared.
  const season = keepSeason(ctx, calendar, boards);
  calendar.onDayEnd(() => boards.clearToday());
  const cards = keepCards(ctx, boards, calendar, season);
  const talk = openTalk(ctx, boards, cards);

  /** A figure or a board: stands on its tile, blocks it and can be looked past. */
  const stand = (instance: MapInstance, at: PlacedEntity, name: string, spriteId: string, animation = 'idle'): EntityId => {
    const id = instance.entities.create();
    instance.entities.set(id, Unsaved, {});
    instance.entities.set(id, Position, { x: at.x, y: at.y, floor: at.floor, facing: 'south' });
    instance.entities.set(id, Sprite, { spriteId, animation });
    instance.entities.set(id, Blocker, { movement: true, sight: false });
    instance.entities.set(id, Name, { name });
    return id;
  };
  const placeAll = (instance: MapInstance): void => {
    for (const { mapId, entity: at, props } of placed) {
      if (mapId === instance.mapId) instance.entities.set(stand(instance, at, props.name, props.sprite, props.animation), Folk, { lines: props.lines });
    }
    for (const { mapId, entity: at, props } of placedBoards) {
      if (mapId === instance.mapId)
        instance.entities.set(stand(instance, at, props.name, props.sprite), Noticeboard, { course: props.course ?? null });
    }
  };
  // The shared copies are there before the modules, and are not announced.
  for (const instance of ctx.world.instances.list()) placeAll(instance);
  ctx.onInstanceCreated(placeAll);

  const isBeside = (instance: MapInstance, player: EntityId, id: EntityId): boolean => {
    const at = instance.entities.get(id, Position);
    const from = instance.entities.get(player, Position);
    if (at === undefined || from === undefined || at.floor !== from.floor) return false;
    return Math.max(Math.abs(at.x - from.x), Math.abs(at.y - from.y)) <= 1;
  };

  const newsFor = (player: EntityId): SeasonNews => {
    const { season: number, day } = calendar.today();
    const standings = season.standings();
    const name = ctx.world.instanceOf(player)?.entities.get(player, Name)?.name;
    const at = standings.findIndex((standing) => standing.name === name);
    return {
      ...{ season: number, day, days: ctx.config.calendar.days, standings: standings.slice(0, ctx.config.boardSize) },
      own: standings[at] === undefined ? null : { place: at + 1, points: standings[at].points },
    };
  };
  ctx.intent(ReadIntent, (instance, player, { entity }) => {
    const board = instance.entities.get(entity as EntityId, Noticeboard);
    if (board === undefined) return reject('not_board');
    if (!isBeside(instance, player, entity as EntityId)) return reject('too_far');
    const shown = board.course === null ? boards.all() : [boards.course(board.course) ?? []].flat();
    ctx.notify(BoardsRead, { course: board.course, boards: [...shown], news: board.course === null ? newsFor(player) : null }, [player]);
    return OK;
  });

  // Each click gives the next line that fits the dog.
  ctx.intent(TalkIntent, (instance, player, { entity }) => {
    const id = entity as EntityId;
    const folk = instance.entities.get(id, Folk);
    if (folk === undefined) return reject('not_folk');
    if (!isBeside(instance, player, id)) return reject('too_far');
    return talk.say(player, instance.entities.get(id, Name)?.name ?? '', folk.lines) ? OK : reject('not_folk');
  });

  // R31: every team of a show day meets the same flock, and the next day another. A run that is on goes on.
  ctx.use('flock').drawBy(() => calendar.today().past);
  calendar.onDayBegin(() => ctx.use('trial').redraw());

  sendBack(ctx, cards);
  openBooths(ctx);
  handOutBandanas(ctx);

  return { config: ctx.config, folk: (instance) => instance.entities.with(Folk), noticeboards: (instance) => instance.entities.with(Noticeboard), today: calendar.today, board: boards.of, standings: season.standings, card: cards.of, grant: cards.grant };
});
