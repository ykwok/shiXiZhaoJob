# 计划 1：即时性闭环 Walking Skeleton（字节） Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 跑通"高频探测字节新实习岗 → 检测出没见过的岗 → 入库（状态=开放）→ 把新岗交给通知器"的最小端到端闭环，验证产品核心竞争力（楔子 T·即时性）在工程上成立。

**Architecture:** 六边形/端口-适配器风格。纯函数（parse / normalize / selectNewJobs）承载全部业务逻辑、可离线单测；外部依赖（字节 HTTP、Postgres、推送）抽象成端口接口，编排器 `runProbe` 只依赖端口、用假实现单测。DB 与真实 HTTP 走薄适配器 + 受控集成测试。本计划**不引入 Next.js**（前端/Cron 路由是计划 5），只产出可被 cron 调度的一次探测周期 CLI。

**Tech Stack:** TypeScript + pnpm + Vitest（单测）+ zod（校验字节响应）+ @supabase/supabase-js（Postgres）+ tsx（跑脚本）。

**对应 spec：** `docs/superpowers/specs/2026-06-03-internzhaojob-design.md` §3（楔子 T）/§5（双节奏·新岗探测快速通道）/§6（数据模型）/§7（开放检测·status=开放）/§16（fixture 离线测归一化）。

---

> **执行修正记录（实现期发现，已并入代码）：**
> 1. `dedupKey` 城市排序改用**确定性 UTF-16 默认序**（去 ICU 依赖）——故 Task 4 示例值应为 `字节跳动|产品运营实习生|上海,北京|日常`（原文里的 `北京,上海` 是修复前旧值）。
> 2. 字节真实响应 `job_subject` 结构为 `{ name: { zh_cn } }`——Task 5 的 fixture/parse 已对齐为 `job_subject.name.zh_cn`（联网 curl 实测；否则 `internType` 恒为"未知"）。
> 3. 已知后续项（非本计划）：`RawJob.category` 已解析但暂未写入 `Job`/DB（`jobs.category` 列暂为 null），留待 Plan 4（JD 抽取/方向）补齐。

## 文件结构

| 文件 | 职责 |
|---|---|
| `package.json` / `tsconfig.json` / `vitest.config.ts` | 工程脚手架 |
| `src/core/types.ts` | 领域类型：`RawJob` / `Job` / `InternType` / `JobStatus` |
| `src/core/ports.ts` | 端口接口：`SourceAdapter` / `JobsRepo` / `Notifier` |
| `src/core/hash.ts` | `sha256` |
| `src/core/text.ts` | `normalizeCity` / `normalizeTitle` |
| `src/core/intern-type.ts` | `mapInternType` |
| `src/core/normalize.ts` | `toJob`（`RawJob`→`Job`，纯）|
| `src/core/probe.ts` | `selectNewJobs`（纯，即时性核心）+ `runProbe`（编排器）|
| `src/adapters/bytedance/parse.ts` | `parseBytedancePost`（字节 post → `RawJob`，纯）|
| `src/adapters/bytedance/fetch.ts` | `bytedanceAdapter`（真实 HTTP，薄）|
| `src/infra/supabase-jobs-repo.ts` | `SupabaseJobsRepo`（`JobsRepo` 实现）|
| `src/infra/in-memory-jobs-repo.ts` | `InMemoryJobsRepo`（测试用）|
| `src/infra/console-notifier.ts` | `ConsoleNotifier`（`Notifier` 骨架实现，计划 6 换真实推送）|
| `supabase/migrations/0001_init.sql` | `companies` / `sources` / `jobs` / `ingestion_tasks` 建表 |
| `scripts/probe-bytedance.ts` | 可运行的一次探测周期（cron 将调度它，计划 5 接 Vercel）|
| `tests/**` | 对应单测 + 受控集成测试 |

---

## Task 1：工程脚手架

**Files:**
- Create: `package.json`、`tsconfig.json`、`vitest.config.ts`、`.nvmrc`

- [ ] **Step 1: 创建 `package.json`**

```json
{
  "name": "internzhaojob",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit",
    "probe:bytedance": "tsx scripts/probe-bytedance.ts"
  },
  "dependencies": {
    "@supabase/supabase-js": "^2.45.0",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "@types/node": "^20.14.0",
    "tsx": "^4.16.0",
    "typescript": "^5.5.0",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 2: 创建 `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "types": ["node"],
    "outDir": "dist"
  },
  "include": ["src", "scripts", "tests"]
}
```

- [ ] **Step 3: 创建 `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
```

- [ ] **Step 4: 创建 `.nvmrc`**

```
24
```

- [ ] **Step 5: 安装依赖并校验**

Run: `pnpm install && pnpm typecheck`
Expected: 安装成功；`tsc --noEmit` 无文件可编译也应零报错（`include` 目录暂为空，tsc 退出码 0）。

- [ ] **Step 6: Commit**

```bash
git add package.json tsconfig.json vitest.config.ts .nvmrc pnpm-lock.yaml
git commit -m "chore: 初始化 TypeScript + Vitest 工程脚手架"
```

---

## Task 2：领域类型与端口

**Files:**
- Create: `src/core/types.ts`、`src/core/ports.ts`

- [ ] **Step 1: 创建 `src/core/types.ts`**

```ts
export type InternType = '日常' | '暑期' | '转正' | '未知';
export type JobStatus = '开放' | '待核验' | '已招满' | '已下架';

