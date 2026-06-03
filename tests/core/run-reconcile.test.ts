import { describe, it, expect } from 'vitest';
import { runReconcile } from '../../src/core/reconcile.js';
import { InMemoryJobsRepo } from '../../src/infra/in-memory-jobs-repo.js';
import type { ReconcileSource, OpenSnapshot, DetailExistence } from '../../src/core/ports.js';
import type { Job, JobStatus } from '../../src/core/types.js';

const mkJob = (externalId: string, status: JobStatus): Job => ({
  sourceId: 'bytedance', externalId, company: '字节跳动', title: 't', base: [],
  internType: '未知', applyUrl: 'u', rawJd: '', rawJdHash: 'h', status,
  postedAt: null, firstSeenAt: 'n', lastCrawledAt: 'n', dedupKey: 'd',
});

function fakeSource(openIds: string[], opts: {
  reportedCount?: number; fetchedCount?: number; detail?: DetailExistence;
} = {}): ReconcileSource {
  const set = new Set(openIds);
  return {
    sourceId: 'bytedance',
    async fetchAllOpenIds(): Promise<OpenSnapshot> {
      return {
        openExternalIds: set,
        reportedCount: opts.reportedCount ?? set.size,
        fetchedCount: opts.fetchedCount ?? set.size,
      };
    },
    async fetchDetailExists(): Promise<DetailExistence> {
      return opts.detail ?? 'unknown';
    },
  };
}

const now = () => '2026-06-03T12:00:00.000Z';

describe('runReconcile', () => {
  it('开放岗仍在列表 → 计入 verifiedOpen、不降级', async () => {
    const repo = new InMemoryJobsRepo();
    await repo.upsertJobs([mkJob('1', '开放'), mkJob('2', '开放')]);
    const res = await runReconcile({ source: fakeSource(['1', '2']), repo, now });
    expect(res).toMatchObject({ aborted: false, downgraded: 0, toReview: 0, reopened: 0 });
    expect(repo.verifiedOpen.sort()).toEqual(['1', '2']);
  });

  it('开放岗消失 + 探空 gone → 已下架', async () => {
    const repo = new InMemoryJobsRepo();
    await repo.upsertJobs([mkJob('1', '开放')]);
    const res = await runReconcile({ source: fakeSource([], { detail: 'gone' }), repo, now });
    expect(res).toMatchObject({ aborted: false, downgraded: 1 });
    expect(repo.applied[0]).toMatchObject({ externalId: '1', to: '已下架' });
  });

  it('开放岗消失但探空 unknown → 待核验（不错杀）', async () => {
    const repo = new InMemoryJobsRepo();
    await repo.upsertJobs([mkJob('1', '开放')]);
    const res = await runReconcile({ source: fakeSource([], { detail: 'unknown' }), repo, now });
    expect(res).toMatchObject({ toReview: 1, downgraded: 0 });
    expect(repo.applied[0]).toMatchObject({ to: '待核验' });
  });

  it('待核验岗重现开放列表 → 复活为开放', async () => {
    const repo = new InMemoryJobsRepo();
    await repo.upsertJobs([mkJob('1', '待核验')]);
    const res = await runReconcile({ source: fakeSource(['1']), repo, now });
    expect(res).toMatchObject({ reopened: 1 });
    expect(repo.applied[0]).toMatchObject({ to: '开放', reopened: true });
  });

  it('已下架岗仍不在列表 → 不探空、不变更', async () => {
    const repo = new InMemoryJobsRepo();
    await repo.upsertJobs([mkJob('1', '已下架')]);
    const res = await runReconcile({ source: fakeSource([]), repo, now });
    expect(res).toMatchObject({ checked: 1, downgraded: 0, toReview: 0, reopened: 0 });
    expect(repo.applied).toEqual([]);
  });

  it('抓取不全 → aborted，绝不降级', async () => {
    const repo = new InMemoryJobsRepo();
    await repo.upsertJobs([mkJob('1', '开放')]);
    const res = await runReconcile({
      source: fakeSource([], { reportedCount: 100, fetchedCount: 10 }), repo, now,
    });
    expect(res.aborted).toBe(true);
    expect(repo.applied).toEqual([]);
    expect(repo.verifiedOpen).toEqual([]);
  });
});
