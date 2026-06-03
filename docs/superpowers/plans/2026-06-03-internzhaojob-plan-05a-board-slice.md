# 计划 5a：前端看板最小切片（可体验） Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让产品**第一次有 C 端可感知**——一个能在浏览器打开的实习岗位看板：卡片展示「状态+核验时间 / 日常·暑期·转正 / 城市」三要素，按城市筛选，点「去官网投递」深链外跳；`pnpm dev` 默认用内置 sample 数据即可渲染，有 `SUPABASE_*` 凭证则读真实 `jobs` 表。

**Architecture:** Next.js App Router（服务端组件 `page.tsx` 取数 → 客户端组件 `Board` 做城市筛选与渲染）。Web 层自包含于 `app/` + `src/web/`，**用无扩展名 import（Next/webpack 约定）**、自带最小 `BoardJob` 类型，**不依赖 `src/core` 的 `.js`-扩展模块**，避免 webpack 解析坑。数据层 `loadBoardJobs()` 做"有凭证读 Supabase、否则 sample"的开关。纯展示，零写操作。

**Tech Stack:** Next.js 15 + React 19 + TypeScript（复用现有 ESM/tsconfig，新增 jsx/DOM 配置）；样式用单文件 `globals.css`（无 Tailwind，零额外配置）。

**对应 spec：** `docs/superpowers/specs/2026-06-03-internzhaojob-design.md` §11（看板/卡片三要素/移动优先/深链）/§9（仅 base 城市硬过滤、开放>待核验>已满置底排序）/§3（楔子 A/B 的用户侧呈现）。

> **不在本切片（后续）：** 即时推送/订阅（计划 6）、画像 onboarding 与登录（计划 6）、Cron 调度（计划 5 余下）、待核验众包按钮交互、SEO/分享。本切片只做"能看、能筛、能跳"的只读看板。

---

## 文件结构

| 文件 | 职责 |
|---|---|
| Modify `package.json` | 加 next/react/react-dom 依赖 + dev/build/start scripts |
| Modify `tsconfig.json` | 加 `jsx: preserve` + DOM lib + next 插件（保持 node/vitest 仍编译）|
| Create `next.config.mjs` | 最小 Next 配置 |
| Create `app/layout.tsx` | 根布局（移动优先 viewport）|
| Create `app/globals.css` | 全部样式（卡片/徽章/筛选，移动优先）|
| Create `src/web/types.ts` | `BoardJob` + `BoardStatus`（web 自包含）|
| Create `src/web/sample-jobs.ts` | 内置 sample 岗位（无凭证时渲染）|
| Create `src/web/board-data.ts` | `loadBoardJobs()`（Supabase if env else sample）+ 排序 |
| Create `app/StatusBadge.tsx` | 状态徽章（开放/待核验/已满）|
| Create `app/JobCard.tsx` | 单岗卡片（三要素 + 深链）|
| Create `app/Board.tsx` | 客户端：城市筛选 + 渲染卡片列表 |
| Create `app/page.tsx` | 服务端：`loadBoardJobs()` → `<Board>` |

---

## Task 1：Next.js 脚手架

**Files:** Modify `package.json`、`tsconfig.json`；Create `next.config.mjs`、`app/layout.tsx`、`app/globals.css`、`app/page.tsx`（占位）

- [ ] **Step 1: 安装 Next.js + React**

Run: `pnpm add next@^15 react@^19 react-dom@^19 && pnpm add -D @types/react@^19 @types/react-dom@^19`
Expected: 安装成功，`package.json` 出现这些依赖。

- [ ] **Step 2: 在 `package.json` 的 `scripts` 加入（保留既有 test/typecheck/probe/reconcile）**

```json
"dev": "next dev",
"build": "next build",
"start": "next start"
```

- [ ] **Step 3: 更新 `tsconfig.json`（在 compilerOptions 内增/改下列键，其余保留）**

```jsonc
"jsx": "preserve",
"lib": ["ES2022", "DOM", "DOM.Iterable"],
"plugins": [{ "name": "next" }],
"allowJs": true,
"incremental": true
```
（保留既有 `target/module/moduleResolution:Bundler/strict/noUncheckedIndexedAccess/types:["node"]`；加 DOM lib 与 jsx 不影响 node 脚本编译。）

- [ ] **Step 4: 创建 `next.config.mjs`**

```js
/** @type {import('next').NextConfig} */
const nextConfig = {};
export default nextConfig;
```

- [ ] **Step 5: 创建 `app/globals.css`**

