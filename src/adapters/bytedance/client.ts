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
