import { fetchRates } from './api.ts';
import { QUOTE_CODES } from './codes.ts';
import { mergeTails, writeTails } from './update.ts';

const DATA_DIR = 'data/v1/EUR';

const WINDOW_DAYS = 35;

const measure = async <T>(
  label: string,
  callback: () => Promise<T>,
): Promise<T> => {
  const start = performance.now();
  const result = await callback();

  console.log(`${label}: ${Math.round(performance.now() - start)} ms`);

  return result;
};

const from = new Date(Date.now() - WINDOW_DAYS * 86_400_000)
  .toISOString()
  .slice(0, 10);

console.log(`from: ${from}`);

const ticksByCode = await measure('fetch', () => fetchRates(from));

if (ticksByCode.size === 0) {
  throw new Error('Missing rates');
}

const tails = await measure('merge', () => {
  return mergeTails(DATA_DIR, QUOTE_CODES, ticksByCode);
});

await measure('write', () => writeTails(DATA_DIR, tails));
