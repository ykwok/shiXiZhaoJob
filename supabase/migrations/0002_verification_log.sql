create table if not exists verification_log (
  id uuid primary key default gen_random_uuid(),
  source_id text not null,
  external_id text not null,
  checked_at timestamptz not null default now(),
  from_status text,
  to_status text,
  confidence text,
  signal text
);
create index if not exists verification_log_job_idx on verification_log (source_id, external_id);
create index if not exists verification_log_checked_idx on verification_log (checked_at);
