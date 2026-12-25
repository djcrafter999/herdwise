import type { Boards } from './boards.ts';
import type { Calendar } from './calendar.ts';
import { numberWords, spanWords, unitWords } from './commentary.ts';
import type { Cup } from './cup.ts';
import type { CupResult } from './shared.ts';
import type { Shield } from './shield.ts';
import { type SeasonFacts, together } from './talk.ts';

/** What a line may say of the season as it stands; or, with a `result`, as it ended. */
export type News = (result?: CupResult) => SeasonFacts;

export function gatherNews(sources: {
  readonly days: number;
  readonly calendar: Calendar;
  readonly boards: Boards;
  readonly cup: Cup;
  readonly shield: Shield;
  readonly isHatEaten: () => boolean;
}): News {
  const { days, calendar, boards, cup, shield } = sources;
  return (result) => {
    const { season, day } = calendar.today();
    const { home, theirs } = result ?? boards.totals();
    const newest = shield.engraved().at(-1);
    const isLastDay = day >= days;
    return {
      day: numberWords(day),
      days: numberWords(days),
      ...(!isLastDay && { left: unitWords(days - day, 'day') }),
      hours: spanWords(calendar.secondsLeft()),
      season,
      home,
      scarsdale: theirs,
      gap: Math.abs(home - theirs),
      // A season that has just ended without a name on the Shield has none to read out.
      ...(newest !== undefined && (result === undefined || newest.season === result.season) && { newest: together(newest.names) }),
      isAhead: home > theirs,
      isLastDay,
      holder: cup.isHome() ? 'home' : cup.wins() === 0 ? 'never' : 'away',
      isHatEaten: sources.isHatEaten(),
    };
  };
}
