import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { readTail } from './files.ts';

// 16 bytes per line, 48 bytes in total
const csv = '2026-12-01,1.08\n2026-12-02,1.09\n2026-12-03,1.10\n';

const latestCsv = '2026-12-04,1.11\n';

let dir = '';

const writeFiles = async (csvText: string, latestCsvText: string) => {
  await writeFile(join(dir, 'USD.csv'), csvText);
  await writeFile(join(dir, 'USD.latest.csv'), latestCsvText);
};

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'floats-dumper-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('readTail', () => {
  it('should read whole file not longer than tail size', async () => {
    await writeFiles(csv, latestCsv);

    for (const size of [4096, 48, 47]) {
      assert.deepEqual(
        await readTail(dir, 'USD', size),
        {
          offset: 0,
          ticks: [
            ['2026-12-01', '1.08'],
            ['2026-12-02', '1.09'],
            ['2026-12-03', '1.10'],
            ['2026-12-04', '1.11'],
          ],
        },
        String(size),
      );
    }
  });

  it('should skip incomplete first line of tail', async () => {
    await writeFiles(csv, latestCsv);

    assert.deepEqual(await readTail(dir, 'USD', 20), {
      offset: 32,
      ticks: [
        ['2026-12-03', '1.10'],
        ['2026-12-04', '1.11'],
      ],
    });
  });

  it('should keep first line of tail starting on line start', async () => {
    await writeFiles(csv, latestCsv);

    assert.deepEqual(await readTail(dir, 'USD', 32), {
      offset: 16,
      ticks: [
        ['2026-12-02', '1.09'],
        ['2026-12-03', '1.10'],
        ['2026-12-04', '1.11'],
      ],
    });
  });

  it('should throw for missing files', async () => {
    await assert.rejects(() => readTail(dir, 'USD'), { code: 'ENOENT' });

    await writeFile(join(dir, 'USD.csv'), csv);

    await assert.rejects(() => readTail(dir, 'USD'), { code: 'ENOENT' });
  });

  it('should throw for missing csv ticks', async () => {
    for (const [csvText, size] of [
      ['', 4096],
      [csv, 10],
      ['2026-12-01,1.0800000000000000000000', 10],
    ] as const) {
      await writeFiles(csvText, latestCsv);

      await assert.rejects(
        () => readTail(dir, 'USD', size),
        /Missing csv ticks/,
        `${csvText} ${size}`,
      );
    }
  });

  it('should throw for not exactly one latest csv tick', async () => {
    await writeFiles(csv, '2026-12-04,1.11\n2026-12-05,1.12\n');

    await assert.rejects(
      () => readTail(dir, 'USD'),
      /Invalid latest csv ticks: expected 1, got 2/,
    );

    await writeFiles(csv, '');

    await assert.rejects(() => readTail(dir, 'USD'), /Missing newline/);
  });

  it('should throw for latest csv tick not after csv ticks', async () => {
    await writeFiles(csv, '2026-12-03,1.11\n');

    await assert.rejects(
      () => readTail(dir, 'USD'),
      /Invalid order: "2026-12-03"/,
    );
  });
});
