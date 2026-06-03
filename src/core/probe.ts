import type { Job } from './types.js';
import type { JobsRepo, Notifier, SourceAdapter } from './ports.js';
import { toJob } from './normalize.js';

/** 即时性核心：从抓取结果里挑出 externalId 未见过的新岗 */
export function selectNewJobs(fetched: Job[], knownExternalIds: Set<string>): Job[] {
  return fetched.filter((j) => !knownExternalIds.has(j.externalId));
}

export interface RunProbeDeps {
  adapter: SourceAdapter;
  repo: JobsRepo;
  notifier: Notifier;
  company: string;
  now: () => string;
}

export interface RunProbeResult {
  fetched: number;
  fresh: number;
}

/** 一次新岗探测周期：拉最新 → 规范化 → 检测新岗 → 入库 → 通知新岗 */
export async function runProbe(deps: RunProbeDeps): Promise<RunProbeResult> {
  const raws = await deps.adapter.fetchNewest();
  const now = deps.now();
  const jobs = raws.map((r) => toJob(r, { company: deps.company, now }));

  const known = await deps.repo.getKnownExternalIds(deps.adapter.sourceId);
  const fresh = selectNewJobs(jobs, known);

  await deps.repo.upsertJobs(jobs);          // 全量 upsert，刷新 last_crawled_at
  if (fresh.length > 0) await deps.notifier.notifyNewJobs(fresh);

  return { fetched: jobs.length, fresh: fresh.length };
}
