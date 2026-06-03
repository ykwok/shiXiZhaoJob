import type { JobStatus, Verification } from './types.js';
import type { DetailExistence, ReconcileRepo, ReconcileSource } from './ports.js';

export interface SweepGuard {
  ok: boolean;
  reason: string;
}

/** 防静默截断：抓取明显不全则本轮不可信、不得做任何降级 */
export function checkSweepComplete(reportedCount: number, fetchedCount: number): SweepGuard {
  if (reportedCount > 0 && fetchedCount === 0) return { ok: false, reason: 'empty-sweep' };
  if (fetchedCount < Math.floor(reportedCount * 0.9)) {
    return { ok: false, reason: `incomplete-sweep:${fetchedCount}/${reportedCount}` };
  }
  return { ok: true, reason: 'ok' };
}

export interface StatusDecision {
  to: JobStatus;
  confidence: 'high' | 'low';
  reopened: boolean;
  signal: string;
}

/** 不对称状态机：降级到"已下架"必须强信号（消失+探空 gone）；否则一律待核验 */
export function decideStatus(from: JobStatus, inOpenList: boolean, detail: DetailExistence): StatusDecision {
  if (inOpenList) {
    return { to: '开放', confidence: 'high', reopened: from !== '开放', signal: 'in-open-list' };
  }
  if (detail === 'gone') {
    return { to: '已下架', confidence: 'high', reopened: false, signal: 'disappeared+detail-gone' };
  }
  return { to: '待核验', confidence: 'low', reopened: false, signal: `disappeared+detail-${detail}` };
}

export interface RunReconcileDeps {
  source: ReconcileSource;
  repo: ReconcileRepo;
  now: () => string;
}

export interface RunReconcileResult {
  aborted: boolean;
  reason: string;
  checked: number;
  reopened: number;
  downgraded: number;   // → 已下架
  toReview: number;     // → 待核验
}

/** 一次查死周期：全量 diff → 对消失岗探空 → 不对称降级/复活 → 落库 + 记日志 */
export async function runReconcile(deps: RunReconcileDeps): Promise<RunReconcileResult> {
  const snap = await deps.source.fetchAllOpenIds();
  const guard = checkSweepComplete(snap.reportedCount, snap.fetchedCount);
  if (!guard.ok) {
    return { aborted: true, reason: guard.reason, checked: 0, reopened: 0, downgraded: 0, toReview: 0 };
  }

  const jobs = await deps.repo.getReconcileJobs(deps.source.sourceId);
  const now = deps.now();
  const changes: Verification[] = [];
  const stillOpen: string[] = [];

  for (const job of jobs) {
    const inOpen = snap.openExternalIds.has(job.externalId);
    if (inOpen) {
      if (job.status === '开放') { stillOpen.push(job.externalId); continue; }
      const d = decideStatus(job.status, true, 'unknown');   // 复活
      changes.push({ sourceId: deps.source.sourceId, externalId: job.externalId, from: job.status, to: d.to, confidence: d.confidence, reopened: d.reopened, signal: d.signal });
      continue;
    }
    // 不在开放列表：只对"可能还开着"的（开放/待核验）探空，已下架/已招满跳过
    if (job.status !== '开放' && job.status !== '待核验') continue;
    const detail = await deps.source.fetchDetailExists(job.externalId);
    const d = decideStatus(job.status, false, detail);
    if (d.to !== job.status) {
      changes.push({ sourceId: deps.source.sourceId, externalId: job.externalId, from: job.status, to: d.to, confidence: d.confidence, reopened: d.reopened, signal: d.signal });
    }
  }

  if (changes.length > 0) await deps.repo.applyStatusTransitions(changes, now);
  if (stillOpen.length > 0) await deps.repo.markVerifiedOpen(deps.source.sourceId, stillOpen, now);

  return {
    aborted: false, reason: 'ok', checked: jobs.length,
    reopened: changes.filter((c) => c.reopened).length,
    downgraded: changes.filter((c) => c.to === '已下架').length,
    toReview: changes.filter((c) => c.to === '待核验').length,
  };
}
