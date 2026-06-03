import { createClient } from '@supabase/supabase-js';
import type { BoardJob, BoardStatus } from './types';
import { sampleJobs } from './sample-jobs';

const ORDER: Record<BoardStatus, number> = { '开放': 0, '待核验': 1, '已招满': 2, '已下架': 3 };

export function sortBoardJobs(jobs: BoardJob[]): BoardJob[] {
  return [...jobs].sort((a, b) => {
    if (ORDER[a.status] !== ORDER[b.status]) return ORDER[a.status] - ORDER[b.status];
    const ta = a.postedAt ? Date.parse(a.postedAt) : 0;
    const tb = b.postedAt ? Date.parse(b.postedAt) : 0;
    return tb - ta;
  });
}

/** "X 分钟/小时/天前核验" — 客户端按真实 Date.now() 计算 */
export function verifiedText(iso: string | null): string {
  if (!iso) return '';
  const diffMin = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (diffMin < 60) return `${diffMin} 分钟前核验`;
  const h = Math.round(diffMin / 60);
  if (h < 24) return `${h} 小时前核验`;
  return `${Math.round(h / 24)} 天前核验`;
}

/** 有 SUPABASE 凭证则读真实 jobs，否则用内置 sample（让 pnpm dev 直接有内容） */
export async function loadBoardJobs(): Promise<{ jobs: BoardJob[]; source: 'supabase' | 'sample' }> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { jobs: sortBoardJobs(sampleJobs), source: 'sample' };

  const client = createClient(url, key);
  const { data, error } = await client
    .from('jobs')
    .select('id, company, title, base, intern_type, status, apply_url, last_verified_at, posted_at, raw_jd')
    .neq('status', '已下架')
    .limit(200);
  if (error || !data || data.length === 0) return { jobs: sortBoardJobs(sampleJobs), source: 'sample' };

  const jobs: BoardJob[] = data.map((r) => ({
    id: String(r.id),
    company: r.company as string,
    title: r.title as string,
    base: (r.base as string[]) ?? [],
    internType: (r.intern_type as string) ?? '未知',
    status: r.status as BoardStatus,
    applyUrl: r.apply_url as string,
    lastVerifiedAt: (r.last_verified_at as string) ?? null,
    postedAt: (r.posted_at as string) ?? null,
    jd: (r.raw_jd as string) ?? undefined,
    // days/duration 真实数据暂无 → undefined
  }));
  return { jobs: sortBoardJobs(jobs), source: 'supabase' };
}
