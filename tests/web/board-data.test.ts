import { describe, it, expect } from 'vitest';
import { sortBoardJobs } from '../../src/web/board-data';
import type { BoardJob } from '../../src/web/types';

const j = (id: string, status: BoardJob['status'], postedAt: string | null): BoardJob => ({
  id, company: 'C', title: 't', base: ['北京'], internType: '日常', status, applyUrl: 'u', lastVerifiedAt: null, postedAt,
});

describe('sortBoardJobs', () => {
  it('开放 > 待核验 > 已满/已下架 置底', () => {
    const out = sortBoardJobs([j('a', '已招满', null), j('b', '开放', null), j('c', '待核验', null)]);
    expect(out.map((x) => x.id)).toEqual(['b', 'c', 'a']);
  });
  it('同状态按 postedAt 新→旧', () => {
    const out = sortBoardJobs([
      j('old', '开放', '2026-06-01T00:00:00.000Z'),
      j('new', '开放', '2026-06-03T00:00:00.000Z'),
    ]);
    expect(out.map((x) => x.id)).toEqual(['new', 'old']);
  });
});