```css
:root { --green:#1a7f37; --gray:#6b7280; --bg:#f6f7f9; --card:#fff; --ink:#111827; --line:#e5e7eb; --accent:#2563eb; }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--ink); font:15px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif; }
.wrap { max-width:680px; margin:0 auto; padding:16px; }
.h1 { font-size:20px; font-weight:700; margin:8px 0 4px; }
.sub { color:var(--gray); font-size:13px; margin:0 0 16px; }
.filters { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:16px; }
.chip { padding:6px 12px; border:1px solid var(--line); border-radius:999px; background:#fff; font-size:13px; cursor:pointer; }
.chip.on { background:var(--accent); color:#fff; border-color:var(--accent); }
.card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:14px; margin-bottom:12px; }
.card.dim { opacity:.55; }
.card .top { display:flex; justify-content:space-between; gap:8px; align-items:flex-start; }
.title { font-weight:600; font-size:15px; margin:0; }
.company { color:var(--gray); font-size:13px; margin:2px 0 0; }
.tags { display:flex; gap:6px; flex-wrap:wrap; margin:10px 0; }
.tag { font-size:12px; padding:2px 8px; border-radius:6px; background:#eef2ff; color:#3730a3; }
.tag.city { background:#ecfdf5; color:#065f46; }
.badge { font-size:12px; padding:3px 9px; border-radius:999px; white-space:nowrap; }
.badge.open { background:#dcfce7; color:var(--green); }
.badge.review { background:#f3f4f6; color:var(--gray); }
.badge.closed { background:#f3f4f6; color:#9ca3af; }
.verify { color:var(--gray); font-size:12px; margin:6px 0 0; }
.apply { display:inline-block; margin-top:10px; padding:8px 14px; background:var(--accent); color:#fff; border-radius:8px; text-decoration:none; font-size:13px; }
.empty { color:var(--gray); text-align:center; padding:40px 0; }
```

- [ ] **Step 6: 创建 `app/layout.tsx`**

```tsx
import './globals.css';
import type { ReactNode } from 'react';

export const metadata = { title: 'InternZhaoJob · 实习岗位看板' };
export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 7: 创建占位 `app/page.tsx`**

```tsx
export default function Page() {
  return <main className="wrap"><h1 className="h1">看板施工中</h1></main>;
}
```

- [ ] **Step 8: 验证起得来**

Run: `pnpm build`
Expected: 构建成功（生成 `.next/`，无类型/编译错误）。`.next/` 已在 `.gitignore`。

- [ ] **Step 9: Commit**

```bash
git add package.json pnpm-lock.yaml tsconfig.json next.config.mjs app/
git commit -m "chore: 接入 Next.js App Router 脚手架"
```

---

## Task 2：看板数据层（sample / Supabase 开关）

**Files:** Create `src/web/types.ts`、`src/web/sample-jobs.ts`、`src/web/board-data.ts`
**Test:** `tests/web/board-data.test.ts`

- [ ] **Step 1: 创建 `src/web/types.ts`**

```ts
export type BoardStatus = '开放' | '待核验' | '已招满' | '已下架';

export interface BoardJob {
  id: string;
  company: string;
  title: string;
  base: string[];
  internType: string;        // 日常/暑期/转正/未知
  status: BoardStatus;
  applyUrl: string;
  lastVerifiedAt: string | null;
  postedAt: string | null;
}
```

- [ ] **Step 2: 创建 `src/web/sample-jobs.ts`**

```ts
import type { BoardJob } from './types';

export const sampleJobs: BoardJob[] = [
  { id: 's1', company: '字节跳动', title: '抖音电商-用户运营实习生', base: ['上海'], internType: '日常', status: '开放', applyUrl: 'https://jobs.bytedance.com/campus/position/s1/detail', lastVerifiedAt: '2026-06-03T11:50:00.000Z', postedAt: '2026-06-03T09:00:00.000Z' },
  { id: 's2', company: '字节跳动', title: '产品运营实习生（抖音）', base: ['深圳'], internType: '暑期', status: '开放', applyUrl: 'https://jobs.bytedance.com/campus/position/s2/detail', lastVerifiedAt: '2026-06-03T11:50:00.000Z', postedAt: '2026-06-02T09:00:00.000Z' },
  { id: 's3', company: '蔚来', title: '品牌市场实习生', base: ['上海'], internType: '日常', status: '待核验', applyUrl: 'https://nio.jobs.feishu.cn/campus/position/s3', lastVerifiedAt: '2026-06-01T08:00:00.000Z', postedAt: null },
  { id: 's4', company: '百度', title: 'UI 设计实习生', base: ['北京'], internType: '暑期', status: '开放', applyUrl: 'https://talent.baidu.com/jobs/detail/s4', lastVerifiedAt: '2026-06-03T11:00:00.000Z', postedAt: '2026-05-30T09:00:00.000Z' },
  { id: 's5', company: '影石 Insta360', title: '内容运营实习生', base: ['深圳'], internType: '转正', status: '开放', applyUrl: 'https://arashivision.jobs.feishu.cn/campus/position/s5', lastVerifiedAt: '2026-06-03T10:30:00.000Z', postedAt: '2026-06-01T09:00:00.000Z' },
  { id: 's6', company: '字节跳动', title: '增长策略实习生（已满示例）', base: ['北京'], internType: '日常', status: '已招满', applyUrl: 'https://jobs.bytedance.com/campus/position/s6/detail', lastVerifiedAt: '2026-06-03T11:50:00.000Z', postedAt: '2026-05-20T09:00:00.000Z' },
];
```

- [ ] **Step 3: 写失败测试 `tests/web/board-data.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { sortBoardJobs } from '../../src/web/board-data';
import type { BoardJob } from '../../src/web/types';