/** 适配器产出的源中立原始岗位（尚未规范化） */
export interface RawJob {
  sourceId: string;       // 'bytedance'
  externalId: string;     // 源内岗位 id
  title: string;
  rawJd: string;          // JD 原文（description + requirement 拼接）
  applyUrl: string;       // 官方投递深链
  cities: string[];       // 原始城市名
  internTypeRaw?: string; // 如 job_subject.zh_cn = '日常实习'
  category?: string;      // 职类名
  postedAt?: string;      // ISO 时间；拿不到则 undefined
}

/** 规范化后的统一岗位实体 */
export interface Job {
  sourceId: string;
  externalId: string;
  company: string;
  title: string;
  base: string[];
  internType: InternType;
  applyUrl: string;
  rawJd: string;
  rawJdHash: string;
  status: JobStatus;
  postedAt: string | null;
  firstSeenAt: string;
  lastCrawledAt: string;
  dedupKey: string;
}
```

- [ ] **Step 2: 创建 `src/core/ports.ts`**

```ts
import type { Job, RawJob } from './types.js';

/** 数据源适配器：只暴露"拉最新一页"的能力（新岗探测） */
export interface SourceAdapter {
  readonly sourceId: string;
  /** 按发布时间倒序拉取最新的少量岗位（新岗探测用） */
  fetchNewest(): Promise<RawJob[]>;
}

/** 岗位存储端口 */
export interface JobsRepo {
  /** 返回某源已入库的所有 externalId（用于检测新岗） */
  getKnownExternalIds(sourceId: string): Promise<Set<string>>;
  /** upsert：按 (source_id, external_id) 冲突时更新 last_crawled_at 等 */
  upsertJobs(jobs: Job[]): Promise<void>;
}

/** 通知端口（计划 6 接真实推送通道；本计划用 Console 骨架实现） */
export interface Notifier {
  notifyNewJobs(jobs: Job[]): Promise<void>;
}
```

- [ ] **Step 3: 校验类型可编译**

Run: `pnpm typecheck`
Expected: PASS（零报错）。类型文件无运行时行为，由后续任务的类型检查覆盖。

- [ ] **Step 4: Commit**

```bash
git add src/core/types.ts src/core/ports.ts
git commit -m "feat: 定义领域类型与端口接口"
```

---

## Task 3：纯工具函数（hash / 城市归一 / 标题归一 / 实习类型映射）

**Files:**
- Create: `src/core/hash.ts`、`src/core/text.ts`、`src/core/intern-type.ts`
- Test: `tests/core/text.test.ts`、`tests/core/intern-type.test.ts`、`tests/core/hash.test.ts`

- [ ] **Step 1: 写失败测试 `tests/core/hash.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { sha256 } from '../../src/core/hash.js';

describe('sha256', () => {
  it('对相同输入产出相同 64 位十六进制', () => {
    const a = sha256('hello');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(sha256('hello')).toBe(a);
  });
  it('对不同输入产出不同值', () => {
    expect(sha256('a')).not.toBe(sha256('b'));
  });
});
```

- [ ] **Step 2: 写失败测试 `tests/core/text.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { normalizeCity, normalizeTitle } from '../../src/core/text.js';

describe('normalizeCity', () => {
  it('去掉「市」后缀、trim', () => {
    expect(normalizeCity('北京市')).toBe('北京');
    expect(normalizeCity(' 上海 ')).toBe('上海');
  });
  it('把区/园区级归并到城市级（取「·」「-」前段）', () => {
    expect(normalizeCity('北京·海淀')).toBe('北京');
    expect(normalizeCity('上海-浦东')).toBe('上海');
  });
});

describe('normalizeTitle', () => {
  it('去括号内容、全半角统一、压缩空白', () => {
    expect(normalizeTitle('产品运营实习生（抖音）')).toBe('产品运营实习生');
    expect(normalizeTitle('PM  实习')).toBe('pm 实习');
  });
});
```

- [ ] **Step 3: 写失败测试 `tests/core/intern-type.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { mapInternType } from '../../src/core/intern-type.js';

