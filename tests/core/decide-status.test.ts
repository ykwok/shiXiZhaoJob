import { describe, it, expect } from 'vitest';
import { decideStatus } from '../../src/core/reconcile.js';

describe('decideStatus（宁可待核验，不可错杀开放岗）', () => {
  it('在开放列表 → 开放', () => {
    expect(decideStatus('开放', true, 'unknown')).toMatchObject({ to: '开放', reopened: false });
  });
  it('非开放态但重现于开放列表 → 复活为开放', () => {
    expect(decideStatus('待核验', true, 'unknown')).toMatchObject({ to: '开放', reopened: true });
    expect(decideStatus('已下架', true, 'unknown')).toMatchObject({ to: '开放', reopened: true });
  });
  it('消失 + 探空确认 gone → 已下架（强信号）', () => {
    expect(decideStatus('开放', false, 'gone')).toMatchObject({ to: '已下架', confidence: 'high' });
  });
  it('消失但探空 unknown（探空失败）→ 待核验，绝不错杀', () => {
    expect(decideStatus('开放', false, 'unknown')).toMatchObject({ to: '待核验', confidence: 'low' });
  });
  it('消失但探空 exists（与列表矛盾）→ 待核验', () => {
    expect(decideStatus('开放', false, 'exists')).toMatchObject({ to: '待核验', confidence: 'low' });
  });
});
