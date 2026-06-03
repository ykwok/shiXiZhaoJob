import type { JobsRepo } from '../core/ports.js';
import type { Job } from '../core/types.js';

export class InMemoryJobsRepo implements JobsRepo {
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
}
