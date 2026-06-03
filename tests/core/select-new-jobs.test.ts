import { describe, it, expect } from 'vitest';
import { selectNewJobs } from '../../src/core/probe.js';
import type { Job } from '../../src/core/types.js';

const mk = (externalId: string): Job => ({
  sourceId: 'bytedance', externalId, company: '字节跳动', title: 't', base: [],
  internType: '未知', applyUrl: 'u', rawJd: '', rawJdHash: 'h', status: '开放',
  postedAt: null, firstSeenAt: 'n', lastCrawledAt: 'n', dedupKey: 'd',
});

describe('selectNewJobs', () => {
  it('只返回 externalId 不在已知集合中的岗位', () => {
    const fetched = [mk('1'), mk('2'), mk('3')];
    const known = new Set(['2']);
    expect(selectNewJobs(fetched, known).map((j) => j.externalId)).toEqual(['1', '3']);
  });
  it('已知集合为空时全部为新', () => {
    expect(selectNewJobs([mk('1')], new Set()).map((j) => j.externalId)).toEqual(['1']);
  });
  it('全部已知时返回空', () => {
    expect(selectNewJobs([mk('1')], new Set(['1']))).toEqual([]);
  });
});
