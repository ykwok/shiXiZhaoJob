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
    [...base].sort((a, b) => a.localeCompare(b, 'zh')).join(','),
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
