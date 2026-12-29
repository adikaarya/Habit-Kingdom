-- Kerajaan Habit - Initial Database Schema
-- 5 tables with strict RLS (auth.uid() = user_id) and performance indexes

-- Helper trigger for updated_at (SECURITY INVOKER, empty search_path)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. kingdoms
create table if not exists public.kingdoms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  kingdom_name text not null default 'Kerajaan Nusantara',
  timezone text not null default 'Asia/Jakarta',
  truce_tokens integer not null default 3 check (truce_tokens >= 0 and truce_tokens <= 3),
  truce_reset_month text not null default to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM'),
  active_truce_date date,
  last_rollover_date date not null default (now() at time zone 'Asia/Jakarta')::date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. campaigns
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kingdom_id uuid not null references public.kingdoms(id) on delete cascade,
  habit_text text not null,
  counter_bad_habit text,
  archetype text not null check (archetype in ('threat', 'fog', 'tower', 'garden', 'guild')),
  lead_advisor text not null check (lead_advisor in ('vizier', 'commander', 'ustad', 'scientist')),
  lore_name text not null,
  lore_desc text not null,
  visual_change_done text not null default 'Cahaya hangat menerangi sudut kerajaan.',
  visual_change_miss text not null default 'Bayangan keraguan sempat mendekati gerbang.',
  progress_days integer not null default 0 check (progress_days >= 0),
  target_days integer not null check (target_days in (30, 60, 90)),
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  dialogue_pool jsonb not null default '{}'::jsonb,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. daily_logs
create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  log_date date not null,
  status text not null check (status in ('done', 'miss', 'truce')),
  delta_days integer not null check (delta_days in (-1, 0, 1)),
  created_at timestamptz not null default now(),
  unique (campaign_id, log_date)
);

-- 4. monuments
create table if not exists public.monuments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kingdom_id uuid not null references public.kingdoms(id) on delete cascade,
  campaign_id uuid not null unique references public.campaigns(id) on delete cascade,
  lore_name text not null,
  habit_text text not null,
  target_days integer not null check (target_days in (30, 60, 90)),
  completed_date date not null,
  created_at timestamptz not null default now()
);

-- 5. council_summaries
create table if not exists public.council_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kingdom_id uuid not null references public.kingdoms(id) on delete cascade,
  week_start date not null,
  summary_json jsonb not null,
  created_at timestamptz not null default now(),
  unique (kingdom_id, week_start)
);

-- Performance indexes on foreign keys & RLS columns
create index if not exists campaigns_user_id_idx on public.campaigns (user_id);
create index if not exists campaigns_kingdom_id_status_idx on public.campaigns (kingdom_id, status);
create index if not exists daily_logs_user_id_log_date_idx on public.daily_logs (user_id, log_date);
create index if not exists daily_logs_campaign_id_idx on public.daily_logs (campaign_id);
create index if not exists monuments_user_id_idx on public.monuments (user_id);
create index if not exists monuments_kingdom_id_idx on public.monuments (kingdom_id);
create index if not exists council_summaries_user_id_idx on public.council_summaries (user_id);
create index if not exists council_summaries_kingdom_id_idx on public.council_summaries (kingdom_id);

-- Updated-at triggers
drop trigger if exists set_kingdoms_updated_at on public.kingdoms;
create trigger set_kingdoms_updated_at
  before update on public.kingdoms
  for each row execute function public.set_updated_at();

drop trigger if exists set_campaigns_updated_at on public.campaigns;
create trigger set_campaigns_updated_at
  before update on public.campaigns
  for each row execute function public.set_updated_at();

-- Enable Row Level Security on all tables
alter table public.kingdoms enable row level security;
alter table public.campaigns enable row level security;
alter table public.daily_logs enable row level security;
alter table public.monuments enable row level security;
alter table public.council_summaries enable row level security;

-- Grant Data API privileges to authenticated users (RLS still enforces ownership)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.kingdoms to authenticated;
grant select, insert, update, delete on public.campaigns to authenticated;
grant select, insert, update, delete on public.daily_logs to authenticated;
grant select, insert, update, delete on public.monuments to authenticated;
grant select, insert, update, delete on public.council_summaries to authenticated;

-- RLS policies: kingdoms
drop policy if exists kingdoms_select_own on public.kingdoms;
create policy kingdoms_select_own on public.kingdoms
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists kingdoms_insert_own on public.kingdoms;
create policy kingdoms_insert_own on public.kingdoms
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists kingdoms_update_own on public.kingdoms;
create policy kingdoms_update_own on public.kingdoms
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists kingdoms_delete_own on public.kingdoms;
create policy kingdoms_delete_own on public.kingdoms
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- RLS policies: campaigns
drop policy if exists campaigns_select_own on public.campaigns;
create policy campaigns_select_own on public.campaigns
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists campaigns_insert_own on public.campaigns;
create policy campaigns_insert_own on public.campaigns
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists campaigns_update_own on public.campaigns;
create policy campaigns_update_own on public.campaigns
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists campaigns_delete_own on public.campaigns;
create policy campaigns_delete_own on public.campaigns
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- RLS policies: daily_logs
drop policy if exists daily_logs_select_own on public.daily_logs;
create policy daily_logs_select_own on public.daily_logs
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists daily_logs_insert_own on public.daily_logs;
create policy daily_logs_insert_own on public.daily_logs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists daily_logs_update_own on public.daily_logs;
create policy daily_logs_update_own on public.daily_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists daily_logs_delete_own on public.daily_logs;
create policy daily_logs_delete_own on public.daily_logs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- RLS policies: monuments
drop policy if exists monuments_select_own on public.monuments;
create policy monuments_select_own on public.monuments
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists monuments_insert_own on public.monuments;
create policy monuments_insert_own on public.monuments
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists monuments_update_own on public.monuments;
create policy monuments_update_own on public.monuments
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists monuments_delete_own on public.monuments;
create policy monuments_delete_own on public.monuments
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- RLS policies: council_summaries
drop policy if exists council_summaries_select_own on public.council_summaries;
create policy council_summaries_select_own on public.council_summaries
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists council_summaries_insert_own on public.council_summaries;
create policy council_summaries_insert_own on public.council_summaries
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists council_summaries_update_own on public.council_summaries;
create policy council_summaries_update_own on public.council_summaries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists council_summaries_delete_own on public.council_summaries;
create policy council_summaries_delete_own on public.council_summaries
  for delete to authenticated
  using ((select auth.uid()) = user_id);
