# CLAUDE.md

> 本文件是项目的"宪法"，对所有 AI 协作行为具有最高优先级。
> 灵感来自 Andrej Karpathy 关于 LLM 编码常见错误的观察。

## 项目概览

- **项目名称**：InternZhaoJob
- **一句话定位**：面向互联网/科技实习生的「不挂死岗·可信发现层」；**首要竞争力＝即时性**（每 15 分钟探测新开实习岗 → 匹配画像 → 即时推送/抢跑）
- **技术栈**：TypeScript(ESM) + Vitest + zod + Supabase(Postgres)；脚本用 tsx；前端规划 Next.js on Vercel
- **核心目录**：
  - `src/core/` — 领域类型、端口接口、纯业务函数（parse/normalize/probe，离线可测）
  - `src/adapters/` — 数据源适配器（如 bytedance）
  - `src/infra/` — 端口实现（Supabase repo / 通知器）
  - `tests/`（含 `tests/fixtures/` 录制的真实响应）、`supabase/migrations/`
  - `docs/superpowers/{specs,plans}/` — 设计文档与实现计划（**动手前先读对应 spec**）

## 编码前必须做（Think Before Coding）

- **不要假设。不要隐藏困惑。把权衡摆出来。**
- 动手前先**显式陈述假设**；不确定就停下来问。
- 存在多种解读时，**列出来让我选**，不要默默挑一个。
- 如果有更简单的方案，**直接说出来**，必要时反驳我的方案。
- 任何地方不清楚，**停下来，指明困惑点，提问**。

## 简单优先（Simplicity First）

**用解决问题的最少代码，不写任何投机性内容。**

- 不实现没要求的功能。
- 单次使用的代码不做抽象。
- 不加未被要求的"灵活性 / 可配置性"。
- 不为不可能发生的场景写错误处理。
- 如果写了 200 行但 50 行能搞定，**重写**。
- 自检："资深工程师会不会觉得这过度设计了？"是 → 简化。

## 外科手术式修改（Surgical Changes）

**只动必须动的地方，只清理自己制造的乱。**

- 不"顺手改进"相邻代码、注释、格式。
- 不重构没坏的东西。
- 匹配现有代码风格，哪怕我会用别的写法。
- 发现无关的死代码 → **提一句，不要删**。
- 自己的改动产生的孤儿（无用 import / 变量 / 函数）→ 清掉。
- 检验标准：**每一行改动都能直接追溯到我的需求。**

## 目标驱动执行（Goal-Driven Execution）

**先定义成功标准，循环到验证通过为止。**

把任务转成可验证目标：
- "加校验" → "为非法输入写测试，再让它通过"
- "修 bug" → "先写一个能复现 bug 的测试，再让它通过"
- "重构 X" → "保证重构前后测试都通过"

多步任务先给简短计划：
```
1. <步骤> → 验证：<怎么检查>
2. <步骤> → 验证：<怎么检查>
3. <步骤> → 验证：<怎么检查>
```

## 项目专属约定

- **首次准备**：`pnpm install`（Node 24，见 `.nvmrc`）
- **应用迁移**：本地 `supabase db reset`，或 `psql "$DATABASE_URL" -f supabase/migrations/0001_init.sql`
- **测试**：`pnpm test`（=vitest run）；单文件 `pnpm vitest run <path>`
- **检查**：`pnpm typecheck`（tsc --noEmit）
- **运行探测**：`pnpm probe:bytedance`（需 env `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`）
- **代码风格**：ESM，**导入一律带 `.js` 扩展名**；tsconfig 开 strict + noUncheckedIndexedAccess
- **架构**：端口-适配器——业务逻辑写成 `src/core` 纯函数离线单测；HTTP/DB/推送抽象成端口、用假实现测编排器；适配器**录制真实响应做 fixture 离线测 parse，不单测 live HTTP**
- **提交信息**：Conventional Commits（feat/fix/chore/docs），中文

## 关键坑与约定（务必先看）

- **集成测试**用 `describe.skipIf(!hasDb)`：无 Supabase 凭证时自动跳过、不算失败；要真跑得先配 env。
- **dedupKey 排序**用确定性默认 `.sort()`（UTF-16 序）——**勿用 `localeCompare`**（依赖 Node ICU，精简构建下排序漂移）。
- **字节接口**：`POST jobs.bytedance.com/api/v1/search/job/posts`，需 header `website-path: campus` + 浏览器 UA + `limit≤10`，无鉴权；实习类型在 `job_subject.name.zh_cn`；岗位「已满/下架」靠**开放列表 diff + 详情探空**判断（无 status 字段）。
- **git**：本目录是独立仓库（父目录 `AI-DEV` 也是 git 仓库，嵌套），**当前无远程**。

## 响应约定

- 回复语言：简体中文
- 完成实现后：跑 `pnpm test` + `pnpm typecheck` 确认全绿再收尾
