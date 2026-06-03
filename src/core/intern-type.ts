import type { InternType } from './types.js';

export function mapInternType(raw?: string): InternType {
  if (!raw) return '未知';
  if (raw.includes('暑期')) return '暑期';
  if (raw.includes('日常')) return '日常';
  if (raw.includes('转正') || raw.includes('正式')) return '转正';
  return '未知';
}
