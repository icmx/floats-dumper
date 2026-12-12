import { readTail, writeTail, type Tail } from './files.ts';
import { mergeTicks } from './merge.ts';
import type { Tick } from './ticks.ts';

/**
 * Reads tails of currencies in a directory and merges them with next Ticks.
 *
 * Every currency is merged even after errors, to report them all at once.
 *
 * @throws AggregateError with an error per failed currency
 */
export const mergeTails = async (
  dir: string,
  codes: string[],
  ticksByCode: Map<string, Tick[]>,
): Promise<Map<string, Tail>> => {
  const tails = new Map<string, Tail>();
  const errors: Error[] = [];

  for (const code of codes) {
    try {
      const tail = await readTail(dir, code);
      const ticks = mergeTicks(tail.ticks, ticksByCode.get(code) ?? []);

      tails.set(code, { offset: tail.offset, ticks });
    } catch (error) {
      errors.push(new Error(`Failed to merge ${code}`, { cause: error }));
    }
  }

  if (errors.length > 0) {
    throw new AggregateError(
      errors,
      `Failed to merge ${errors.length} currencies`,
    );
  }

  return tails;
};

/**
 * Writes tails of currencies to a directory.
 *
 * @throws When writing of any currency fails
 */
export const writeTails = async (
  dir: string,
  tails: Map<string, Tail>,
): Promise<void> => {
  for (const [code, tail] of tails) {
    try {
      await writeTail(dir, code, tail);
    } catch (error) {
      throw new Error(`Failed to write ${code}`, { cause: error });
    }
  }
};