const j = (id: string, status: BoardJob['status'], postedAt: string | null): BoardJob => ({
  id, company: 'C', title: 't', base: ['北京'], internType: '日常', status, applyUrl: 'u', lastVerifiedAt: null, postedAt,
});

describe('sortBoardJobs', () => {
  it('开放 > 待核验 > 已满/已下架 置底', () => {
    const out = sortBoardJobs([j('a', '已招满', null), j('b', '开放', null), j('c', '待核验', null)]);
    expect(out.map((x) => x.id)).toEqual(['b', 'c', 'a']);
  });
  it('同状态按 postedAt 新→旧', () => {
    const out = sortBoardJobs([
      j('old', '开放', '2026-06-01T00:00:00.000Z'),
      j('new', '开放', '2026-06-03T00:00:00.000Z'),
    ]);
    expect(out.map((x) => x.id)).toEqual(['new', 'old']);
  });
});
```

- [ ] **Step 4: 运行确认失败**

Run: `pnpm vitest run tests/web/board-data.test.ts`
Expected: FAIL（找不到 `board-data`）。

- [ ] **Step 5: 创建 `src/web/board-data.ts`**

```ts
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

/** 有 SUPABASE 凭证则读真实 jobs，否则用内置 sample（让 pnpm dev 直接有内容） */
export async function loadBoardJobs(): Promise<{ jobs: BoardJob[]; source: 'supabase' | 'sample' }> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { jobs: sortBoardJobs(sampleJobs), source: 'sample' };

  const client = createClient(url, key);
  const { data, error } = await client
    .from('jobs')
    .select('id, company, title, base, intern_type, status, apply_url, last_verified_at, posted_at')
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
  }));
  return { jobs: sortBoardJobs(jobs), source: 'supabase' };
}
```

- [ ] **Step 6: 运行确认通过 + 全量回归**

Run: `pnpm vitest run tests/web/ && pnpm typecheck`
Expected: PASS（2 用例）；typecheck 净。

- [ ] **Step 7: Commit**

```bash
git add src/web/ tests/web/
git commit -m "feat: 看板数据层 loadBoardJobs（sample/Supabase 开关）+ 排序"
```

---

## Task 3：StatusBadge + JobCard 组件

**Files:** Create `app/StatusBadge.tsx`、`app/JobCard.tsx`

- [ ] **Step 1: 创建 `app/StatusBadge.tsx`**

```tsx
import type { BoardStatus } from '../src/web/types';

const MAP: Record<BoardStatus, { cls: string; text: string }> = {
  '开放': { cls: 'badge open', text: '开放中' },
  '待核验': { cls: 'badge review', text: '待核验' },
  '已招满': { cls: 'badge closed', text: '已招满' },
  '已下架': { cls: 'badge closed', text: '已下架' },
};

export function StatusBadge({ status }: { status: BoardStatus }) {
  const m = MAP[status];
  return <span className={m.cls}>{m.text}</span>;
}
```

- [ ] **Step 2: 创建 `app/JobCard.tsx`**

```tsx
import type { BoardJob } from '../src/web/types';
import { StatusBadge } from './StatusBadge';

function verifiedText(iso: string | null): string {
  if (!iso) return '';
  const diffMin = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (diffMin < 60) return `${diffMin} 分钟前核验`;
  const h = Math.round(diffMin / 60);
  if (h < 24) return `${h} 小时前核验`;
  return `${Math.round(h / 24)} 天前核验`;
}

