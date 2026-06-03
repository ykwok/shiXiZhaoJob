import { describe, it, expect } from 'vitest';
import { toJob } from '../../src/core/normalize.js';
import type { RawJob } from '../../src/core/types.js';

const raw: RawJob = {
  sourceId: 'bytedance',
  externalId: '7300000000000000001',
  title: '产品运营实习生（抖音）',
  rawJd: '岗位职责：...\n\n任职要求：...',
  applyUrl: 'https://jobs.bytedance.com/campus/position/7300000000000000001/detail',
  cities: ['上海市', '北京·海淀'],
  internTypeRaw: '日常实习',
  category: '运营',
  postedAt: '2026-06-01T00:00:00.000Z',
};

describe('toJob', () => {
  it('映射并规范化全部字段', () => {
    const job = toJob(raw, { company: '字节跳动', now: '2026-06-03T10:00:00.000Z' });
    expect(job.company).toBe('字节跳动');
    expect(job.base).toEqual(['上海', '北京']);
    expect(job.internType).toBe('日常');
    expect(job.status).toBe('开放');           // 新岗来自开放列表
    expect(job.firstSeenAt).toBe('2026-06-03T10:00:00.000Z');
    expect(job.lastCrawledAt).toBe('2026-06-03T10:00:00.000Z');
    expect(job.rawJdHash).toMatch(/^[0-9a-f]{64}$/);
    expect(job.postedAt).toBe('2026-06-01T00:00:00.000Z');
  });

  it('dedupKey 由 公司|归一标题|排序城市|类型 组成且稳定', () => {
    const job = toJob(raw, { company: '字节跳动', now: '2026-06-03T10:00:00.000Z' });
    expect(job.dedupKey).toBe('字节跳动|产品运营实习生|上海,北京|日常');
  });

  it('postedAt 缺失时为 null', () => {
    const job = toJob({ ...raw, postedAt: undefined }, { company: '字节跳动', now: '2026-06-03T10:00:00.000Z' });
    expect(job.postedAt).toBeNull();
  });
});