describe('mapInternType', () => {
  it('按关键字映射', () => {
    expect(mapInternType('暑期实习')).toBe('暑期');
    expect(mapInternType('日常实习')).toBe('日常');
    expect(mapInternType('校招正式')).toBe('转正');
    expect(mapInternType('转正实习')).toBe('转正');
  });
  it('缺失或无法识别 → 未知', () => {
    expect(mapInternType(undefined)).toBe('未知');
    expect(mapInternType('其它')).toBe('未知');
  });
});
```

- [ ] **Step 4: 运行测试确认失败**

Run: `pnpm vitest run tests/core/`
Expected: FAIL，报 `Cannot find module '../../src/core/hash.js'` 等（实现未创建）。

- [ ] **Step 5: 实现 `src/core/hash.ts`**

```ts
import { createHash } from 'node:crypto';

export function sha256(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}
```

- [ ] **Step 6: 实现 `src/core/text.ts`**

```ts
export function normalizeCity(raw: string): string {
  const head = raw.trim().split(/[·\-—／/]/)[0] ?? '';
  return head.trim().replace(/市$/, '');
}

export function normalizeTitle(raw: string): string {
  return raw
    .replace(/[（(].*?[)）]/g, '')      // 去括号内容
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => // 全角转半角
      String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
```

- [ ] **Step 7: 实现 `src/core/intern-type.ts`**

```ts
import type { InternType } from './types.js';

export function mapInternType(raw?: string): InternType {
  if (!raw) return '未知';
  if (raw.includes('暑期')) return '暑期';
  if (raw.includes('日常')) return '日常';
  if (raw.includes('转正') || raw.includes('正式')) return '转正';
  return '未知';
}
```

- [ ] **Step 8: 运行测试确认通过**

Run: `pnpm vitest run tests/core/`
Expected: PASS（三个文件全绿）。

- [ ] **Step 9: Commit**

```bash
git add src/core/hash.ts src/core/text.ts src/core/intern-type.ts tests/core/
git commit -m "feat: 添加 hash/城市归一/标题归一/实习类型映射纯函数"
```

---

## Task 4：规范化 `toJob`

**Files:**
- Create: `src/core/normalize.ts`
- Test: `tests/core/normalize.test.ts`

- [ ] **Step 1: 写失败测试 `tests/core/normalize.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { toJob } from '../../src/core/normalize.js';
import type { RawJob } from '../../src/core/types.js';

const raw: RawJob = {
  sourceId: 'bytedance',
  externalId: '7300000000000000001',
  title: '产品运营实习生（抖音）',
  rawJd: '岗位职责：...\n\n任职要求：...',
  applyUrl: 'https://jobs.bytedance.com/campus/position/7300000000000000001/detail',
  cities: ['上海市', '北京·海淀'],
  internTypeRaw: '日常实习',
  category: '运营',
  postedAt: '2026-06-01T00:00:00.000Z',
};

describe('toJob', () => {
  it('映射并规范化全部字段', () => {
    const job = toJob(raw, { company: '字节跳动', now: '2026-06-03T10:00:00.000Z' });
    expect(job.company).toBe('字节跳动');
    expect(job.base).toEqual(['上海', '北京']);
    expect(job.internType).toBe('日常');
    expect(job.status).toBe('开放');           // 新岗来自开放列表
    expect(job.firstSeenAt).toBe('2026-06-03T10:00:00.000Z');
    expect(job.lastCrawledAt).toBe('2026-06-03T10:00:00.000Z');
    expect(job.rawJdHash).toMatch(/^[0-9a-f]{64}$/);
    expect(job.postedAt).toBe('2026-06-01T00:00:00.000Z');
  });

  it('dedupKey 由 公司|归一标题|排序城市|类型 组成且稳定', () => {
    const job = toJob(raw, { company: '字节跳动', now: '2026-06-03T10:00:00.000Z' });
    expect(job.dedupKey).toBe('字节跳动|产品运营实习生|北京,上海|日常');
  });

  it('postedAt 缺失时为 null', () => {
    const job = toJob({ ...raw, postedAt: undefined }, { company: '字节跳动', now: '2026-06-03T10:00:00.000Z' });
    expect(job.postedAt).toBeNull();
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm vitest run tests/core/normalize.test.ts`
Expected: FAIL，报找不到 `../../src/core/normalize.js`。

- [ ] **Step 3: 实现 `src/core/normalize.ts`**

```ts
import type { Job, RawJob } from './types.js';
import { sha256 } from './hash.js';
import { normalizeCity, normalizeTitle } from './text.js';
import { mapInternType } from './intern-type.js';

export interface NormalizeOpts {
  company: string;
  now: string; // ISO
}

export function toJob(raw: RawJob, opts: NormalizeOpts): Job {
  const base = raw.cities.map(normalizeCity).filter(Boolean);
  const internType = mapInternType(raw.internTypeRaw);
  const dedupKey = [
    opts.company,
    normalizeTitle(raw.title),
    [...base].sort().join(','),
    internType,
  ].join('|');

  return {
    sourceId: raw.sourceId,
    externalId: raw.externalId,
    company: opts.company,
    title: raw.title,
    base,
    internType,
    applyUrl: raw.applyUrl,
    rawJd: raw.rawJd,
    rawJdHash: sha256(raw.rawJd),
    status: '开放',
    postedAt: raw.postedAt ?? null,
    firstSeenAt: opts.now,
    lastCrawledAt: opts.now,
    dedupKey,
  };
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `pnpm vitest run tests/core/normalize.test.ts`
Expected: PASS（3 个用例）。

- [ ] **Step 5: Commit**

```bash
git add src/core/normalize.ts tests/core/normalize.test.ts
git commit -m "feat: 添加 toJob 规范化（含 dedupKey、status=开放）"
```

---

## Task 5：字节解析 `parseBytedancePost`（含录制 fixture）

**Files:**
- Create: `tests/fixtures/bytedance-campus-sample.json`、`src/adapters/bytedance/parse.ts`
- Test: `tests/adapters/bytedance-parse.test.ts`

> **录制说明**：下方 fixture 依据 Spike live 观测的字段（`id/title/description/requirement/job_category/city_list/recruit_type/publish_time/job_subject/code` + `data.count`）构造。实现时**先用真实请求录制一次**覆盖它（命令见 Task 9 Step 1 的 curl），若真实字段层级不同，则同步修正 `parse.ts` 与本 fixture——这是允许的，目标是让 parse 对齐真实响应。

- [ ] **Step 1: 创建 fixture `tests/fixtures/bytedance-campus-sample.json`**

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "count": 2096,
    "job_post_list": [
      {
        "id": "7300000000000000001",
        "title": "抖音电商-用户运营实习生（抖音）",
        "description": "岗位职责：1. 负责用户运营策略落地。",
        "requirement": "任职要求：1. 本科及以上，每周到岗不少于4天。",
        "job_category": { "name": "运营", "i18n_name": "Operations" },
        "city_list": [ { "name": "上海市" }, { "name": "北京·海淀" } ],
        "recruit_type": { "name": "校招", "children": { "name": "实习" } },
        "publish_time": 1748736000000,
        "job_subject": { "zh_cn": "日常实习", "en_us": "Daily Internship" },
        "code": "A160902A"
      },
      {
        "id": "7300000000000000002",
        "title": "抖音-产品运营实习生",
        "description": "岗位职责：2. ...",
        "requirement": "任职要求：2. ...",
        "job_category": { "name": "产品运营" },
        "city_list": [ { "name": "深圳市" } ],
        "recruit_type": { "name": "校招", "children": { "name": "实习" } },
        "publish_time": 1748649600000,
        "job_subject": { "zh_cn": "暑期实习" },
        "code": "A160902B"
      }
    ]
  }
}
```

- [ ] **Step 2: 写失败测试 `tests/adapters/bytedance-parse.test.ts`**

```ts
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
```

- [ ] **Step 3: 运行测试确认失败**

Run: `pnpm vitest run tests/adapters/bytedance-parse.test.ts`
Expected: FAIL，找不到 `parse.js`。

- [ ] **Step 4: 实现 `src/adapters/bytedance/parse.ts`**

```ts
import { z } from 'zod';
import type { RawJob } from '../../core/types.js';

const PostSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  title: z.string(),
  description: z.string().default(''),
  requirement: z.string().default(''),
  job_category: z.object({ name: z.string() }).partial().optional(),
  city_list: z.array(z.object({ name: z.string() })).default([]),
  job_subject: z.object({ zh_cn: z.string() }).partial().optional(),
  publish_time: z.number().optional(),
});

const ResponseSchema = z.object({
  code: z.number(),
  data: z.object({
    count: z.number().optional(),
    job_post_list: z.array(PostSchema).default([]),
  }).nullable(),
});

export function parseBytedanceResponse(input: unknown): RawJob[] {
  const res = ResponseSchema.parse(input);
  if (res.code !== 0 || !res.data) {
    throw new Error(`bytedance response not ok: code=${res.code}`);
  }
  return res.data.job_post_list.map((p) => ({
    sourceId: 'bytedance',
    externalId: p.id,
    title: p.title,
    rawJd: [p.description, p.requirement].filter(Boolean).join('\n\n'),
    applyUrl: `https://jobs.bytedance.com/campus/position/${p.id}/detail`,
    cities: p.city_list.map((c) => c.name),
    internTypeRaw: p.job_subject?.zh_cn,
    category: p.job_category?.name,
    postedAt: p.publish_time ? new Date(p.publish_time).toISOString() : undefined,
  }));
}
```

- [ ] **Step 5: 运行测试确认通过**

Run: `pnpm vitest run tests/adapters/bytedance-parse.test.ts`
Expected: PASS（2 个用例）。

- [ ] **Step 6: Commit**

```bash
git add src/adapters/bytedance/parse.ts tests/adapters/bytedance-parse.test.ts tests/fixtures/bytedance-campus-sample.json
git commit -m "feat: 字节响应解析 parseBytedanceResponse + 录制 fixture"
```

---

## Task 6：即时性核心 `selectNewJobs`

**Files:**
- Create: `src/core/probe.ts`（先只放 `selectNewJobs`）
- Test: `tests/core/select-new-jobs.test.ts`

- [ ] **Step 1: 写失败测试 `tests/core/select-new-jobs.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { selectNewJobs } from '../../src/core/probe.js';
import type { Job } from '../../src/core/types.js';

const mk = (externalId: string): Job => ({
  sourceId: 'bytedance', externalId, company: '字节跳动', title: 't', base: [],
  internType: '未知', applyUrl: 'u', rawJd: '', rawJdHash: 'h', status: '开放',
  postedAt: null, firstSeenAt: 'n', lastCrawledAt: 'n', dedupKey: 'd',
});

describe('selectNewJobs', () => {
  it('只返回 externalId 不在已知集合中的岗位', () => {
    const fetched = [mk('1'), mk('2'), mk('3')];
    const known = new Set(['2']);
    expect(selectNewJobs(fetched, known).map((j) => j.externalId)).toEqual(['1', '3']);
  });
  it('已知集合为空时全部为新', () => {
    expect(selectNewJobs([mk('1')], new Set()).map((j) => j.externalId)).toEqual(['1']);
  });
  it('全部已知时返回空', () => {
    expect(selectNewJobs([mk('1')], new Set(['1']))).toEqual([]);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm vitest run tests/core/select-new-jobs.test.ts`
Expected: FAIL，找不到 `probe.js`。

- [ ] **Step 3: 实现 `src/core/probe.ts`（暂只 `selectNewJobs`）**

```ts
import type { Job } from './types.js';

/** 即时性核心：从抓取结果里挑出 externalId 未见过的新岗 */
export function selectNewJobs(fetched: Job[], knownExternalIds: Set<string>): Job[] {
  return fetched.filter((j) => !knownExternalIds.has(j.externalId));
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `pnpm vitest run tests/core/select-new-jobs.test.ts`
Expected: PASS（3 个用例）。

- [ ] **Step 5: Commit**

```bash
git add src/core/probe.ts tests/core/select-new-jobs.test.ts
git commit -m "feat: selectNewJobs 新岗检测（即时性核心）"
```

---

## Task 7：编排器 `runProbe`

**Files:**
- Modify: `src/core/probe.ts`（追加 `runProbe`）
- Create: `src/infra/in-memory-jobs-repo.ts`
- Test: `tests/core/run-probe.test.ts`

- [ ] **Step 1: 写失败测试 `tests/core/run-probe.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { runProbe } from '../../src/core/probe.js';
import { InMemoryJobsRepo } from '../../src/infra/in-memory-jobs-repo.js';
import type { Notifier, SourceAdapter } from '../../src/core/ports.js';
import type { RawJob } from '../../src/core/types.js';

const raw = (externalId: string): RawJob => ({
  sourceId: 'bytedance', externalId, title: '运营实习生', rawJd: 'jd',
  applyUrl: `https://x/${externalId}`, cities: ['北京市'], internTypeRaw: '日常实习',
});

function fakeAdapter(ids: string[]): SourceAdapter {
  return { sourceId: 'bytedance', fetchNewest: async () => ids.map(raw) };
}

class CapturingNotifier implements Notifier {
  notified: string[] = [];
  async notifyNewJobs(jobs: { externalId: string }[]) {
    this.notified.push(...jobs.map((j) => j.externalId));
  }
}

describe('runProbe', () => {
  it('首次探测：全部为新岗，入库并通知', async () => {
    const repo = new InMemoryJobsRepo();
    const notifier = new CapturingNotifier();
    const res = await runProbe({
      adapter: fakeAdapter(['1', '2']), repo, notifier,
      company: '字节跳动', now: () => '2026-06-03T10:00:00.000Z',
    });
    expect(res).toEqual({ fetched: 2, fresh: 2 });
    expect(notifier.notified.sort()).toEqual(['1', '2']);
    expect([...(await repo.getKnownExternalIds('bytedance'))].sort()).toEqual(['1', '2']);
  });

  it('二次探测：只有新增的 3 被通知，1/2 不重复通知', async () => {
    const repo = new InMemoryJobsRepo();
    const notifier = new CapturingNotifier();
    const base = { repo, notifier, company: '字节跳动', now: () => '2026-06-03T10:00:00.000Z' };
    await runProbe({ ...base, adapter: fakeAdapter(['1', '2']) });
    notifier.notified = [];
    const res = await runProbe({ ...base, adapter: fakeAdapter(['1', '2', '3']) });
    expect(res).toEqual({ fetched: 3, fresh: 1 });
    expect(notifier.notified).toEqual(['3']);
  });

  it('无新岗时不调用通知', async () => {
    const repo = new InMemoryJobsRepo();
    const notifier = new CapturingNotifier();
    const base = { repo, notifier, company: '字节跳动', now: () => '2026-06-03T10:00:00.000Z' };
    await runProbe({ ...base, adapter: fakeAdapter(['1']) });
    notifier.notified = [];
    const res = await runProbe({ ...base, adapter: fakeAdapter(['1']) });
    expect(res).toEqual({ fetched: 1, fresh: 0 });
    expect(notifier.notified).toEqual([]);
  });
});
```

- [ ] **Step 2: 实现 `src/infra/in-memory-jobs-repo.ts`**

```ts
import type { JobsRepo } from '../core/ports.js';
import type { Job } from '../core/types.js';

export class InMemoryJobsRepo implements JobsRepo {
  private store = new Map<string, Job>(); // key = `${sourceId}:${externalId}`

  async getKnownExternalIds(sourceId: string): Promise<Set<string>> {
    const ids = new Set<string>();
    for (const job of this.store.values()) {
      if (job.sourceId === sourceId) ids.add(job.externalId);
    }
    return ids;
  }

  async upsertJobs(jobs: Job[]): Promise<void> {
    for (const job of jobs) this.store.set(`${job.sourceId}:${job.externalId}`, job);
  }
}
```

- [ ] **Step 3: 运行测试确认失败**

Run: `pnpm vitest run tests/core/run-probe.test.ts`
Expected: FAIL，`runProbe` 未导出。

- [ ] **Step 4: 在 `src/core/probe.ts` 追加 `runProbe`**

```ts
import type { JobsRepo, Notifier, SourceAdapter } from './ports.js';
import { toJob } from './normalize.js';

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
```

> 注：`selectNewJobs` 已在本文件（Task 6）定义，`runProbe` 直接调用同模块函数；保留 Task 6 的 import 行不变，仅追加上述 import 与函数。

- [ ] **Step 5: 运行测试确认通过**

Run: `pnpm vitest run tests/core/run-probe.test.ts`
Expected: PASS（3 个用例）。

- [ ] **Step 6: 跑全量测试确保无回归**

Run: `pnpm vitest run && pnpm typecheck`
Expected: 全绿。

- [ ] **Step 7: Commit**

```bash
git add src/core/probe.ts src/infra/in-memory-jobs-repo.ts tests/core/run-probe.test.ts
git commit -m "feat: runProbe 编排器（探测→规范化→检测→入库→通知）+ 内存 repo"
```

---

## Task 8：数据库迁移 + `SupabaseJobsRepo`

**Files:**
- Create: `supabase/migrations/0001_init.sql`、`src/infra/supabase-jobs-repo.ts`
- Test: `tests/infra/supabase-jobs-repo.int.test.ts`（受控集成测试，无 DB 时自动跳过）

- [ ] **Step 1: 创建迁移 `supabase/migrations/0001_init.sql`**

```sql
create extension if not exists "pgcrypto";

create table if not exists companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text not null unique,
  ats_type text,
  ats_tenant text,
  career_url text,
  created_at timestamptz not null default now()
);

create table if not exists sources (
  id text primary key,
  type text not null,                       -- 'api' | 'ssr' | 'manual'
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists jobs (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references sources(id),
  external_id text not null,
  company text not null,
  title text not null,
  category text,
  base text[] not null default '{}',
  intern_type text not null default '未知',
  apply_url text not null,
  status text not null default '开放',
  status_confidence text,
  raw_jd text,
  raw_jd_hash text,
  dedup_key text,
  posted_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_crawled_at timestamptz not null default now(),
  last_verified_at timestamptz,
  reopened_at timestamptz,
  unique (source_id, external_id)
);
create index if not exists jobs_status_idx on jobs (status);
create index if not exists jobs_base_idx on jobs using gin (base);

create table if not exists ingestion_tasks (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references sources(id),
  run_date date not null,
  cursor jsonb,
  status text not null default 'pending',   -- pending|running|done|failed
  attempts int not null default 0,
  updated_at timestamptz not null default now(),
  unique (source_id, run_date)
);

insert into sources (id, type) values ('bytedance', 'api')
  on conflict (id) do nothing;
```

- [ ] **Step 2: 应用迁移到本地/远端 Supabase**

Run（本地 Supabase CLI 任选其一）：
```bash
# 方式 A：本地开发栈
supabase start && supabase db reset
# 方式 B：直接对目标库执行
psql "$DATABASE_URL" -f supabase/migrations/0001_init.sql
```
Expected: 4 张表创建成功，`sources` 含 `bytedance` 行。

- [ ] **Step 3: 写集成测试 `tests/infra/supabase-jobs-repo.int.test.ts`**

```ts
import { describe, it, expect, beforeAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { SupabaseJobsRepo } from '../../src/infra/supabase-jobs-repo.js';
import type { Job } from '../../src/core/types.js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasDb = !!url && !!key;

const mk = (externalId: string, title = '运营实习生'): Job => ({
  sourceId: 'bytedance', externalId, company: '字节跳动', title, base: ['北京'],
  internType: '日常', applyUrl: `https://x/${externalId}`, rawJd: 'jd',
  rawJdHash: 'h', status: '开放', postedAt: null,
  firstSeenAt: '2026-06-03T10:00:00.000Z', lastCrawledAt: '2026-06-03T10:00:00.000Z',
  dedupKey: 'd',
});

describe.skipIf(!hasDb)('SupabaseJobsRepo（集成）', () => {
  let repo: SupabaseJobsRepo;
  beforeAll(async () => {
    const client = createClient(url!, key!);
    repo = new SupabaseJobsRepo(client);
    await client.from('jobs').delete().eq('source_id', 'bytedance'); // 清理
  });

  it('upsert 后能读回 externalId 集合', async () => {
    await repo.upsertJobs([mk('1'), mk('2')]);
    const ids = await repo.getKnownExternalIds('bytedance');
    expect([...ids].sort()).toEqual(['1', '2']);
  });

  it('对同 (source,external) 重复 upsert 不报错、不重复', async () => {
    await repo.upsertJobs([mk('1', '改了标题')]);
    const ids = await repo.getKnownExternalIds('bytedance');
    expect([...ids].sort()).toEqual(['1', '2']);
  });
});
```

- [ ] **Step 4: 运行集成测试（无 DB 时应跳过、不失败）**

Run: `pnpm vitest run tests/infra/supabase-jobs-repo.int.test.ts`
Expected：未设 `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` 时显示 skipped；实现未创建则报找不到模块（先建实现再判定）。

- [ ] **Step 5: 实现 `src/infra/supabase-jobs-repo.ts`**

```ts
import type { SupabaseClient } from '@supabase/supabase-js';
import type { JobsRepo } from '../core/ports.js';
import type { Job } from '../core/types.js';

export class SupabaseJobsRepo implements JobsRepo {
  constructor(private readonly client: SupabaseClient) {}

  async getKnownExternalIds(sourceId: string): Promise<Set<string>> {
    const { data, error } = await this.client
      .from('jobs').select('external_id').eq('source_id', sourceId);
    if (error) throw new Error(`getKnownExternalIds failed: ${error.message}`);
    return new Set((data ?? []).map((r) => r.external_id as string));
  }

  async upsertJobs(jobs: Job[]): Promise<void> {
    if (jobs.length === 0) return;
    const rows = jobs.map((j) => ({
      source_id: j.sourceId,
      external_id: j.externalId,
      company: j.company,
      title: j.title,
      base: j.base,
      intern_type: j.internType,
      apply_url: j.applyUrl,
      status: j.status,
      raw_jd: j.rawJd,
      raw_jd_hash: j.rawJdHash,
      dedup_key: j.dedupKey,
      posted_at: j.postedAt,
      last_crawled_at: j.lastCrawledAt,
    }));
    const { error } = await this.client
      .from('jobs').upsert(rows, { onConflict: 'source_id,external_id' });
    if (error) throw new Error(`upsertJobs failed: ${error.message}`);
  }
}
```

- [ ] **Step 6: 运行集成测试确认通过（已配 DB 环境变量时）**

Run: `SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... pnpm vitest run tests/infra/supabase-jobs-repo.int.test.ts`
Expected: PASS（2 个用例）；无 DB 环境时为 skipped。

- [ ] **Step 7: Commit**

```bash
git add supabase/migrations/0001_init.sql src/infra/supabase-jobs-repo.ts tests/infra/supabase-jobs-repo.int.test.ts
git commit -m "feat: 数据库迁移 + SupabaseJobsRepo（含受控集成测试）"
```

---

## Task 9：字节 HTTP 适配器 + Console 通知器 + 可运行脚本

**Files:**
- Create: `src/adapters/bytedance/fetch.ts`、`src/infra/console-notifier.ts`、`scripts/probe-bytedance.ts`

> 真实 HTTP/外网请求不做单元测试（避免 flaky）；正确性由"录制 fixture 离线测 parse（Task 5）"+ 本任务的手动冒烟覆盖。

- [ ] **Step 1: 录制一次真实响应（验证 fixture 结构）**

Run:
```bash
curl -s 'https://jobs.bytedance.com/api/v1/search/job/posts' \
  -H 'content-type: application/json' \
  -H 'website-path: campus' \
  -H 'referer: https://jobs.bytedance.com/campus/position' \
  -H 'user-agent: Mozilla/5.0' \
  --data '{"keyword":"","limit":10,"offset":0,"job_category_id_list":[],"location_code_list":[],"subject_id_list":[],"recruitment_id_list":[],"portal_type":2,"portal_entrance":1}' | head -c 2000
```
Expected: 返回 `{"code":0,...,"data":{"job_post_list":[...]}}`。**若顶层字段名与 Task 5 fixture 不同，回到 Task 5 修正 fixture 与 `parse.ts` 后重跑其测试。**

- [ ] **Step 2: 实现 `src/adapters/bytedance/fetch.ts`**

```ts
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
```

- [ ] **Step 2.5: 实现 `src/infra/console-notifier.ts`**

```ts
import type { Notifier } from '../core/ports.js';
import type { Job } from '../core/types.js';

/** 骨架通知器：先打印新岗。计划 6 替换为真实推送（微信服务号/邮件/站内）。 */
export class ConsoleNotifier implements Notifier {
  async notifyNewJobs(jobs: Job[]): Promise<void> {
    for (const j of jobs) {
      console.log(`[新岗] ${j.company} | ${j.title} | ${j.base.join('/')} | ${j.internType} | ${j.applyUrl}`);
    }
  }
}
```

- [ ] **Step 3: 实现 `scripts/probe-bytedance.ts`**

```ts
import { createClient } from '@supabase/supabase-js';
import { runProbe } from '../src/core/probe.js';
import { bytedanceAdapter } from '../src/adapters/bytedance/fetch.js';
import { SupabaseJobsRepo } from '../src/infra/supabase-jobs-repo.js';
import { ConsoleNotifier } from '../src/infra/console-notifier.js';

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('缺少 SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY');

  const repo = new SupabaseJobsRepo(createClient(url, key));
  const res = await runProbe({
    adapter: bytedanceAdapter,
    repo,
    notifier: new ConsoleNotifier(),
    company: '字节跳动',
    now: () => new Date().toISOString(),
  });
  console.log(`探测完成：抓取 ${res.fetched}，新岗 ${res.fresh}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
```

- [ ] **Step 4: 冒烟运行（连真实接口 + DB）**

Run: `SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... pnpm probe:bytedance`
Expected: 首次运行打印若干 `[新岗] ...` 并报告"抓取 N，新岗 N"；**立即再跑一次**应是"新岗 0"（已入库，验证幂等 + 即时性去重）。

- [ ] **Step 5: 全量测试 + 类型检查**

Run: `pnpm vitest run && pnpm typecheck`
Expected: 全绿（集成测试在有 DB 时通过，无 DB 时跳过）。

- [ ] **Step 6: Commit**

```bash
git add src/adapters/bytedance/fetch.ts src/infra/console-notifier.ts scripts/probe-bytedance.ts
git commit -m "feat: 字节 HTTP 适配器 + Console 通知器 + 可运行探测脚本"
```

---

## 完成标准（Definition of Done）

- `pnpm vitest run` 全绿（纯函数 + 编排器单测；集成测试有 DB 则过、无则跳）。
- `pnpm probe:bytedance` 连真实字节接口跑通：首跑有新岗、二跑新岗为 0（即时性去重生效）。
- 数据库 `jobs` 表能查到字节实习岗，`status='开放'`、`intern_type` 已映射、`base` 已归一。
- 端到端闭环成立：**探测 → 检测新岗 → 入库 → 通知器收到新岗**。

## 不在本计划（后续计划承接）

- **每 15 分钟调度**：本计划只产出"一次探测周期"脚本；接 Vercel Cron `*/15` + Next.js 路由在**计划 5**。
- **真实推送通道**（微信服务号/邮件/站内）：`Notifier` 现为 Console 骨架，**计划 6**。
- **全量快照 diff 查死 / 状态机降级**：**计划 2**。
- **去重（跨源/实体消歧）/ 飞书多租户 / 百度 SSR**：**计划 3**。
- **JD 抽取（base 硬字段 + 软字段）**：**计划 4**。
- **限速/缓存/幂等 worker/`ingestion_tasks` 队列化**：随计划 2–3 引入（本计划单源单次、暂不需要队列）。
