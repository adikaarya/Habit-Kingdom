-- Migrasi 002_v1_1_updates.sql
-- 1. Tambah dukungan tanggal mulai, 3 mode frekuensi, dan 10 stage evolusi di campaigns
alter table public.campaigns
  add column if not exists started_at date not null default (now() at time zone 'Asia/Jakarta')::date,
  add column if not exists frequency_type text not null default 'daily'
    check (frequency_type in ('daily', 'every_n_days', 'weekly')),
  add column if not exists interval_days integer not null default 1
    check (interval_days >= 1),
  add column if not exists weekly_target integer not null default 1
    check (weekly_target between 1 and 7),
  add column if not exists evolution_stages jsonb not null default '[]'::jsonb;

-- Backfill started_at untuk campaign lama berdasarkan created_at lokal Asia/Jakarta
update public.campaigns
  set started_at = (created_at at time zone 'Asia/Jakarta')::date
  where (created_at at time zone 'Asia/Jakarta')::date < started_at;

-- 2. Longgarkan check target_days agar fleksibel untuk target_points non-harian (4..365)
alter table public.campaigns
  drop constraint if exists campaigns_target_days_check;
alter table public.campaigns
  add constraint campaigns_target_days_check check (target_days >= 4 and target_days <= 365);

alter table public.monuments
  drop constraint if exists monuments_target_days_check;
alter table public.monuments
  add constraint monuments_target_days_check check (target_days >= 4 and target_days <= 365);

-- 3. Tambah dukungan slot eksklusif, tanggal mulai, dan toggle Hide/Show di monuments
alter table public.monuments
  add column if not exists started_date date,
  add column if not exists slot_id text,
  add column if not exists is_visible_on_map boolean not null default true;

-- Pastikan maksimal 1 monumen aktif per slot pada satu kerajaan
create unique index if not exists idx_monuments_unique_visible_slot
  on public.monuments (kingdom_id, slot_id)
  where is_visible_on_map = true and slot_id is not null;
