import { describe, it, expect } from 'vitest';
import { runProbe } from '../../src/core/probe.js';
import { InMemoryJobsRepo } from '../../src/infra/in-memory-jobs-repo.js';
import type { Notifier, SourceAdapter } from '../../src/core/ports.js';
import type { RawJob } from '../../src/core/types.js';

const raw = (externalId: string): RawJob => ({
  sourceId: 'bytedance', externalId, title: '运营实习生', rawJd: 'jd',
  applyUrl: `https://x/${externalId}`, cities: ['北京市'], internTypeRaw: '日常实习',
});

function fakeAdapter(ids: string[]): SourceAdapter {
  return { sourceId: 'bytedance', fetchNewest: async () => ids.map(raw) };
}

class CapturingNotifier implements Notifier {
  notified: string[] = [];
  async notifyNewJobs(jobs: { externalId: string }[]) {
    this.notified.push(...jobs.map((j) => j.externalId));
  }
}

describe('runProbe', () => {
  it('首次探测：全部为新岗，入库并通知', async () => {
    const repo = new InMemoryJobsRepo();
    const notifier = new CapturingNotifier();
    const res = await runProbe({
      adapter: fakeAdapter(['1', '2']), repo, notifier,
      company: '字节跳动', now: () => '2026-06-03T10:00:00.000Z',
    });
    expect(res).toEqual({ fetched: 2, fresh: 2 });
    expect(notifier.notified.sort()).toEqual(['1', '2']);
    expect([...(await repo.getKnownExternalIds('bytedance'))].sort()).toEqual(['1', '2']);
  });

  it('二次探测：只有新增的 3 被通知，1/2 不重复通知', async () => {
    const repo = new InMemoryJobsRepo();
    const notifier = new CapturingNotifier();
    const base = { repo, notifier, company: '字节跳动', now: () => '2026-06-03T10:00:00.000Z' };
    await runProbe({ ...base, adapter: fakeAdapter(['1', '2']) });
    notifier.notified = [];
    const res = await runProbe({ ...base, adapter: fakeAdapter(['1', '2', '3']) });
    expect(res).toEqual({ fetched: 3, fresh: 1 });
    expect(notifier.notified).toEqual(['3']);
  });

  it('无新岗时不调用通知', async () => {
    const repo = new InMemoryJobsRepo();
    const notifier = new CapturingNotifier();
    const base = { repo, notifier, company: '字节跳动', now: () => '2026-06-03T10:00:00.000Z' };
    await runProbe({ ...base, adapter: fakeAdapter(['1']) });
    notifier.notified = [];
    const res = await runProbe({ ...base, adapter: fakeAdapter(['1']) });
    expect(res).toEqual({ fetched: 1, fresh: 0 });
    expect(notifier.notified).toEqual([]);
  });
});
