import type { SourceAdapter } from '../../core/ports.js';
import type { RawJob } from '../../core/types.js';
import { parseBytedanceResponse } from './parse.js';

const ENDPOINT = 'https://jobs.bytedance.com/api/v1/search/job/posts';

export const bytedanceAdapter: SourceAdapter = {
  sourceId: 'bytedance',
  async fetchNewest(): Promise<RawJob[]> {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'website-path': 'campus',          // 校招/实习库（Spike 验证）
        'referer': 'https://jobs.bytedance.com/campus/position',
        'user-agent': 'Mozilla/5.0',       // 缺 UA 偶发空响应（Spike 观测）
      },
      body: JSON.stringify({
        keyword: '', limit: 10, offset: 0,  // 小 limit：新岗探测足够且防封
        job_category_id_list: [], location_code_list: [],
        subject_id_list: [], recruitment_id_list: [],
        portal_type: 2, portal_entrance: 1,
      }),
    });
    if (!res.ok) throw new Error(`bytedance http ${res.status}`);
    return parseBytedanceResponse(await res.json());
  },
};
