import { createClient } from '@supabase/supabase-js';
import { runProbe } from '../src/core/probe.js';
import { bytedanceAdapter } from '../src/adapters/bytedance/fetch.js';
import { SupabaseJobsRepo } from '../src/infra/supabase-jobs-repo.js';
import { ConsoleNotifier } from '../src/infra/console-notifier.js';

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('缺少 SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY');

  const repo = new SupabaseJobsRepo(createClient(url, key));
  const res = await runProbe({
    adapter: bytedanceAdapter,
    repo,
    notifier: new ConsoleNotifier(),
    company: '字节跳动',
    now: () => new Date().toISOString(),
  });
  console.log(`探测完成：抓取 ${res.fetched}，新岗 ${res.fresh}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
