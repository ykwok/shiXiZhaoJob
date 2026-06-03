import { describe, it, expect, beforeAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { SupabaseJobsRepo } from '../../src/infra/supabase-jobs-repo.js';
import type { Job } from '../../src/core/types.js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasDb = !!url && !!key;

const mk = (externalId: string, title = '运营实习生'): Job => ({
  sourceId: 'bytedance', externalId, company: '字节跳动', title, base: ['北京'],
  internType: '日常', applyUrl: `https://x/${externalId}`, rawJd: 'jd',
  rawJdHash: 'h', status: '开放', postedAt: null,
  firstSeenAt: '2026-06-03T10:00:00.000Z', lastCrawledAt: '2026-06-03T10:00:00.000Z',
  dedupKey: 'd',
});

describe.skipIf(!hasDb)('SupabaseJobsRepo（集成）', () => {
  let repo: SupabaseJobsRepo;
  beforeAll(async () => {
    const client = createClient(url!, key!);
    repo = new SupabaseJobsRepo(client);
    await client.from('jobs').delete().eq('source_id', 'bytedance'); // 清理
  });

  it('upsert 后能读回 externalId 集合', async () => {
    await repo.upsertJobs([mk('1'), mk('2')]);
    const ids = await repo.getKnownExternalIds('bytedance');
    expect([...ids].sort()).toEqual(['1', '2']);
  });

  it('对同 (source,external) 重复 upsert 不报错、不重复', async () => {
    await repo.upsertJobs([mk('1', '改了标题')]);
    const ids = await repo.getKnownExternalIds('bytedance');
    expect([...ids].sort()).toEqual(['1', '2']);
  });
});
