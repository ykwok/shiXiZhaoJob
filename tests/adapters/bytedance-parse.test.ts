import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseBytedanceResponse } from '../../src/adapters/bytedance/parse.js';

const fixture = JSON.parse(
  readFileSync(fileURLToPath(new URL('../fixtures/bytedance-campus-sample.json', import.meta.url)), 'utf8'),
);

describe('parseBytedanceResponse', () => {
  it('把响应解析为 RawJob[]', () => {
    const jobs = parseBytedanceResponse(fixture);
    expect(jobs).toHaveLength(2);
    const j = jobs[0]!;
    expect(j.sourceId).toBe('bytedance');
    expect(j.externalId).toBe('7300000000000000001');
    expect(j.title).toBe('抖音电商-用户运营实习生（抖音）');
    expect(j.rawJd).toContain('岗位职责');
    expect(j.rawJd).toContain('任职要求');
    expect(j.applyUrl).toBe('https://jobs.bytedance.com/campus/position/7300000000000000001/detail');
    expect(j.cities).toEqual(['上海市', '北京·海淀']);
    expect(j.internTypeRaw).toBe('日常实习');
    expect(j.category).toBe('运营');
    expect(j.postedAt).toBe(new Date(1748736000000).toISOString());
  });

  it('对非 code:0 响应抛错', () => {
    expect(() => parseBytedanceResponse({ code: 1, message: 'err', data: null })).toThrow();
  });
});
