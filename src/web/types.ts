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
  days?: string;       // 到岗频率（如「每周 3-5 天」）
  duration?: string;   // 实习时长（如「3 个月以上」）
  jd?: string;         // 岗位描述
}
