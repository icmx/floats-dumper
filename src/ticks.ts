/**
 * Exchange rate of a single day as date and rate tuple.
 *
 * Unlike Floats, both values are kept as text, exactly as in CSV.
 */
export type Tick = [date: string, rate: string];

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const RATE_PATTERN = /^(0|[1-9]\d*)(\.\d+)?$/;

const NON_ZERO_PATTERN = /[1-9]/;

/**
 * Checks Tick date text: `YYYY-MM-DD`.
 */
export const isValidDate = (date: string): boolean => {
  return DATE_PATTERN.test(date);
};

/**
 * Checks Tick rate text: plain non-negative decimal, not zero.
 */
export const isValidRate = (rate: string): boolean => {
  return RATE_PATTERN.test(rate) && NON_ZERO_PATTERN.test(rate);
};

const parseTick = (line: string): Tick => {
  const [date, rate, ...rest] = line.split(',');

  if (date === undefined || rate === undefined || rest.length > 0) {
    throw new Error(`Invalid line: "${line}"`);
  }

  if (!isValidDate(date)) {
    throw new Error(`Invalid date: "${date}"`);
  }

  if (!isValidRate(rate)) {
    throw new Error(`Invalid rate: "${rate}"`);
  }

  return [date, rate];
};

/**
 * Parses Ticks from CSV text.
 *
 * @throws When text is empty or does not end with a newline
 * @throws When any line is not a valid Tick
 * @throws When dates are not in strictly ascending order
 *
 * @see {@link https://github.com/icmx/floats/blob/develop/docs/SPECS.md#general-contract|Floats: Specs. General Contract}
 */
export const parseTicks = (text: string): Tick[] => {
  if (!text.endsWith('\n')) {
    throw new Error('Missing newline at the end of text');
  }

  const ticks = text
    .slice(0, -1)
    .split('\n')
    .map((line) => parseTick(line));

  let prevDate = '';

  for (const [date] of ticks) {
    if (date <= prevDate) {
      throw new Error(`Invalid order: "${date}"`);
    }

    prevDate = date;
  }

  return ticks;
};

/**
 * Formats Ticks to CSV text.
 *
 * Does not validate Ticks: parse the result with `parseTicks` for that.
 */
export const formatTicks = (ticks: Tick[]): string => {
  return ticks.map(([date, rate]) => `${date},${rate}\n`).join('');
};
