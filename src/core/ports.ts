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
