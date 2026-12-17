-- TokenTrim initial schema
-- Stores persisted cost reports and daily AI intake spend for fail-closed cap enforcement.

create extension if not exists pgcrypto;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  workload_input jsonb not null,
  calculation_result jsonb not null,
  source text not null default 'manual' check (source in ('manual', 'ai_intake')),
  email_recipient text,
  email_sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists reports_created_at_idx
  on public.reports (created_at desc);

create table if not exists public.llm_intake_usage (
  id uuid primary key default gen_random_uuid(),
  usage_date date not null default ((now() at time zone 'utc')::date),
  model text not null,
  input_tokens integer not null check (input_tokens >= 0),
  output_tokens integer not null check (output_tokens >= 0),
  cost_usd numeric(10, 6) not null check (cost_usd >= 0),
  created_at timestamptz not null default now()
);

create index if not exists llm_intake_usage_date_idx
  on public.llm_intake_usage (usage_date);

create or replace function public.get_daily_llm_spend_usd(
  p_date date default ((now() at time zone 'utc')::date)
)
returns numeric
language sql
stable
as $$
  select coalesce(sum(cost_usd), 0)::numeric
  from public.llm_intake_usage
  where usage_date = p_date;
$$;

-- Lock down direct client access; all reads/writes go through server-side routes using service_role.
alter table public.reports enable row level security;
alter table public.llm_intake_usage enable row level security;
