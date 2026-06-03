create extension if not exists "pgcrypto";

create table if not exists companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text not null unique,
  ats_type text,
  ats_tenant text,
  career_url text,
  created_at timestamptz not null default now()
);

create table if not exists sources (
  id text primary key,
  type text not null,                       -- 'api' | 'ssr' | 'manual'
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists jobs (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references sources(id),
  external_id text not null,
  company text not null,
  title text not null,
  category text,
  base text[] not null default '{}',
  intern_type text not null default '未知',
  apply_url text not null,
  status text not null default '开放',
  status_confidence text,
  raw_jd text,
  raw_jd_hash text,
  dedup_key text,
  posted_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_crawled_at timestamptz not null default now(),
  last_verified_at timestamptz,
  reopened_at timestamptz,
  unique (source_id, external_id)
);
create index if not exists jobs_status_idx on jobs (status);
create index if not exists jobs_base_idx on jobs using gin (base);

create table if not exists ingestion_tasks (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references sources(id),
  run_date date not null,
  cursor jsonb,
  status text not null default 'pending',   -- pending|running|done|failed
  attempts int not null default 0,
  updated_at timestamptz not null default now(),
  unique (source_id, run_date)
);

insert into sources (id, type) values ('bytedance', 'api')
  on conflict (id) do nothing;
