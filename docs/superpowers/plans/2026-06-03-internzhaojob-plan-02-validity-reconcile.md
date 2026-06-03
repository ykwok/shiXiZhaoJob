# 计划 2：有效性"查死"引擎（全量 diff + 详情探空 + 不对称状态机） Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现"查死"——定期全量拉字节开放列表与库内 `开放` 岗位做 diff，对消失的岗位用详情探空二次确认，按"宁可待核验、不可错杀开放岗"的不对称状态机做降级/复活，并写核验日志。

**Architecture:** 延续计划 1 的端口-适配器风格。新增**纯函数** `checkSweepComplete`（防静默截断守卫）+ `decideStatus`（不对称状态机）+ 编排器 `runReconcile`（注入 `ReconcileSource` + `ReconcileRepo`，用假实现单测）。字节侧新增"全量分页拉开放 id"与"详情探空"两个薄 HTTP 能力。**接口隔离**：复活/查死能力用独立接口 `ReconcileSource`/`ReconcileRepo`，不改计划 1 的 `SourceAdapter`/`JobsRepo`，零破坏。

**Tech Stack:** 同计划 1（TypeScript ESM + Vitest + zod + Supabase + tsx）。

**对应 spec：** `docs/superpowers/specs/2026-06-03-internzhaojob-design.md` §5（双节奏②全量 diff）/§7（分源核验·不对称安全边界·复活）/§6（`verification_log`、`status_confidence`、`reopened_at`、`last_verified_at`）。

**前置：** 计划 1 已合入（`jobs` 表含 `status/status_confidence/last_verified_at/reopened_at`；`SupabaseJobsRepo`/`InMemoryJobsRepo`/`parseBytedanceResponse`/`bytedanceAdapter` 可用）。

> **不在本计划（后续承接）：** 众包反馈防滥用（依赖账号，计划 6）；每 15min / 低频复检的 **Cron 调度**（计划 5 的 Next.js + Vercel Cron）——本计划只产出可运行的 `scripts/reconcile-bytedance.ts`；前端"最近核验时间/置灰"展示（计划 5）。
>
> **接口源已知收敛：** 字节为接口源，"已招满"与"已下架"无法区分，本计划统一用 `已下架` 表示"已确认不再开放"（spec §20 已记此塌缩）。

---

## 文件结构

| 文件 | 职责 |
|---|---|
| Modify `src/core/types.ts` | 加 `StatusConfidence`、`ReconcileJob`、`Verification` |
| Modify `src/core/ports.ts` | 加 `OpenSnapshot`、`DetailExistence`、`ReconcileSource`、`ReconcileRepo`（不动旧接口）|
| Create `src/core/reconcile.ts` | `checkSweepComplete` + `decideStatus` + `runReconcile` |
| Create `src/adapters/bytedance/client.ts` | 共享 HTTP：`searchPosts` / `getPostDetail` |
| Modify `src/adapters/bytedance/fetch.ts` | 改用 `client.searchPosts`（去重复）|
| Create `src/adapters/bytedance/reconcile.ts` | `bytedanceReconcileSource`（分页拉全量 + 详情探空）|
| Modify `src/infra/in-memory-jobs-repo.ts` | 实现 `ReconcileRepo`（测试用，记录变更）|
| Modify `src/infra/supabase-jobs-repo.ts` | 实现 `ReconcileRepo`（更新 jobs + 写 verification_log）|
| Create `supabase/migrations/0002_verification_log.sql` | `verification_log` 表 |
| Create `scripts/reconcile-bytedance.ts` | 可运行的一次查死周期 |
| Create `tests/**` | 纯函数 + 编排器单测 + 受控集成测试 |

---

## Task 1：迁移——`verification_log` 表

**Files:**
- Create: `supabase/migrations/0002_verification_log.sql`

- [ ] **Step 1: 创建 `supabase/migrations/0002_verification_log.sql`**

```sql
create table if not exists verification_log (
  id uuid primary key default gen_random_uuid(),
  source_id text not null,
  external_id text not null,
  checked_at timestamptz not null default now(),
  from_status text,
  to_status text,
  confidence text,
  signal text
);
create index if not exists verification_log_job_idx on verification_log (source_id, external_id);
create index if not exists verification_log_checked_idx on verification_log (checked_at);
```

