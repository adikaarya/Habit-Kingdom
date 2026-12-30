-- Migrasi 003_v1_2_kairosoft_grid.sql
-- Upgrade Kerajaan Habit ke v1.2 (Kairosoft Isometric Edition)

-- 1. Dukungan multi-sesi harian (misal Sholat 5x/hari) & koordinat grid isometrik bebas di campaigns
alter table public.campaigns
  add column if not exists daily_target integer not null default 1
    check (daily_target between 1 and 10),
  add column if not exists grid_x integer,
  add column if not exists grid_y integer;

-- Longgarkan constraint target_days agar multi-sesi harian (misal 5x/hari x 90 hari = 450, maks 3650) aman
alter table public.campaigns
  drop constraint if exists campaigns_target_days_check;
alter table public.campaigns
  add constraint campaigns_target_days_check check (target_days >= 4 and target_days <= 3650);

-- Longgarkan constraint weekly_target agar target mingguan fleksibel (1..14)
alter table public.campaigns
  drop constraint if exists campaigns_weekly_target_check;
alter table public.campaigns
  add constraint campaigns_weekly_target_check check (weekly_target between 1 and 14);

-- 2. Dukungan counter sesi parsial per tanggal (misal 4/5 sholat hari ini) di daily_logs
alter table public.daily_logs
  add column if not exists completed_count integer not null default 1
    check (completed_count >= 0);

-- Normalisasi log lama non-done agar completed_count = 0
update public.daily_logs
  set completed_count = 0
  where status in ('miss', 'truce');

-- Longgarkan constraint delta_days agar akumulasi multi-sesi dalam sehari (misal +5 atau +14) valid
alter table public.daily_logs
  drop constraint if exists daily_logs_delta_days_check;
alter table public.daily_logs
  add constraint daily_logs_delta_days_check check (delta_days >= -1 and delta_days <= 14);

-- 3. Koordinat grid isometrik bebas, archetype, evolution_stages, dan status bulldoze/rebuild di monuments
alter table public.monuments
  add column if not exists grid_x integer,
  add column if not exists grid_y integer,
  add column if not exists archetype text default 'garden',
  add column if not exists evolution_stages jsonb not null default '[]'::jsonb;

alter table public.monuments
  drop constraint if exists monuments_target_days_check;
alter table public.monuments
  add constraint monuments_target_days_check check (target_days >= 4 and target_days <= 3650);

-- Backfill archetype & evolution_stages dari campaigns ke monuments yang sudah ada
update public.monuments m
  set archetype = coalesce(c.archetype, m.archetype, 'garden'),
      evolution_stages = case
        when m.evolution_stages = '[]'::jsonb then coalesce(c.evolution_stages, '[]'::jsonb)
        else m.evolution_stages
      end
  from public.campaigns c
  where m.campaign_id = c.id;

-- 4. Pastikan tidak ada 2 bangunan aktif atau 2 monumen tampil yang menempati petak (grid_x, grid_y) yang sama
create unique index if not exists idx_campaigns_unique_grid
  on public.campaigns (kingdom_id, grid_x, grid_y)
  where status = 'active' and grid_x is not null and grid_y is not null;

create unique index if not exists idx_monuments_unique_visible_grid
  on public.monuments (kingdom_id, grid_x, grid_y)
  where is_visible_on_map = true and grid_x is not null and grid_y is not null;

-- 5. Backfill koordinat (grid_x, grid_y) valid & tidak tumpang tindih untuk data eksisting
with candidate_slots(slot_ord, gx, gy) as (
  values
    (1, 5, 5),
    (2, 10, 5),
    (3, 5, 9),
    (4, 10, 10),
    (5, 13, 6),
    (6, 10, 3),
    (7, 5, 13),
    (8, 13, 10),
    (9, 4, 6),
    (10, 11, 5),
    (11, 6, 10),
    (12, 11, 9)
),
numbered_campaigns as (
  select
    c.id,
    c.kingdom_id,
    row_number() over (partition by c.kingdom_id order by c.created_at asc, c.id asc) as rn
  from public.campaigns c
  where c.status = 'active' and (c.grid_x is null or c.grid_y is null)
)
update public.campaigns c
  set grid_x = s.gx,
      grid_y = s.gy
  from numbered_campaigns nc
  join candidate_slots s on s.slot_ord = nc.rn
  where c.id = nc.id
    and not exists (
      select 1 from public.campaigns other
      where other.kingdom_id = nc.kingdom_id
        and other.status = 'active'
        and other.grid_x = s.gx
        and other.grid_y = s.gy
    );

with monument_slots(slot_ord, gx, gy) as (
  values
    (1, 9, 10),
    (2, 10, 3),
    (3, 6, 13),
    (4, 13, 8),
    (5, 4, 10),
    (6, 11, 13)
),
numbered_monuments as (
  select
    m.id,
    m.kingdom_id,
    row_number() over (partition by m.kingdom_id order by m.completed_date asc, m.id asc) as rn
  from public.monuments m
  where m.is_visible_on_map = true and (m.grid_x is null or m.grid_y is null)
)
update public.monuments m
  set grid_x = s.gx,
      grid_y = s.gy
  from numbered_monuments nm
  join monument_slots s on s.slot_ord = nm.rn
  where m.id = nm.id
    and not exists (
      select 1 from public.monuments other
      where other.kingdom_id = nm.kingdom_id
        and other.is_visible_on_map = true
        and other.grid_x = s.gx
        and other.grid_y = s.gy
    )
    and not exists (
      select 1 from public.campaigns c
      where c.kingdom_id = nm.kingdom_id
        and c.status = 'active'
        and c.grid_x = s.gx
        and c.grid_y = s.gy
    );
