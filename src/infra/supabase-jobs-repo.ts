import type { SupabaseClient } from '@supabase/supabase-js';
import type { JobsRepo } from '../core/ports.js';
import type { Job } from '../core/types.js';

export class SupabaseJobsRepo implements JobsRepo {
  constructor(private readonly client: SupabaseClient) {}

  async getKnownExternalIds(sourceId: string): Promise<Set<string>> {
    const { data, error } = await this.client
      .from('jobs').select('external_id').eq('source_id', sourceId);
    if (error) throw new Error(`getKnownExternalIds failed: ${error.message}`);
    return new Set((data ?? []).map((r) => r.external_id as string));
  }

  async upsertJobs(jobs: Job[]): Promise<void> {
    if (jobs.length === 0) return;
    const rows = jobs.map((j) => ({
      source_id: j.sourceId,
      external_id: j.externalId,
      company: j.company,
      title: j.title,
      base: j.base,
      intern_type: j.internType,
      apply_url: j.applyUrl,
      status: j.status,
      raw_jd: j.rawJd,
      raw_jd_hash: j.rawJdHash,
      dedup_key: j.dedupKey,
      posted_at: j.postedAt,
      last_crawled_at: j.lastCrawledAt,
    }));
    const { error } = await this.client
      .from('jobs').upsert(rows, { onConflict: 'source_id,external_id' });
    if (error) throw new Error(`upsertJobs failed: ${error.message}`);
  }
}
