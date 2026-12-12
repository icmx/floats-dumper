import type { Tick } from './ticks.ts';

/**
 * Merges previous Ticks of a currency with next Ticks from API.
 *
 * Everything from the first next date is replaced with next Ticks. Previous
 * Ticks are returned as is when there are no next Ticks.
 *
 * @throws When there are next Ticks but no previous Ticks
 * @throws When next Ticks start before previous Ticks
 * @throws When next Ticks start after previous Ticks end
 * @throws When next Ticks end before previous Ticks end
 */
export const mergeTicks = (prev: Tick[], next: Tick[]): Tick[] => {
  const nextFirstDate = next[0]?.[0];
  const nextLastDate = next.at(-1)?.[0];

  if (nextFirstDate === undefined || nextLastDate === undefined) {
    return prev;
  }

  const prevFirstDate = prev[0]?.[0];
  const prevLastDate = prev.at(-1)?.[0];

  if (prevFirstDate === undefined || prevLastDate === undefined) {
    throw new Error('Missing prev ticks');
  }

  if (nextFirstDate < prevFirstDate) {
    throw new Error(`Missing prev ticks before "${prevFirstDate}"`);
  }

  if (nextFirstDate > prevLastDate) {
    throw new Error(
      `Missing ticks between "${prevLastDate}" and "${nextFirstDate}"`,
    );
  }

  if (nextLastDate < prevLastDate) {
    throw new Error(`Stale next ticks: "${nextLastDate}" < "${prevLastDate}"`);
  }

  return [...prev.filter(([date]) => date < nextFirstDate), ...next];
};
