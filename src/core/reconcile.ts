import type { JobStatus } from './types.js';
import type { DetailExistence } from './ports.js';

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
