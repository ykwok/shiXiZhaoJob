import { z } from 'zod';
import type { RawJob } from '../../core/types.js';

const PostSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  title: z.string(),
  description: z.string().default(''),
  requirement: z.string().default(''),
  job_category: z.object({ name: z.string() }).partial().optional(),
  city_list: z.array(z.object({ name: z.string() })).default([]),
  job_subject: z.object({ name: z.object({ zh_cn: z.string() }).partial() }).partial().optional(),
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
    internTypeRaw: p.job_subject?.name?.zh_cn,
    category: p.job_category?.name,
    postedAt: p.publish_time ? new Date(p.publish_time).toISOString() : undefined,
  }));
}
