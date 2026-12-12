import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mergeTicks } from './merge.ts';
import type { Tick } from './ticks.ts';

const prev: Tick[] = [
  ['2026-12-01', '1.08'],
  ['2026-12-02', '1.09'],
  ['2026-12-03', '1.10'],
];

describe('mergeTicks', () => {
  it('should append new days', () => {
    const next: Tick[] = [
      ['2026-12-02', '1.09'],
      ['2026-12-03', '1.10'],
      ['2026-12-04', '1.11'],
    ];

    assert.deepEqual(mergeTicks(prev, next), [
      ['2026-12-01', '1.08'],
      ['2026-12-02', '1.09'],
      ['2026-12-03', '1.10'],
      ['2026-12-04', '1.11'],
    ]);
  });

  it('should give the same result for the same data', () => {
    const next: Tick[] = [
      ['2026-12-02', '1.09'],
      ['2026-12-03', '1.10'],
      ['2026-12-04', '1.11'],
    ];

    const merged = mergeTicks(prev, next);

    assert.deepEqual(mergeTicks(merged, next), merged);
  });

  it('should overwrite corrected rates', () => {
    const next: Tick[] = [
      ['2026-12-02', '1.0901'],
      ['2026-12-03', '1.10'],
    ];

    assert.deepEqual(mergeTicks(prev, next), [
      ['2026-12-01', '1.08'],
      ['2026-12-02', '1.0901'],
      ['2026-12-03', '1.10'],
    ]);
  });

  it('should fill missing days', () => {
    const prevWithGap: Tick[] = [
      ['2026-12-01', '1.08'],
      ['2026-12-03', '1.10'],
    ];

    const next: Tick[] = [
      ['2026-12-01', '1.08'],
      ['2026-12-02', '1.09'],
      ['2026-12-03', '1.10'],
    ];

    assert.deepEqual(mergeTicks(prevWithGap, next), next);
  });

  it('should merge next ticks with or without anchor date', () => {
    for (const next of [
      [
        ['2026-12-02', '1.09'],
        ['2026-12-03', '1.10'],
        ['2026-12-04', '1.11'],
      ],
      [
        ['2026-12-03', '1.10'],
        ['2026-12-04', '1.11'],
      ],
    ] satisfies Tick[][]) {
      assert.deepEqual(
        mergeTicks(prev, next),
        [
          ['2026-12-01', '1.08'],
          ['2026-12-02', '1.09'],
          ['2026-12-03', '1.10'],
          ['2026-12-04', '1.11'],
        ],
        next[0]?.[0],
      );
    }
  });

  it('should remove prev days missing in next ticks', () => {
    const next: Tick[] = [
      ['2026-12-02', '1.09'],
      ['2026-12-04', '1.11'],
    ];

    assert.deepEqual(mergeTicks(prev, next), [
      ['2026-12-01', '1.08'],
      ['2026-12-02', '1.09'],
      ['2026-12-04', '1.11'],
    ]);
  });

  it('should keep prev ticks without next ticks', () => {
    assert.deepEqual(mergeTicks(prev, []), prev);
  });

  it('should merge next ticks starting on first or last prev date', () => {
    const next: Tick[] = [
      ['2026-12-01', '1.0801'],
      ['2026-12-02', '1.09'],
      ['2026-12-03', '1.10'],
    ];

    assert.deepEqual(mergeTicks(prev, next), next);

    assert.deepEqual(mergeTicks(prev, [['2026-12-03', '1.1001']]), [
      ['2026-12-01', '1.08'],
      ['2026-12-02', '1.09'],
      ['2026-12-03', '1.1001'],
    ]);
  });

  it('should throw for missing prev ticks', () => {
    assert.throws(
      () => mergeTicks([], [['2026-12-01', '1.08']]),
      /Missing prev ticks$/,
    );
  });

  it('should throw for next ticks starting before prev ticks', () => {
    const next: Tick[] = [
      ['2026-11-30', '1.07'],
      ['2026-12-01', '1.08'],
      ['2026-12-02', '1.09'],
      ['2026-12-03', '1.10'],
    ];

    assert.throws(
      () => mergeTicks(prev, next),
      /Missing prev ticks before "2026-12-01"/,
    );
  });

  it('should throw for gap between prev and next ticks', () => {
    const next: Tick[] = [
      ['2026-12-05', '1.12'],
      ['2026-12-06', '1.13'],
    ];

    assert.throws(
      () => mergeTicks(prev, next),
      /Missing ticks between "2026-12-03" and "2026-12-05"/,
    );
  });

  it('should throw for next ticks ending before prev ticks', () => {
    const next: Tick[] = [
      ['2026-12-01', '1.08'],
      ['2026-12-02', '1.09'],
    ];

    assert.throws(
      () => mergeTicks(prev, next),
      /Stale next ticks: "2026-12-02" < "2026-12-03"/,
    );
  });
});
