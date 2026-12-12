import { open, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { formatTicks, parseTicks, type Tick } from './ticks.ts';

/**
 * Size in bytes of `{code}.csv` tail to read.
 */
export const TAIL_SIZE = 4096;

/**
 * Last Ticks of a currency: Ticks from `{code}.csv` tail, then the Tick from
 * `{code}.latest.csv`.
 */
export type Tail = {
  /**
   * Byte of `{code}.csv` where the tail starts: Ticks are written from here.
   */
  offset: number;

  ticks: Tick[];
};

const getCsvPath = (dir: string, code: string): string => {
  return join(dir, `${code}.csv`);
};

const getLatestCsvPath = (dir: string, code: string): string => {
  return join(dir, `${code}.latest.csv`);
};

/**
 * Reads last Ticks of a currency from `{code}.csv` tail and
 * `{code}.latest.csv` in a directory.
 *
 * Incomplete first line of the tail is skipped. Whole file is read when it
 * is not longer than tail size.
 *
 * @throws When any of files is missing
 * @throws When there are no complete lines in `{code}.csv` tail
 * @throws When `{code}.latest.csv` has not exactly one Tick
 * @throws When `{code}.csv` tail and `{code}.latest.csv` are not valid Ticks
 * together
 */
export const readTail = async (
  dir: string,
  code: string,
  size = TAIL_SIZE,
): Promise<Tail> => {
  const file = await open(getCsvPath(dir, code), 'r');

  try {
    const { size: fileSize } = await file.stat();

    // One byte before the tail tells if the tail starts on a line start
    const start = Math.max(0, fileSize - size - 1);
    const buffer = Buffer.alloc(fileSize - start);

    await file.read(buffer, 0, buffer.length, start);

    const index = buffer.indexOf('\n');
    const lineStart = start === 0 ? 0 : index + 1;

    if ((start > 0 && index === -1) || lineStart === buffer.length) {
      throw new Error('Missing csv ticks');
    }

    const csvTail = buffer.subarray(lineStart).toString();
    const latestCsv = await readFile(getLatestCsvPath(dir, code), 'utf8');
    const latestTicks = parseTicks(latestCsv);

    if (latestTicks.length !== 1) {
      throw new Error(
        `Invalid latest csv ticks: expected 1, got ${latestTicks.length}`,
      );
    }

    return {
      offset: start + lineStart,
      ticks: parseTicks(csvTail + latestCsv),
    };
  } finally {
    await file.close();
  }
};

/**
 * Writes last Ticks of a currency to `{code}.csv` from tail offset and to
 * `{code}.latest.csv` in a directory.
 *
 * `{code}.csv` is written first: when writing stops between files, a date
 * gets repeated and reading fails, instead of a date silently missing.
 *
 * @throws When there are less than two Ticks
 * @throws When Ticks are not valid
 * @throws When `{code}.csv` is missing
 */
export const writeTail = async (
  dir: string,
  code: string,
  tail: Tail,
): Promise<void> => {
  if (tail.ticks.length < 2) {
    throw new Error('Missing csv ticks');
  }

  const csvTail = formatTicks(tail.ticks.slice(0, -1));
  const latestCsv = formatTicks(tail.ticks.slice(-1));

  parseTicks(csvTail + latestCsv);

  const file = await open(getCsvPath(dir, code), 'r+');

  try {
    await file.truncate(tail.offset);
    await file.write(csvTail, tail.offset);
  } finally {
    await file.close();
  }

  await writeFile(getLatestCsvPath(dir, code), latestCsv);
};
