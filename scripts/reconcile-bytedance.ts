import { createClient } from '@supabase/supabase-js';
import { runReconcile } from '../src/core/reconcile.js';
import { bytedanceReconcileSource } from '../src/adapters/bytedance/reconcile.js';
import { SupabaseJobsRepo } from '../src/infra/supabase-jobs-repo.js';

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('缺少 SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY');

  const repo = new SupabaseJobsRepo(createClient(url, key));
  const res = await runReconcile({
    source: bytedanceReconcileSource,
    repo,
    now: () => new Date().toISOString(),
  });
  console.log(`查死完成：${JSON.stringify(res)}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
