import type { SupabaseClient } from '@supabase/supabase-js';
import type { JobsRepo, ReconcileRepo } from '../core/ports.js';
import type { Job, ReconcileJob, Verification } from '../core/types.js';

export class SupabaseJobsRepo implements JobsRepo, ReconcileRepo {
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

  async getReconcileJobs(sourceId: string): Promise<ReconcileJob[]> {
    const { data, error } = await this.client
      .from('jobs').select('external_id, status').eq('source_id', sourceId);
    if (error) throw new Error(`getReconcileJobs failed: ${error.message}`);
    return (data ?? []).map((r) => ({ externalId: r.external_id as string, status: r.status as ReconcileJob['status'] }));
  }

  async applyStatusTransitions(changes: Verification[], now: string): Promise<void> {
    for (const c of changes) {
      const patch: Record<string, unknown> = {
        status: c.to, status_confidence: c.confidence, last_verified_at: now,
      };
      if (c.reopened) patch.reopened_at = now;
      const { error } = await this.client
        .from('jobs').update(patch).eq('source_id', c.sourceId).eq('external_id', c.externalId);
      if (error) throw new Error(`applyStatusTransitions update failed: ${error.message}`);
    }
    if (changes.length > 0) {
      const logs = changes.map((c) => ({
        source_id: c.sourceId, external_id: c.externalId, checked_at: now,
        from_status: c.from, to_status: c.to, confidence: c.confidence, signal: c.signal,
      }));
      const { error } = await this.client.from('verification_log').insert(logs);
      if (error) throw new Error(`verification_log insert failed: ${error.message}`);
    }
  }

  async markVerifiedOpen(sourceId: string, externalIds: string[], now: string): Promise<void> {
    if (externalIds.length === 0) return;
    const { error } = await this.client
      .from('jobs').update({ last_verified_at: now })
      .eq('source_id', sourceId).in('external_id', externalIds);
    if (error) throw new Error(`markVerifiedOpen failed: ${error.message}`);
  }
}
