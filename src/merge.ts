import type { Tick } from './ticks.ts';

/**
 * Merges previous Ticks of a currency with next Ticks from API.
 *
 * Everything from the first next date is replaced with next Ticks. Previous
 * Ticks are returned as is when there are no next Ticks.
 */
export const mergeTicks = (prev: Tick[], next: Tick[]): Tick[] => {
  const nextFirstDate = next[0]?.[0];

  if (nextFirstDate === undefined) {
    return prev;
  }

  return [...prev.filter(([date]) => date < nextFirstDate), ...next];
};
