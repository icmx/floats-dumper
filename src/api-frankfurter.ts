import { CODES, PIVOT_CODE } from './codes.ts';
import { isValidDate, isValidRate, type Tick } from './ticks.ts';

type Item = {
  date: string;
  base: string;
  quote: string;
  rate: number;
};

const QUOTE_CODES: string[] = CODES.filter((code) => code !== PIVOT_CODE);

/**
 * Parses Ticks by currency code from Frankfurter API v2 rates in JSON.
 *
 * Skips unknown codes and pivot code. Currencies missing in rates are
 * missing in result too.
 *
 * @throws When rates are not an array
 * @throws When base is not pivot code
 * @throws When date or rate of a known code is not valid for a Tick
 * @throws When dates of a known code are not in strictly ascending order
 *
 * @see {@link https://frankfurter.dev/|Frankfurter}
 */
export const parseRates = (data: unknown): Map<string, Tick[]> => {
  if (!Array.isArray(data)) {
    throw new Error('Invalid rates: expected array');
  }

  const ticksByCode = new Map<string, Tick[]>();

  for (const item of data as Item[]) {
    if (item.base !== PIVOT_CODE) {
      throw new Error(`Invalid base: "${item.base}"`);
    }

    if (!QUOTE_CODES.includes(item.quote)) {
      continue;
    }

    const { date, quote } = item;
    const rate = String(item.rate);

    if (!isValidDate(date)) {
      throw new Error(`Invalid date: "${date}" (${quote})`);
    }

    if (!isValidRate(rate)) {
      throw new Error(`Invalid rate: "${rate}" (${quote}, ${date})`);
    }

    const ticks = ticksByCode.get(quote) ?? [];
    const prevDate = ticks.at(-1)?.[0] ?? '';

    if (date <= prevDate) {
      throw new Error(`Invalid order: "${date}" (${quote})`);
    }

    ticks.push([date, rate]);
    ticksByCode.set(quote, ticks);
  }

  return ticksByCode;
};
