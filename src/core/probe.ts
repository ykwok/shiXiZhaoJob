import type { Job } from './types.js';

/** 即时性核心：从抓取结果里挑出 externalId 未见过的新岗 */
export function selectNewJobs(fetched: Job[], knownExternalIds: Set<string>): Job[] {
  return fetched.filter((j) => !knownExternalIds.has(j.externalId));
}
