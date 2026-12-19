import { setTimeout as sleep } from 'node:timers/promises';
import { PIVOT_CODE, QUOTE_CODES } from './codes.ts';
import { isValidDate, isValidRate, type Tick } from './ticks.ts';

type Item = {
  date: string;
  base: string;
  quote: string;
  rate: number;
};

type FetchOptions = {
  attempts?: number;
  delay?: number;
  timeout?: number;
};

const RATES_URL = 'https://api.frankfurter.dev/v2/rates';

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

/**
 * Fetches Ticks by currency code from Frankfurter API v2 rates since a date.
 *
 * Without `to` date, CDN caches the response only until UTC midnight or the
 * next data import in API.
 *
 * Retries network errors, timeouts, 429 and 5xx responses.
 *
 * @throws When response is not ok after all attempts
 * @throws When rates are not valid, see {@link parseRates}
 */
export const fetchRates = async (
  from: string,
  { attempts = 3, delay = 30_000, timeout = 30_000 }: FetchOptions = {},
): Promise<Map<string, Tick[]>> => {
  const params = new URLSearchParams({ from, base: PIVOT_CODE });
  const url = `${RATES_URL}?${params}`;

  for (let attempt = 1; ; attempt += 1) {
    // Stays 0 when there is no response at all
    let status = 0;

    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(timeout),
      });

      status = response.status;

      if (!response.ok) {
        throw new Error(
          `Invalid response: ${status} ${await response.text()}`,
        );
      }

      return parseRates(await response.json());
    } catch (error) {
      const isRetryable = status === 0 || status === 429 || status >= 500;

      if (!isRetryable || attempt >= attempts) {
        throw error;
      }

      console.warn(
        `fetch: attempt ${attempt}/${attempts} failed, retrying in ${delay / 1000} s`,
        error,
      );
    }

    await sleep(delay);
  }
};
