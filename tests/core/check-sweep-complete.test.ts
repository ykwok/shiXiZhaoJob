import { describe, it, expect } from 'vitest';
import { checkSweepComplete } from '../../src/core/reconcile.js';

describe('checkSweepComplete', () => {
  it('抓全（≥90%）→ ok', () => {
    expect(checkSweepComplete(100, 100).ok).toBe(true);
    expect(checkSweepComplete(100, 91).ok).toBe(true);
  });
  it('明显不全（<90%）→ 不 ok（本轮不得降级）', () => {
    expect(checkSweepComplete(100, 50).ok).toBe(false);
  });
  it('源说有岗但一个没抓到 → 不 ok', () => {
    expect(checkSweepComplete(100, 0).ok).toBe(false);
  });
  it('源本就 0 → ok（空库合法）', () => {
    expect(checkSweepComplete(0, 0).ok).toBe(true);
  });
});
