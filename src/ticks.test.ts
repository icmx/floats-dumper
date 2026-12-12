import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatTicks, parseTicks, type Tick } from './ticks.ts';

describe('parseTicks', () => {
  it('should parse valid text', () => {
    const text = '2026-12-01,1.0849\n2026-12-02,0.000018\n2026-12-03,110\n';

    assert.deepEqual(parseTicks(text), [
      ['2026-12-01', '1.0849'],
      ['2026-12-02', '0.000018'],
      ['2026-12-03', '110'],
    ]);
  });

  it('should keep rate text as is', () => {
    assert.deepEqual(parseTicks('2026-12-01,1.10\n'), [
      ['2026-12-01', '1.10'],
    ]);
  });

  it('should allow missing days', () => {
    assert.deepEqual(parseTicks('2026-12-01,1.08\n2026-12-05,1.09\n'), [
      ['2026-12-01', '1.08'],
      ['2026-12-05', '1.09'],
    ]);
  });

  it('should throw for repeated or descending dates', () => {
    for (const text of [
      '2026-12-01,1.08\n2026-12-01,1.09\n',
      '2026-12-02,1.08\n2026-12-01,1.09\n',
      '2026-12-01,1.08\n2026-12-03,1.09\n2026-12-02,1.10\n',
    ]) {
      assert.throws(() => parseTicks(text), /Invalid order/, text);
    }
  });

  it('should throw for missing newline at the end', () => {
    assert.throws(() => parseTicks(''), /Missing newline/);
    assert.throws(() => parseTicks('2026-12-01,1.08'), /Missing newline/);
  });

  it('should throw for invalid lines', () => {
    for (const text of [
      '\n',
      '2026-12-01,1.08\n\n',
      '\n2026-12-01,1.08\n',
      '2026-12-01\n',
      '2026-12-01,1.08,1.09\n',
    ]) {
      assert.throws(() => parseTicks(text), /Invalid line/, text);
    }
  });

  it('should throw for invalid dates', () => {
    for (const date of [
      '',
      '2026-1-01',
      '2026/12/01',
      '26-12-01',
      ' 2026-12-01',
      '2026-12-01T00:00:00Z',
    ]) {
      assert.throws(
        () => parseTicks(`${date},1.08\n`),
        /Invalid date/,
        date,
      );
    }
  });

  it('should throw for invalid rates', () => {
    for (const rate of [
      '',
      '-1',
      '+1',
      '01',
      '.5',
      '1.',
      '1e-5',
      '1.2abc',
      ' 1',
      '"1"',
      'Infinity',
      '1.08\r',
    ]) {
      assert.throws(
        () => parseTicks(`2026-12-01,${rate}\n`),
        /Invalid rate/,
        rate,
      );
    }
  });

  it('should throw for zero rates', () => {
    for (const rate of ['0', '0.0', '0.000']) {
      assert.throws(
        () => parseTicks(`2026-12-01,${rate}\n`),
        /Invalid rate/,
        rate,
      );
    }
  });
});

describe('formatTicks', () => {
  it('should format ticks', () => {
    const ticks: Tick[] = [
      ['2026-12-01', '1.0849'],
      ['2026-12-02', '0.000018'],
    ];

    assert.equal(
      formatTicks(ticks),
      '2026-12-01,1.0849\n2026-12-02,0.000018\n',
    );
  });

  it('should restore text parsed by parseTicks', () => {
    const text = '2026-12-01,1.10\n2026-12-05,110\n';

    assert.equal(formatTicks(parseTicks(text)), text);
  });
});
