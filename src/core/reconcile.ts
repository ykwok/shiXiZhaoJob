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
