import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import type { Tick } from './ticks.ts';
import { mergeTails, writeTails } from './update.ts';

const csv = '2026-12-01,1.08\n2026-12-02,1.09\n';

const latestCsv = '2026-12-03,1.10\n';

let dir = '';

const writeFiles = async (code: string) => {
  await writeFile(join(dir, `${code}.csv`), csv);
  await writeFile(join(dir, `${code}.latest.csv`), latestCsv);
};

const readFiles = async (code: string): Promise<[string, string]> => {
  return [
    await readFile(join(dir, `${code}.csv`), 'utf8'),
    await readFile(join(dir, `${code}.latest.csv`), 'utf8'),
  ];
};

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'floats-dumper-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('mergeTails and writeTails', () => {
  it('should update currencies with next ticks and keep the rest', async () => {
    await writeFiles('GBP');
    await writeFiles('USD');

    const ticksByCode = new Map<string, Tick[]>([
      [
        'USD',
        [
          ['2026-12-03', '1.1001'],
          ['2026-12-04', '1.11'],
        ],
      ],
    ]);

    await writeTails(dir, await mergeTails(dir, ['GBP', 'USD'], ticksByCode));

    assert.deepEqual(await readFiles('GBP'), [csv, latestCsv]);

    assert.deepEqual(await readFiles('USD'), [
      '2026-12-01,1.08\n2026-12-02,1.09\n2026-12-03,1.1001\n',
      '2026-12-04,1.11\n',
    ]);
  });

  it('should throw for every failed currency', async () => {
    await writeFiles('GBP');
    await writeFiles('USD');

    const ticksByCode = new Map<string, Tick[]>([
      ['GBP', [['2026-12-05', '1.12']]],
      [
        'USD',
        [
          ['2026-12-03', '1.10'],
          ['2026-12-04', '1.11'],
        ],
      ],
    ]);

    await assert.rejects(
      () => mergeTails(dir, ['GBP', 'JPY', 'USD'], ticksByCode),
      (error) => {
        assert.ok(error instanceof AggregateError);
        assert.equal(error.message, 'Failed to merge 2 currencies');

        assert.deepEqual(
          error.errors.map(({ message, cause }) => [
            message,
            cause.code ?? cause.message,
          ]),
          [
            [
              'Failed to merge GBP',
              'Missing ticks between "2026-12-03" and "2026-12-05"',
            ],
            ['Failed to merge JPY', 'ENOENT'],
          ],
        );

        return true;
      },
    );
  });

  it('should throw for failed writing with currency code', async () => {
    await assert.rejects(
      () =>
        writeTails(
          dir,
          new Map([
            [
              'USD',
              {
                offset: 0,
                ticks: [
                  ['2026-12-01', '1.08'],
                  ['2026-12-02', '1.09'],
                ],
              },
            ],
          ]),
        ),
      (error) => {
        assert.ok(error instanceof Error);
        assert.equal(error.message, 'Failed to write USD');
        assert.equal((error.cause as NodeJS.ErrnoException).code, 'ENOENT');

        return true;
      },
    );
  });
});
