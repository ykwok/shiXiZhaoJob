import { describe, it, expect } from 'vitest';
import { sha256 } from '../../src/core/hash.js';

describe('sha256', () => {
  it('对相同输入产出相同 64 位十六进制', () => {
    const a = sha256('hello');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(sha256('hello')).toBe(a);
  });
  it('对不同输入产出不同值', () => {
    expect(sha256('a')).not.toBe(sha256('b'));
  });
});