- [ ] **Step 2: 应用迁移（有本地/远端库时）**

Run: `supabase db reset`（本地）或 `psql "$DATABASE_URL" -f supabase/migrations/0002_verification_log.sql`
Expected: `verification_log` 表创建成功。无库时跳过（集成测试会 skip）。

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/0002_verification_log.sql
git commit -m "feat: 迁移 verification_log（核验日志表）"
```

---

## Task 2：类型与端口扩展

**Files:**
- Modify: `src/core/types.ts`、`src/core/ports.ts`

- [ ] **Step 1: 在 `src/core/types.ts` 末尾追加**

```ts
export type StatusConfidence = 'high' | 'low';

/** 复检时从库里取出的最小岗位投影 */
export interface ReconcileJob {
  externalId: string;
  status: JobStatus;
}

/** 一次状态判定结果（用于落库 + 写日志） */
export interface Verification {
  sourceId: string;
  externalId: string;
  from: JobStatus;
  to: JobStatus;
  confidence: StatusConfidence;
  reopened: boolean;
  signal: string;
}
```

- [ ] **Step 2: 在 `src/core/ports.ts` 末尾追加（不改已有接口）**

```ts
import type { ReconcileJob, Verification } from './types.js';

/** 全量开放列表快照 */
export interface OpenSnapshot {
  openExternalIds: Set<string>;
  reportedCount: number;   // 源声称的总数（data.count）
  fetchedCount: number;    // 实际抓到的去重数
}

export type DetailExistence = 'exists' | 'gone' | 'unknown';

/** 查死能力（与 SourceAdapter 分离，按需实现） */
export interface ReconcileSource {
  readonly sourceId: string;
  fetchAllOpenIds(): Promise<OpenSnapshot>;
  fetchDetailExists(externalId: string): Promise<DetailExistence>;
}

/** 复检存储能力（与 JobsRepo 分离） */
export interface ReconcileRepo {
  getReconcileJobs(sourceId: string): Promise<ReconcileJob[]>;
  applyStatusTransitions(changes: Verification[], now: string): Promise<void>;
  markVerifiedOpen(sourceId: string, externalIds: string[], now: string): Promise<void>;
}
```

> 注：`ports.ts` 顶部计划 1 已 `import type { Job, RawJob } from './types.js'`；本步新增的 import 行合并到该处或单列均可，保持只 import 用到的类型。

- [ ] **Step 3: 校验**

Run: `pnpm typecheck`
Expected: PASS（零报错）。

- [ ] **Step 4: Commit**

```bash
git add src/core/types.ts src/core/ports.ts
git commit -m "feat: 扩展类型与端口（ReconcileSource/ReconcileRepo/Verification）"
```

---

## Task 3：`checkSweepComplete`（防静默截断守卫）

**Files:**
- Create: `src/core/reconcile.ts`（先只放守卫）
- Test: `tests/core/check-sweep-complete.test.ts`

- [ ] **Step 1: 写失败测试 `tests/core/check-sweep-complete.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { checkSweepComplete } from '../../src/core/reconcile.js';

