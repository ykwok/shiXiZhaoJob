import { z } from 'zod';
import type { ReconcileSource, OpenSnapshot, DetailExistence } from '../../core/ports.js';
import { searchPosts, getPostDetail } from './client.js';
import { parseBytedanceResponse } from './parse.js';

const CountSchema = z.object({ data: z.object({ count: z.number() }).nullable() });
const DetailSchema = z.object({ code: z.number(), data: z.unknown().nullable() });

/** 详情里"岗位对象是否存在"——已删岗返回 code:0 但 data 无岗位对象（Spike 观测，字段名以联网校准为准） */
function detailHasJob(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  return 'job_post_info' in obj || 'id' in obj || 'title' in obj;
}

export const bytedanceReconcileSource: ReconcileSource = {
  sourceId: 'bytedance',

  async fetchAllOpenIds(): Promise<OpenSnapshot> {
    const first = await searchPosts({ limit: 10, offset: 0 });
    const reportedCount = CountSchema.parse(first).data?.count ?? 0;
    const ids = new Set<string>();
    for (const j of parseBytedanceResponse(first)) ids.add(j.externalId);

    let offset = 10;
    const HARD_CAP = 3000; // 安全上限，防分页失控
    while (ids.size < reportedCount && offset < HARD_CAP) {
      const page = await searchPosts({ limit: 10, offset });
      const jobs = parseBytedanceResponse(page);
      if (jobs.length === 0) break;
      for (const j of jobs) ids.add(j.externalId);
      offset += 10;
    }
    return { openExternalIds: ids, reportedCount, fetchedCount: ids.size };
  },

  async fetchDetailExists(externalId: string): Promise<DetailExistence> {
    try {
      const parsed = DetailSchema.safeParse(await getPostDetail(externalId));
      if (!parsed.success || parsed.data.code !== 0) return 'unknown';
      return detailHasJob(parsed.data.data) ? 'exists' : 'gone';
    } catch {
      return 'unknown'; // 探空失败 → 交给状态机判 待核验，绝不错杀
    }
  },
};
