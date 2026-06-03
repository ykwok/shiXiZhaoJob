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
