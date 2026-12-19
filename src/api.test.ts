import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import { fetchRates, parseRates } from './api.ts';

const item = (fields: object = {}): object => {
  return {
    date: '2026-12-01',
    base: 'EUR',
    quote: 'USD',
    rate: 1.08,
    ...fields,
  };
};

describe('parseRates', () => {
  it('should parse valid rates', () => {
    const data = [
      { date: '2026-12-04', base: 'EUR', quote: 'AOA', rate: 995.91 },
      { date: '2026-12-04', base: 'EUR', quote: 'USD', rate: 1.1612 },
      { date: '2026-12-05', base: 'EUR', quote: 'AOA', rate: 996.42 },
      { date: '2026-12-05', base: 'EUR', quote: 'BTC', rate: 0.000023866 },
      { date: '2026-12-05', base: 'EUR', quote: 'EUR', rate: 1 },
      { date: '2026-12-05', base: 'EUR', quote: 'USD', rate: 1.1624 },
      { date: '2026-12-08', base: 'EUR', quote: 'USD', rate: 1.1598 },
    ];

    assert.deepEqual(
      parseRates(data),
      new Map([
        [
          'AOA',
          [
            ['2026-12-04', '995.91'],
            ['2026-12-05', '996.42'],
          ],
        ],
        [
          'USD',
          [
            ['2026-12-04', '1.1612'],
            ['2026-12-05', '1.1624'],
            ['2026-12-08', '1.1598'],
          ],
        ],
      ]),
    );
  });

  it('should convert rate numbers to text', () => {
    for (const [rate, text] of [
      [1685, '1685'],
      [1.1, '1.1'],
      [1.10, '1.1'],
      [0.000015418, '0.000015418'],
    ] as const) {
      assert.deepEqual(
        parseRates([item({ rate })]),
        new Map([['USD', [['2026-12-01', text]]]]),
        String(rate),
      );
    }
  });

  it('should return empty map for empty rates', () => {
    assert.deepEqual(parseRates([]), new Map());
  });

  it('should skip unknown codes and pivot code without checking date and rate', () => {
    const data = [
      item({ quote: 'BTC', rate: 1e-7 }),
      item({ quote: 'XYZ', date: '' }),
      item({ quote: 'EUR', rate: 1 }),
      item({ quote: 'usd' }),
    ];

    assert.deepEqual(parseRates(data), new Map());
  });

  it('should throw for non-array rates', () => {
    for (const data of [undefined, null, {}, '[]', 1, { rates: [] }]) {
      assert.throws(
        () => parseRates(data),
        /Invalid rates/,
        JSON.stringify(data),
      );
    }
  });

  it('should throw for non-pivot base, even for unknown codes', () => {
    for (const data of [
      item({ base: 'USD' }),
      item({ base: 'eur' }),
      item({ base: 'USD', quote: 'BTC' }),
    ]) {
      assert.throws(
        () => parseRates([data]),
        /Invalid base/,
        JSON.stringify(data),
      );
    }
  });

  it('should throw for invalid dates', () => {
    for (const date of [
      '',
      '2026-1-01',
      '2026/12/01',
      '2026-12-01T00:00:00Z',
      '2026-12-01,1.08',
      '2026-12-01\n',
    ]) {
      assert.throws(
        () => parseRates([item({ date })]),
        /Invalid date/,
        date,
      );
    }
  });

  it('should throw for repeated or descending dates of a code', () => {
    for (const data of [
      [item({ date: '2026-12-01' }), item({ date: '2026-12-01' })],
      [item({ date: '2026-12-02' }), item({ date: '2026-12-01' })],
      [
        item({ date: '2026-12-01' }),
        item({ date: '2026-12-03' }),
        item({ date: '2026-12-02' }),
      ],
      [
        item({ date: '2026-12-02' }),
        item({ date: '2026-12-01', quote: 'AOA' }),
        item({ date: '2026-12-01' }),
      ],
    ]) {
      assert.throws(
        () => parseRates(data),
        /Invalid order/,
        JSON.stringify(data),
      );
    }
  });

  it('should throw for invalid rates', () => {
    for (const rate of [0, -0, -1.08, 1e-7, 1e21, NaN, Infinity]) {
      assert.throws(
        () => parseRates([item({ rate })]),
        /Invalid rate/,
        String(rate),
      );
    }
  });
});

describe('fetchRates', () => {
  const mockFetch = (results: (Response | Error)[]) => {
    return mock.method(globalThis, 'fetch', async () => {
      const result = results.shift();

      if (result instanceof Error) {
        throw result;
      }

      return result;
    });
  };

  const okResponse = () => {
    return Response.json([item()]);
  };

  afterEach(() => {
    mock.restoreAll();
  });

  it('should fetch rates since date', async () => {
    const fetch = mockFetch([okResponse()]);

    assert.deepEqual(
      await fetchRates('2026-11-07'),
      new Map([['USD', [['2026-12-01', '1.08']]]]),
    );

    assert.deepEqual(
      fetch.mock.calls.map((call) => call.arguments[0]),
      ['https://api.frankfurter.dev/v2/rates?from=2026-11-07&base=EUR'],
    );
  });

  it('should retry network errors, 429 and 5xx responses', async () => {
    const fetch = mockFetch([
      new TypeError('fetch failed'),
      new Response('', { status: 429 }),
      new Response('', { status: 503 }),
      okResponse(),
    ]);
    const warn = mock.method(console, 'warn', () => {});

    assert.deepEqual(
      await fetchRates('2026-11-07', { attempts: 4, delay: 0 }),
      new Map([['USD', [['2026-12-01', '1.08']]]]),
    );

    assert.equal(fetch.mock.callCount(), 4);
    assert.equal(warn.mock.callCount(), 3);
  });

  it('should throw after last attempt', async () => {
    const fetch = mockFetch([
      new Response('', { status: 503 }),
      new Response('', { status: 503 }),
    ]);
    const warn = mock.method(console, 'warn', () => {});

    await assert.rejects(
      () => fetchRates('2026-11-07', { attempts: 2, delay: 0 }),
      /Invalid response: 503/,
    );

    assert.equal(fetch.mock.callCount(), 2);
    assert.equal(warn.mock.callCount(), 1);
  });

  it('should not retry other responses and invalid rates', async () => {
    for (const [response, error] of [
      [
        new Response('{"status":422,"message":"invalid date"}', {
          status: 422,
        }),
        /Invalid response: 422 {"status":422,"message":"invalid date"}/,
      ],
      [Response.json({ rates: [] }), /Invalid rates/],
    ] as const) {
      const fetch = mockFetch([response]);

      await assert.rejects(
        () => fetchRates('2026-11-07', { delay: 0 }),
        error,
      );

      assert.equal(fetch.mock.callCount(), 1);

      mock.restoreAll();
    }
  });
});