export function JobCard({ job }: { job: BoardJob }) {
  const dim = job.status === '已招满' || job.status === '已下架';
  return (
    <article className={dim ? 'card dim' : 'card'}>
      <div className="top">
        <div>
          <p className="title">{job.title}</p>
          <p className="company">{job.company}</p>
        </div>
        <StatusBadge status={job.status} />
      </div>
      <div className="tags">
        <span className="tag">{job.internType}实习</span>
        {job.base.map((c) => <span key={c} className="tag city">{c}</span>)}
      </div>
      {job.lastVerifiedAt && <p className="verify">{verifiedText(job.lastVerifiedAt)}</p>}
      <a className="apply" href={job.applyUrl} target="_blank" rel="noreferrer">去官网投递 →</a>
    </article>
  );
}
```

> 注：`Date.now()` 在客户端渲染时机调用，避免服务端/客户端时间不一致的 hydration 警告——`JobCard` 由客户端组件 `Board`（Task 4，带 `'use client'`）渲染，故在浏览器侧计算，安全。

- [ ] **Step 3: 校验编译**

Run: `pnpm typecheck`
Expected: PASS。

- [ ] **Step 4: Commit**

```bash
git add app/StatusBadge.tsx app/JobCard.tsx
git commit -m "feat: StatusBadge + JobCard 组件（三要素 + 深链）"
```

---

## Task 4：Board 客户端组件（城市筛选）+ page.tsx 服务端取数

**Files:** Create `app/Board.tsx`；Modify `app/page.tsx`

- [ ] **Step 1: 创建 `app/Board.tsx`**

```tsx
'use client';
import { useMemo, useState } from 'react';
import type { BoardJob } from '../src/web/types';
import { JobCard } from './JobCard';

export function Board({ jobs, source }: { jobs: BoardJob[]; source: 'supabase' | 'sample' }) {
  const cities = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((j) => j.base.forEach((c) => set.add(c)));
    return ['全部', ...[...set].sort()];
  }, [jobs]);
  const [city, setCity] = useState('全部');

  const shown = city === '全部' ? jobs : jobs.filter((j) => j.base.includes(city));

  return (
    <main className="wrap">
      <h1 className="h1">实习岗位看板</h1>
      <p className="sub">
        只给你当下可投的科技实习 · 共 {jobs.length} 个岗位
        {source === 'sample' && '（演示数据：配置 SUPABASE_* 后显示真实岗位）'}
      </p>
      <div className="filters">
        {cities.map((c) => (
          <button key={c} className={c === city ? 'chip on' : 'chip'} onClick={() => setCity(c)}>{c}</button>
        ))}
      </div>
      {shown.length === 0
        ? <p className="empty">该城市暂无岗位</p>
        : shown.map((j) => <JobCard key={j.id} job={j} />)}
    </main>
  );
}
```

- [ ] **Step 2: 覆盖 `app/page.tsx`（服务端取数 → Board）**

```tsx
import { loadBoardJobs } from '../src/web/board-data';
import { Board } from './Board';

export const dynamic = 'force-dynamic'; // 每次请求取最新（含 env 切换）

export default async function Page() {
  const { jobs, source } = await loadBoardJobs();
  return <Board jobs={jobs} source={source} />;
}
```

- [ ] **Step 3: 构建 + 类型检查**

Run: `pnpm build && pnpm typecheck`
Expected: 构建成功、类型净。

- [ ] **Step 4: Commit**

```bash
git add app/Board.tsx app/page.tsx
git commit -m "feat: Board 看板页（城市筛选 + 服务端取数 + sample 兜底）"
```

---

## Task 5：跑起来验证

- [ ] **Step 1: 启动 dev 并验证**

Run: `pnpm dev`（后台），等待就绪后访问 `http://localhost:3000`
Expected: 页面渲染出 6 个 sample 岗位卡片；"已招满"卡片置灰置底；城市 chip 可点筛选（上海/深圳/北京）；点"去官网投递"在新标签打开深链。底部小字提示"演示数据"。

- [ ] **Step 2: （可选）截图存档**

用浏览器/截图工具抓 `localhost:3000` 首屏，确认移动宽度（≤680px）下卡片三要素清晰。

- [ ] **Step 3: 全量测试 + 构建终检**

Run: `pnpm vitest run && pnpm typecheck && pnpm build`
Expected: 测试全绿、类型净、构建通过。

---

## 完成标准（Definition of Done）

- `pnpm dev` 打开 `localhost:3000` 即见**有内容的看板**（sample 数据），无需任何凭证。
- 卡片呈现**三要素**：状态徽章+核验时间、日常/暑期/转正标签、城市；已满置灰置底；「去官网投递」深链外跳。
- 城市筛选可用；排序为开放>待核验>已满置底。
- 配置 `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` 后自动切换为真实 `jobs` 数据（库空则回落 sample）。
- `pnpm vitest run` / `pnpm typecheck` / `pnpm build` 全过。

## 不在本切片（后续）

- 即时推送/订阅、画像 onboarding、登录、Cron 调度、众包"报告已满"交互、设计系统级美化（可后续用 design skill 打磨）。
