import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CODES } from './codes.ts';

describe('CODES', () => {
  it('should contain three uppercase letters codes', () => {
    for (const code of CODES) {
      assert.match(code, /^[A-Z]{3}$/);
    }
  });

  it('should be sorted and unique', () => {
    assert.deepEqual(CODES, [...new Set(CODES)].toSorted());
  });
});
