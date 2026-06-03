import type { JobsRepo, ReconcileRepo } from '../core/ports.js';
import type { Job, ReconcileJob, Verification } from '../core/types.js';

export class InMemoryJobsRepo implements JobsRepo, ReconcileRepo {
  private store = new Map<string, Job>(); // key = `${sourceId}:${externalId}`

  async getKnownExternalIds(sourceId: string): Promise<Set<string>> {
    const ids = new Set<string>();
    for (const job of this.store.values()) {
      if (job.sourceId === sourceId) ids.add(job.externalId);
    }
    return ids;
  }

  async upsertJobs(jobs: Job[]): Promise<void> {
    for (const job of jobs) this.store.set(`${job.sourceId}:${job.externalId}`, job);
  }

  applied: Verification[] = [];
  verifiedOpen: string[] = [];

  async getReconcileJobs(sourceId: string): Promise<ReconcileJob[]> {
    const out: ReconcileJob[] = [];
    for (const job of this.store.values()) {
      if (job.sourceId === sourceId) out.push({ externalId: job.externalId, status: job.status });
    }
    return out;
  }

  async applyStatusTransitions(changes: Verification[], _now: string): Promise<void> {
    for (const c of changes) {
      const job = this.store.get(`${c.sourceId}:${c.externalId}`);
      if (job) job.status = c.to;            // 仅更新状态（内存版无 last_verified_at 字段）
      this.applied.push(c);
    }
  }

  async markVerifiedOpen(_sourceId: string, externalIds: string[], _now: string): Promise<void> {
    this.verifiedOpen.push(...externalIds);
  }
}
