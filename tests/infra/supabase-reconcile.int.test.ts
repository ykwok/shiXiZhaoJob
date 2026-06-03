import { describe, it, expect, beforeAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { SupabaseJobsRepo } from '../../src/infra/supabase-jobs-repo.js';
import type { Job, Verification } from '../../src/core/types.js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasDb = !!url && !!key;

const mk = (externalId: string): Job => ({
  sourceId: 'bytedance', externalId, company: '字节跳动', title: 't', base: ['北京'],
  internType: '日常', applyUrl: `https://x/${externalId}`, rawJd: 'jd', rawJdHash: 'h',
  status: '开放', postedAt: null, firstSeenAt: '2026-06-03T10:00:00.000Z',
  lastCrawledAt: '2026-06-03T10:00:00.000Z', dedupKey: 'd',
});

describe.skipIf(!hasDb)('SupabaseJobsRepo ReconcileRepo（集成）', () => {
  let repo: SupabaseJobsRepo;
  const now = '2026-06-03T12:00:00.000Z';
  beforeAll(async () => {
    const client = createClient(url!, key!);
    repo = new SupabaseJobsRepo(client);
    await client.from('verification_log').delete().eq('source_id', 'bytedance');
    await client.from('jobs').delete().eq('source_id', 'bytedance');
    await repo.upsertJobs([mk('1'), mk('2')]);
  });

  it('getReconcileJobs 返回 {externalId,status}', async () => {
    const jobs = await repo.getReconcileJobs('bytedance');
    expect(jobs.map((j) => j.externalId).sort()).toEqual(['1', '2']);
    expect(jobs.every((j) => j.status === '开放')).toBe(true);
  });

  it('applyStatusTransitions 改状态并写 verification_log', async () => {
    const change: Verification = {
      sourceId: 'bytedance', externalId: '1', from: '开放', to: '已下架',
      confidence: 'high', reopened: false, signal: 'disappeared+detail-gone',
    };
    await repo.applyStatusTransitions([change], now);
    const jobs = await repo.getReconcileJobs('bytedance');
    expect(jobs.find((j) => j.externalId === '1')?.status).toBe('已下架');
  });

  it('markVerifiedOpen 不报错', async () => {
    await expect(repo.markVerifiedOpen('bytedance', ['2'], now)).resolves.toBeUndefined();
  });
});