describe('checkSweepComplete', () => {
  it('抓全（≥90%）→ ok', () => {
    expect(checkSweepComplete(100, 100).ok).toBe(true);
    expect(checkSweepComplete(100, 91).ok).toBe(true);
  });
  it('明显不全（<90%）→ 不 ok（本轮不得降级）', () => {
    expect(checkSweepComplete(100, 50).ok).toBe(false);
  });
  it('源说有岗但一个没抓到 → 不 ok', () => {
    expect(checkSweepComplete(100, 0).ok).toBe(false);
  });
  it('源本就 0 → ok（空库合法）', () => {
    expect(checkSweepComplete(0, 0).ok).toBe(true);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm vitest run tests/core/check-sweep-complete.test.ts`
Expected: FAIL（找不到 `reconcile.js`）。

- [ ] **Step 3: 创建 `src/core/reconcile.ts`（守卫部分）**

```ts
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
```

- [ ] **Step 4: 运行确认通过**

Run: `pnpm vitest run tests/core/check-sweep-complete.test.ts`
Expected: PASS（4 个用例）。

- [ ] **Step 5: Commit**

```bash
git add src/core/reconcile.ts tests/core/check-sweep-complete.test.ts
git commit -m "feat: checkSweepComplete 防静默截断守卫"
```

---

## Task 4：`decideStatus`（不对称状态机）

**Files:**
- Modify: `src/core/reconcile.ts`（追加）
- Test: `tests/core/decide-status.test.ts`

- [ ] **Step 1: 写失败测试 `tests/core/decide-status.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { decideStatus } from '../../src/core/reconcile.js';

describe('decideStatus（宁可待核验，不可错杀开放岗）', () => {
  it('在开放列表 → 开放', () => {
    expect(decideStatus('开放', true, 'unknown')).toMatchObject({ to: '开放', reopened: false });
  });
  it('非开放态但重现于开放列表 → 复活为开放', () => {
    expect(decideStatus('待核验', true, 'unknown')).toMatchObject({ to: '开放', reopened: true });
    expect(decideStatus('已下架', true, 'unknown')).toMatchObject({ to: '开放', reopened: true });
  });
  it('消失 + 探空确认 gone → 已下架（强信号）', () => {
    expect(decideStatus('开放', false, 'gone')).toMatchObject({ to: '已下架', confidence: 'high' });
  });
  it('消失但探空 unknown（探空失败）→ 待核验，绝不错杀', () => {
    expect(decideStatus('开放', false, 'unknown')).toMatchObject({ to: '待核验', confidence: 'low' });
  });
  it('消失但探空 exists（与列表矛盾）→ 待核验', () => {
    expect(decideStatus('开放', false, 'exists')).toMatchObject({ to: '待核验', confidence: 'low' });
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm vitest run tests/core/decide-status.test.ts`
Expected: FAIL（`decideStatus` 未导出）。

- [ ] **Step 3: 在 `src/core/reconcile.ts` 追加**

```ts
import type { JobStatus } from './types.js';
import type { DetailExistence } from './ports.js';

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
```

- [ ] **Step 4: 运行确认通过**

Run: `pnpm vitest run tests/core/decide-status.test.ts`
Expected: PASS（5 个用例）。

- [ ] **Step 5: Commit**

```bash
git add src/core/reconcile.ts tests/core/decide-status.test.ts
git commit -m "feat: decideStatus 不对称状态机（强信号才降级）"
```

---

## Task 5：编排器 `runReconcile` + 内存 ReconcileRepo

**Files:**
- Modify: `src/core/reconcile.ts`（追加 `runReconcile`）
- Modify: `src/infra/in-memory-jobs-repo.ts`（实现 `ReconcileRepo`）
- Test: `tests/core/run-reconcile.test.ts`

- [ ] **Step 1: 在 `src/infra/in-memory-jobs-repo.ts` 追加 ReconcileRepo 实现**

> 在现有 `InMemoryJobsRepo` 类内**追加**下列方法（保留 Task 计划1 的 `getKnownExternalIds`/`upsertJobs` 不动），并 `implements JobsRepo, ReconcileRepo`。新增公共数组用于测试断言。

```ts
// 顶部 import 改为：
import type { JobsRepo, ReconcileRepo } from '../core/ports.js';
import type { Job, ReconcileJob, Verification } from '../core/types.js';

// 类声明改为：export class InMemoryJobsRepo implements JobsRepo, ReconcileRepo {
// 类内追加：
  applied: Verification[] = [];
  verifiedOpen: string[] = [];

  async getReconcileJobs(sourceId: string): Promise<ReconcileJob[]> {
    const out: ReconcileJob[] = [];
    for (const job of this.store.values()) {
      if (job.sourceId === sourceId) out.push({ externalId: job.externalId, status: job.status });
    }
    return out;
  }

  async applyStatusTransitions(changes: Verification[], _now: string): Promise<void> {
    for (const c of changes) {
      const job = this.store.get(`${c.sourceId}:${c.externalId}`);
      if (job) job.status = c.to;            // 仅更新状态（内存版无 last_verified_at 字段）
      this.applied.push(c);
    }
  }

  async markVerifiedOpen(_sourceId: string, externalIds: string[], _now: string): Promise<void> {
    this.verifiedOpen.push(...externalIds);
  }
```

- [ ] **Step 2: 写失败测试 `tests/core/run-reconcile.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { runReconcile } from '../../src/core/reconcile.js';
import { InMemoryJobsRepo } from '../../src/infra/in-memory-jobs-repo.js';
import type { ReconcileSource, OpenSnapshot, DetailExistence } from '../../src/core/ports.js';
import type { Job, JobStatus } from '../../src/core/types.js';

const mkJob = (externalId: string, status: JobStatus): Job => ({
  sourceId: 'bytedance', externalId, company: '字节跳动', title: 't', base: [],
  internType: '未知', applyUrl: 'u', rawJd: '', rawJdHash: 'h', status,
  postedAt: null, firstSeenAt: 'n', lastCrawledAt: 'n', dedupKey: 'd',
});

function fakeSource(openIds: string[], opts: {
  reportedCount?: number; fetchedCount?: number; detail?: DetailExistence;
} = {}): ReconcileSource {
  const set = new Set(openIds);
  return {
    sourceId: 'bytedance',
    async fetchAllOpenIds(): Promise<OpenSnapshot> {
      return {
        openExternalIds: set,
        reportedCount: opts.reportedCount ?? set.size,
        fetchedCount: opts.fetchedCount ?? set.size,
      };
    },
    async fetchDetailExists(): Promise<DetailExistence> {
      return opts.detail ?? 'unknown';
    },
  };
}

const now = () => '2026-06-03T12:00:00.000Z';

describe('runReconcile', () => {
  it('开放岗仍在列表 → 计入 verifiedOpen、不降级', async () => {
    const repo = new InMemoryJobsRepo();
    await repo.upsertJobs([mkJob('1', '开放'), mkJob('2', '开放')]);
    const res = await runReconcile({ source: fakeSource(['1', '2']), repo, now });
    expect(res).toMatchObject({ aborted: false, downgraded: 0, toReview: 0, reopened: 0 });
    expect(repo.verifiedOpen.sort()).toEqual(['1', '2']);
  });

  it('开放岗消失 + 探空 gone → 已下架', async () => {
    const repo = new InMemoryJobsRepo();
    await repo.upsertJobs([mkJob('1', '开放')]);
    const res = await runReconcile({ source: fakeSource([], { detail: 'gone' }), repo, now });
    expect(res).toMatchObject({ aborted: false, downgraded: 1 });
    expect(repo.applied[0]).toMatchObject({ externalId: '1', to: '已下架' });
  });

  it('开放岗消失但探空 unknown → 待核验（不错杀）', async () => {
    const repo = new InMemoryJobsRepo();
    await repo.upsertJobs([mkJob('1', '开放')]);
    const res = await runReconcile({ source: fakeSource([], { detail: 'unknown' }), repo, now });
    expect(res).toMatchObject({ toReview: 1, downgraded: 0 });
    expect(repo.applied[0]).toMatchObject({ to: '待核验' });
  });

  it('待核验岗重现开放列表 → 复活为开放', async () => {
    const repo = new InMemoryJobsRepo();
    await repo.upsertJobs([mkJob('1', '待核验')]);
    const res = await runReconcile({ source: fakeSource(['1']), repo, now });
    expect(res).toMatchObject({ reopened: 1 });
    expect(repo.applied[0]).toMatchObject({ to: '开放', reopened: true });
  });

  it('已下架岗仍不在列表 → 不探空、不变更', async () => {
    const repo = new InMemoryJobsRepo();
    await repo.upsertJobs([mkJob('1', '已下架')]);
    const res = await runReconcile({ source: fakeSource([]), repo, now });
    expect(res).toMatchObject({ checked: 1, downgraded: 0, toReview: 0, reopened: 0 });
    expect(repo.applied).toEqual([]);
  });

  it('抓取不全 → aborted，绝不降级', async () => {
    const repo = new InMemoryJobsRepo();
    await repo.upsertJobs([mkJob('1', '开放')]);
    const res = await runReconcile({
      source: fakeSource([], { reportedCount: 100, fetchedCount: 10 }), repo, now,
    });
    expect(res.aborted).toBe(true);
    expect(repo.applied).toEqual([]);
    expect(repo.verifiedOpen).toEqual([]);
  });
});
```

- [ ] **Step 3: 运行确认失败**

Run: `pnpm vitest run tests/core/run-reconcile.test.ts`
Expected: FAIL（`runReconcile` 未导出）。

- [ ] **Step 4: 在 `src/core/reconcile.ts` 追加 `runReconcile`**

```ts
import type { ReconcileRepo, ReconcileSource } from './ports.js';
import type { Verification } from './types.js';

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
```

- [ ] **Step 5: 运行确认通过 + 全量回归**

Run: `pnpm vitest run && pnpm typecheck`
Expected: 全绿（含计划 1 既有测试 + 本任务 6 个用例）。

- [ ] **Step 6: Commit**

```bash
git add src/core/reconcile.ts src/infra/in-memory-jobs-repo.ts tests/core/run-reconcile.test.ts
git commit -m "feat: runReconcile 编排器 + 内存 ReconcileRepo"
```

---

## Task 6：字节共享 HTTP 客户端 + 重构 fetch.ts

**Files:**
- Create: `src/adapters/bytedance/client.ts`
- Modify: `src/adapters/bytedance/fetch.ts`（改用 client）

> HTTP 不写单测（避免 flaky）；`fetchNewest` 行为不变，靠后续 Task 9 联网冒烟 + 现有 parse 单测保障。

- [ ] **Step 1: 创建 `src/adapters/bytedance/client.ts`**

```ts
const SEARCH = 'https://jobs.bytedance.com/api/v1/search/job/posts';
const DETAIL = 'https://jobs.bytedance.com/api/v1/job/posts';
const HEADERS = {
  'content-type': 'application/json',
  'website-path': 'campus',
  'referer': 'https://jobs.bytedance.com/campus/position',
  'user-agent': 'Mozilla/5.0',
};

/** POST 校招/实习职位检索；body 覆盖默认分页参数 */
export async function searchPosts(body: Record<string, unknown> = {}): Promise<unknown> {
  const res = await fetch(SEARCH, {
    method: 'POST',
    headers: HEADERS,
    body: JSON.stringify({
      keyword: '', limit: 10, offset: 0,
      job_category_id_list: [], location_code_list: [],
      subject_id_list: [], recruitment_id_list: [],
      portal_type: 2, portal_entrance: 1,
      ...body,
    }),
  });
  if (!res.ok) throw new Error(`bytedance search http ${res.status}`);
  return res.json();
}

/** GET 单岗详情（用于探空：已删岗返回 code:0 但无岗位对象） */
export async function getPostDetail(externalId: string): Promise<unknown> {
  const res = await fetch(`${DETAIL}/${externalId}`, { method: 'GET', headers: HEADERS });
  if (!res.ok) throw new Error(`bytedance detail http ${res.status}`);
  return res.json();
}
```

- [ ] **Step 2: 重构 `src/adapters/bytedance/fetch.ts` 改用 client**

```ts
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
```

- [ ] **Step 3: 回归验证（不联网）**

Run: `pnpm vitest run && pnpm typecheck`
Expected: 全绿（parse 单测不依赖 HTTP；fetch 重构不改行为）。

- [ ] **Step 4: Commit**

```bash
git add src/adapters/bytedance/client.ts src/adapters/bytedance/fetch.ts
git commit -m "refactor: 抽出字节共享 HTTP client（searchPosts/getPostDetail）"
```

---

## Task 7：`bytedanceReconcileSource`（全量分页 + 详情探空）

**Files:**
- Create: `src/adapters/bytedance/reconcile.ts`

> HTTP/探空不写单测。**探空的"岗位是否存在"判定字段需联网校准**（见 Task 9 Step 1），与计划 1 的 `job_subject` 校准同理。

- [ ] **Step 1: 创建 `src/adapters/bytedance/reconcile.ts`**

```ts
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
```

- [ ] **Step 2: 校验编译**

Run: `pnpm typecheck`
Expected: PASS。

- [ ] **Step 3: Commit**

```bash
git add src/adapters/bytedance/reconcile.ts
git commit -m "feat: 字节查死源（全量分页拉开放 id + 详情探空）"
```

---

## Task 8：`SupabaseJobsRepo` 实现 `ReconcileRepo`

**Files:**
- Modify: `src/infra/supabase-jobs-repo.ts`
- Test: `tests/infra/supabase-reconcile.int.test.ts`（受控集成测试，无 DB 自动跳过）

- [ ] **Step 1: 在 `src/infra/supabase-jobs-repo.ts` 让类 `implements JobsRepo, ReconcileRepo` 并追加方法**

```ts
// 顶部 import 调整：
import type { JobsRepo, ReconcileRepo } from '../core/ports.js';
import type { Job, ReconcileJob, Verification } from '../core/types.js';

// 类声明：export class SupabaseJobsRepo implements JobsRepo, ReconcileRepo {
// 类内追加：

  async getReconcileJobs(sourceId: string): Promise<ReconcileJob[]> {
    const { data, error } = await this.client
      .from('jobs').select('external_id, status').eq('source_id', sourceId);
    if (error) throw new Error(`getReconcileJobs failed: ${error.message}`);
    return (data ?? []).map((r) => ({ externalId: r.external_id as string, status: r.status as ReconcileJob['status'] }));
  }

  async applyStatusTransitions(changes: Verification[], now: string): Promise<void> {
    for (const c of changes) {
      const patch: Record<string, unknown> = {
        status: c.to, status_confidence: c.confidence, last_verified_at: now,
      };
      if (c.reopened) patch.reopened_at = now;
      const { error } = await this.client
        .from('jobs').update(patch).eq('source_id', c.sourceId).eq('external_id', c.externalId);
      if (error) throw new Error(`applyStatusTransitions update failed: ${error.message}`);
    }
    if (changes.length > 0) {
      const logs = changes.map((c) => ({
        source_id: c.sourceId, external_id: c.externalId, checked_at: now,
        from_status: c.from, to_status: c.to, confidence: c.confidence, signal: c.signal,
      }));
      const { error } = await this.client.from('verification_log').insert(logs);
      if (error) throw new Error(`verification_log insert failed: ${error.message}`);
    }
  }

  async markVerifiedOpen(sourceId: string, externalIds: string[], now: string): Promise<void> {
    if (externalIds.length === 0) return;
    const { error } = await this.client
      .from('jobs').update({ last_verified_at: now })
      .eq('source_id', sourceId).in('external_id', externalIds);
    if (error) throw new Error(`markVerifiedOpen failed: ${error.message}`);
  }
```

- [ ] **Step 2: 写集成测试 `tests/infra/supabase-reconcile.int.test.ts`**

```ts
import { describe, it, expect, beforeAll } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { SupabaseJobsRepo } from '../../src/infra/supabase-jobs-repo.js';
import type { Job, Verification } from '../../src/core/types.js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasDb = !!url && !!key;

const mk = (externalId: string): Job => ({
  sourceId: 'bytedance', externalId, company: '字节跳动', title: 't', base: ['北京'],
  internType: '日常', applyUrl: `https://x/${externalId}`, rawJd: 'jd', rawJdHash: 'h',
  status: '开放', postedAt: null, firstSeenAt: '2026-06-03T10:00:00.000Z',
  lastCrawledAt: '2026-06-03T10:00:00.000Z', dedupKey: 'd',
});

describe.skipIf(!hasDb)('SupabaseJobsRepo ReconcileRepo（集成）', () => {
  let repo: SupabaseJobsRepo;
  const now = '2026-06-03T12:00:00.000Z';
  beforeAll(async () => {
    const client = createClient(url!, key!);
    repo = new SupabaseJobsRepo(client);
    await client.from('verification_log').delete().eq('source_id', 'bytedance');
    await client.from('jobs').delete().eq('source_id', 'bytedance');
    await repo.upsertJobs([mk('1'), mk('2')]);
  });

  it('getReconcileJobs 返回 {externalId,status}', async () => {
    const jobs = await repo.getReconcileJobs('bytedance');
    expect(jobs.map((j) => j.externalId).sort()).toEqual(['1', '2']);
    expect(jobs.every((j) => j.status === '开放')).toBe(true);
  });

  it('applyStatusTransitions 改状态并写 verification_log', async () => {
    const change: Verification = {
      sourceId: 'bytedance', externalId: '1', from: '开放', to: '已下架',
      confidence: 'high', reopened: false, signal: 'disappeared+detail-gone',
    };
    await repo.applyStatusTransitions([change], now);
    const jobs = await repo.getReconcileJobs('bytedance');
    expect(jobs.find((j) => j.externalId === '1')?.status).toBe('已下架');
  });

  it('markVerifiedOpen 不报错', async () => {
    await expect(repo.markVerifiedOpen('bytedance', ['2'], now)).resolves.toBeUndefined();
  });
});
```

- [ ] **Step 3: 运行（无 DB 自动跳过）**

Run: `pnpm vitest run tests/infra/supabase-reconcile.int.test.ts`
Expected: 无凭证时 skipped；实现未加方法则 typecheck/编译失败——先加方法。

- [ ] **Step 4: 全量回归**

Run: `pnpm vitest run && pnpm typecheck`
Expected: 全绿（集成测试有 DB 则过、无则跳）。

- [ ] **Step 5: Commit**

```bash
git add src/infra/supabase-jobs-repo.ts tests/infra/supabase-reconcile.int.test.ts
git commit -m "feat: SupabaseJobsRepo 实现 ReconcileRepo（落库 + verification_log）"
```

---

## Task 9：可运行查死脚本 + 联网校准探空

**Files:**
- Create: `scripts/reconcile-bytedance.ts`

- [ ] **Step 1: 联网校准详情探空字段**

Run（拿一个真实在招岗 id 和一个不存在 id 各打一次详情）：
```bash
curl -s 'https://jobs.bytedance.com/api/v1/job/posts/<真实ID>' -H 'website-path: campus' -H 'user-agent: Mozilla/5.0' | head -c 1500
curl -s 'https://jobs.bytedance.com/api/v1/job/posts/0000000000000000000' -H 'website-path: campus' -H 'user-agent: Mozilla/5.0' | head -c 1500
```
Expected：真实 id 的 `data` 含岗位对象；不存在 id 返回 `code:0` 但 `data` 无岗位对象（只剩空 `recommend_job_post_List` 之类）。**据此确认/修正 `reconcile.ts` 里 `detailHasJob` 的判定字段**（若实际字段名不同，改 `detailHasJob` 并说明）。被网络限制则跳过、注明未校准。

- [ ] **Step 2: 创建 `scripts/reconcile-bytedance.ts`**

```ts
import { createClient } from '@supabase/supabase-js';
import { runReconcile } from '../src/core/reconcile.js';
import { bytedanceReconcileSource } from '../src/adapters/bytedance/reconcile.js';
import { SupabaseJobsRepo } from '../src/infra/supabase-jobs-repo.js';

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('缺少 SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY');

  const repo = new SupabaseJobsRepo(createClient(url, key));
  const res = await runReconcile({
    source: bytedanceReconcileSource,
    repo,
    now: () => new Date().toISOString(),
  });
  console.log(`查死完成：${JSON.stringify(res)}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
```

- [ ] **Step 3: 在 `package.json` 的 `scripts` 加入**

```json
"reconcile:bytedance": "tsx scripts/reconcile-bytedance.ts"
```

- [ ] **Step 4: 冒烟（连真实接口 + DB）**

Run: `SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... pnpm reconcile:bytedance`
Expected: 先用 `pnpm probe:bytedance` 灌入若干开放岗，再跑本脚本应输出 `{aborted:false, checked:N, ...}`；多数仍开放（downgraded≈0）。若 `aborted:true` 检查抓取是否被节流（守卫生效，符合预期）。

- [ ] **Step 5: 全量测试 + 类型检查**

Run: `pnpm vitest run && pnpm typecheck`
Expected: 全绿。

- [ ] **Step 6: Commit**

```bash
git add scripts/reconcile-bytedance.ts package.json
git commit -m "feat: 可运行查死脚本 reconcile:bytedance + 探空字段联网校准"
```

---

## 完成标准（Definition of Done）

- `pnpm vitest run` 全绿（守卫/状态机/编排器纯函数单测；集成测试有 DB 则过、无则跳）。
- 不对称不变量被测试钉死：消失+探空 gone → 已下架；消失+探空 unknown/exists → 待核验（绝不错杀）；抓取不全 → aborted 不降级。
- 复活路径成立：非开放态重现于开放列表 → 开放 + `reopened_at`。
- `pnpm reconcile:bytedance` 连真实接口跑通，状态变更写入 `verification_log`。

## 不在本计划（后续）

- **Cron 调度**（新岗探测 `*/15` + 查死低频）：计划 5（Next.js + Vercel Cron）。
- **众包反馈防滥用**：依赖账号体系，计划 6。
- **前端展示**（开放/待核验/已满置灰、最近核验时间）：计划 5。
- **per-domain 限速中间件 / 分页礼貌间隔**的统一封装：随规模化在计划 3–5 引入；本计划分页带 `HARD_CAP` 安全上限即可。
