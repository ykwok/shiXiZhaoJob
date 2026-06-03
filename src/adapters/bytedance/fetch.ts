import type { SourceAdapter } from '../../core/ports.js';
import type { RawJob } from '../../core/types.js';
import { parseBytedanceResponse } from './parse.js';
import { searchPosts } from './client.js';

export const bytedanceAdapter: SourceAdapter = {
  sourceId: 'bytedance',
  async fetchNewest(): Promise<RawJob[]> {
    return parseBytedanceResponse(await searchPosts({ limit: 10, offset: 0 }));
  },
};
