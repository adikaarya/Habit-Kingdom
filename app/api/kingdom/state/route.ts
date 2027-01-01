import { NextResponse } from 'next/server';
import {
  addDays,
  computeCastleLevel,
  daysBetween,
  enumerateDatesRange,
  getCampaignStartDate,
  getLocalDateString,
  getLocalMonthString,
  getLogCompletedCount,
  getWeekStartDate,
  hydrateCampaignState,
} from '@/lib/dates';
import { findNextAvailableTile, isValidBuildSlot } from '@/lib/sideview-map';
import { STARTER_CAMPAIGNS } from '@/lib/starter-campaigns';
import { createClient } from '@/lib/supabase/server';
import type {
  Campaign,
  CouncilSummaryRow,
  DailyLog,
  Kingdom,
  KingdomStateResponse,
  Monument,
  RolloverSummary,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Belum masuk akun.' }, { status: 401 });
    }

    // 1. Fetch or create kingdom
    const { data: initialKingdom, error: kingdomError } = await supabase
      .from('kingdoms')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();
    let kingdomData = initialKingdom;

    if (kingdomError) {
      return NextResponse.json({ error: kingdomError.message }, { status: 500 });
    }

    const defaultTz = 'Asia/Jakarta';
    const initialToday = getLocalDateString(defaultTz);
    const initialMonth = getLocalMonthString(defaultTz);

    if (!kingdomData) {
      const { data: created, error: createError } = await supabase
        .from('kingdoms')
        .insert({
          user_id: user.id,
          kingdom_name: 'Kerajaan Nusantara',
          timezone: defaultTz,
          truce_tokens: 3,
          truce_reset_month: initialMonth,
          active_truce_date: null,
          last_rollover_date: initialToday,
        })
        .select('*')
        .single();

      if (createError || !created) {
        return NextResponse.json(
          { error: createError?.message ?? 'Gagal membuat kerajaan.' },
          { status: 500 }
        );
      }

      kingdomData = created;

      // Seed 3 cozy starter campaigns with non-overlapping isometric coordinates
      const starterRows = STARTER_CAMPAIGNS.map((tpl) => ({
        user_id: user.id,
        kingdom_id: created.id,
        habit_text: tpl.habit_text,
        counter_bad_habit: tpl.counter_bad_habit,
        archetype: tpl.archetype,
        lead_advisor: tpl.lead_advisor,
        lore_name: tpl.lore_name,
        lore_desc: tpl.lore_desc,
        visual_change_done: tpl.visual_change_done,
        visual_change_miss: tpl.visual_change_miss,
        progress_days: tpl.progress_days,
        target_days: tpl.target_days,
        status: 'active',
        started_at: initialToday,
        frequency_type: tpl.frequency_type,
        interval_days: tpl.interval_days,
        weekly_target: tpl.weekly_target,
        daily_target: tpl.daily_target,
        grid_x: tpl.grid_x,
        grid_y: tpl.grid_y,
        evolution_stages: tpl.evolution_stages,
        dialogue_pool: tpl.dialogue_pool,
      }));

      await supabase.from('campaigns').insert(starterRows);
    }

    let kingdom = kingdomData as Kingdom;
    const timezone = kingdom.timezone || 'Asia/Jakarta';
    const today = getLocalDateString(timezone);
    const currentMonth = getLocalMonthString(timezone);

    // 2. Monthly Truce reset (auto 3 tokens per month)
    const kingdomUpdates: Partial<Kingdom> = {};
    if (kingdom.truce_reset_month !== currentMonth) {
      kingdomUpdates.truce_tokens = 3;
      kingdomUpdates.truce_reset_month = currentMonth;
    }

    // 3. Fetch campaigns & monuments
    const [campaignsRes, monumentsEarlyRes] = await Promise.all([
      supabase
        .from('campaigns')
        .select('*')
        .eq('kingdom_id', kingdom.id)
        .neq('status', 'archived')
        .order('created_at', { ascending: true }),
      supabase
        .from('monuments')
        .select('*')
        .eq('kingdom_id', kingdom.id)
        .order('completed_date', { ascending: false }),
    ]);

    if (campaignsRes.error) {
      return NextResponse.json(
        { error: campaignsRes.error.message },
        { status: 500 }
      );
    }

    const campaigns = (campaignsRes.data ?? []) as Campaign[];
    const monuments = (monumentsEarlyRes.data ?? []) as Monument[];

    // 3b. Auto-migrate missing or legacy v1.2 (grid_x, grid_y) to v2.0 horizontal slots (grid_y = 0)
    for (const camp of campaigns) {
      if (camp.status === 'active' && !isValidBuildSlot(camp.grid_x, camp.grid_y)) {
        const freeTile = findNextAvailableTile(campaigns, monuments, null, camp.id);
        if (freeTile) {
          camp.grid_x = freeTile.gx;
          camp.grid_y = freeTile.gy;
          await supabase
            .from('campaigns')
            .update({ grid_x: freeTile.gx, grid_y: freeTile.gy })
            .eq('id', camp.id)
            .eq('user_id', user.id);
        }
      }
    }
    for (const mon of monuments) {
      if (mon.is_visible_on_map && !isValidBuildSlot(mon.grid_x, mon.grid_y)) {
        const freeTile = findNextAvailableTile(campaigns, monuments, null, mon.id);
        if (freeTile) {
          mon.grid_x = freeTile.gx;
          mon.grid_y = freeTile.gy;
          await supabase
            .from('monuments')
            .update({ grid_x: freeTile.gx, grid_y: freeTile.gy })
            .eq('id', mon.id)
            .eq('user_id', user.id);
        }
      }
    }

    let rolloverSummary: RolloverSummary | null = null;

    // 4. Frequency-aware & partial-point-aware Lazy Rollover
    if (kingdom.last_rollover_date < today) {
      const yesterday = addDays(today, -1);
      const skippedDates = enumerateDatesRange(
        kingdom.last_rollover_date,
        yesterday,
        60
      );
      const activeCampaigns = campaigns.filter((c) => c.status === 'active');

      if (skippedDates.length > 0 && activeCampaigns.length > 0) {
        const campaignIds = activeCampaigns.map((c) => c.id);
        const earliestQueryDate = addDays(skippedDates[0], -35);

        const { data: existingPastLogs } = await supabase
          .from('daily_logs')
          .select('campaign_id, log_date, status, completed_count')
          .in('campaign_id', campaignIds)
          .gte('log_date', earliestQueryDate)
          .lte('log_date', yesterday);

        const existingKeySet = new Set<string>();
        const logsByCampaignDate = new Map<
          string,
          { status: string; completed_count: number }
        >();
        for (const l of existingPastLogs ?? []) {
          const d = String(l.log_date).slice(0, 10);
          existingKeySet.add(`${l.campaign_id}:${d}`);
          logsByCampaignDate.set(`${l.campaign_id}:${d}`, {
            status: l.status,
            completed_count: getLogCompletedCount({
              status: l.status as DailyLog['status'],
              completed_count:
                typeof l.completed_count === 'number'
                  ? l.completed_count
                  : undefined,
            }),
          });
        }

        const logsToInsert: Array<{
          user_id: string;
          campaign_id: string;
          log_date: string;
          status: 'miss' | 'truce';
          delta_days: -1 | 0;
          completed_count: number;
        }> = [];

        let totalPenaltyApplied = 0;
        let affectedCampaigns = 0;
        let truceProtectedDays = 0;

        for (const camp of activeCampaigns) {
          const startedAt = getCampaignStartDate(camp, timezone);
          const freq = camp.frequency_type || 'daily';

          if (freq === 'daily') {
            const missedDates: string[] = [];

            for (const d of skippedDates) {
              if (d < startedAt) continue;
              const existing = logsByCampaignDate.get(`${camp.id}:${d}`);
              if (existing) {
                // Keep partial progress (e.g. 4/5) with ZERO penalty!
                if (existing.completed_count > 0 || existing.status === 'truce') {
                  continue;
                }
                continue;
              }

              if (kingdom.active_truce_date === d) {
                logsToInsert.push({
                  user_id: user.id,
                  campaign_id: camp.id,
                  log_date: d,
                  status: 'truce',
                  delta_days: 0,
                  completed_count: 0,
                });
                truceProtectedDays += 1;
              } else {
                // Only penalize -1 when completed_count = 0 (no log at all)
                missedDates.push(d);
              }
            }

            if (missedDates.length > 0) {
              const cappedPenalty = Math.min(3, missedDates.length);
              missedDates.forEach((d, idx) => {
                logsToInsert.push({
                  user_id: user.id,
                  campaign_id: camp.id,
                  log_date: d,
                  status: 'miss',
                  delta_days: idx < cappedPenalty ? -1 : 0,
                  completed_count: 0,
                });
              });

              const nextProgress = Math.max(0, camp.progress_days - cappedPenalty);
              const actualDrop = camp.progress_days - nextProgress;
              camp.progress_days = nextProgress;
              totalPenaltyApplied += actualDrop;
              affectedCampaigns += 1;

              await supabase
                .from('campaigns')
                .update({ progress_days: nextProgress })
                .eq('id', camp.id)
                .eq('user_id', user.id);
            }
          } else if (freq === 'every_n_days') {
            const interval = Math.max(1, camp.interval_days || 1);
            const firstIdx = Math.max(
              0,
              Math.floor(daysBetween(startedAt, skippedDates[0]) / interval)
            );
            const missedCycleEnds: string[] = [];

            for (let idx = firstIdx; idx < firstIdx + 60; idx++) {
              const cycleStart = addDays(startedAt, idx * interval);
              const cycleEnd = addDays(cycleStart, interval - 1);
              if (cycleEnd >= today) break;
              if (cycleEnd < kingdom.last_rollover_date) continue;

              const windowDates = enumerateDatesRange(
                cycleStart,
                cycleEnd,
                interval
              );
              const hasDoneOrTruce = windowDates.some((wd) => {
                const entry = logsByCampaignDate.get(`${camp.id}:${wd}`);
                return (
                  entry &&
                  (entry.completed_count > 0 ||
                    entry.status === 'done' ||
                    entry.status === 'truce')
                );
              });
              const truceInWindow =
                kingdom.active_truce_date !== null &&
                kingdom.active_truce_date >= cycleStart &&
                kingdom.active_truce_date <= cycleEnd;

              if (hasDoneOrTruce) continue;
              if (truceInWindow) {
                truceProtectedDays += 1;
                continue;
              }
              if (!existingKeySet.has(`${camp.id}:${cycleEnd}`)) {
                missedCycleEnds.push(cycleEnd);
              }
            }

            if (missedCycleEnds.length > 0) {
              const cappedPenalty = Math.min(3, missedCycleEnds.length);
              missedCycleEnds.forEach((d, idx) => {
                logsToInsert.push({
                  user_id: user.id,
                  campaign_id: camp.id,
                  log_date: d,
                  status: 'miss',
                  delta_days: idx < cappedPenalty ? -1 : 0,
                  completed_count: 0,
                });
              });
              const nextProgress = Math.max(0, camp.progress_days - cappedPenalty);
              const actualDrop = camp.progress_days - nextProgress;
              camp.progress_days = nextProgress;
              totalPenaltyApplied += actualDrop;
              affectedCampaigns += 1;

              await supabase
                .from('campaigns')
                .update({ progress_days: nextProgress })
                .eq('id', camp.id)
                .eq('user_id', user.id);
            }
          } else if (freq === 'weekly') {
            const weeklyTarget = Math.max(1, camp.weekly_target || 1);
            const startWeekMonday = getWeekStartDate(startedAt);
            let cursorMonday = getWeekStartDate(kingdom.last_rollover_date);
            if (cursorMonday < startWeekMonday) cursorMonday = startWeekMonday;
            const currentWeekMonday = getWeekStartDate(today);
            const missedWeekEnds: string[] = [];

            let guard = 0;
            while (cursorMonday < currentWeekMonday && guard < 12) {
              guard += 1;
              const weekEnd = addDays(cursorMonday, 6);
              if (weekEnd >= kingdom.last_rollover_date) {
                const weekDates = enumerateDatesRange(cursorMonday, weekEnd, 7);
                // Sum completed_count across Mon-Sun (supports >1x/day!)
                const doneCount = weekDates.reduce((sum, wd) => {
                  const entry = logsByCampaignDate.get(`${camp.id}:${wd}`);
                  return entry && entry.status === 'done'
                    ? sum + entry.completed_count
                    : sum;
                }, 0);
                const hasTruceLog = weekDates.some(
                  (wd) =>
                    logsByCampaignDate.get(`${camp.id}:${wd}`)?.status === 'truce'
                );
                const truceInWeek =
                  kingdom.active_truce_date !== null &&
                  kingdom.active_truce_date >= cursorMonday &&
                  kingdom.active_truce_date <= weekEnd;

                if (doneCount < weeklyTarget) {
                  if (hasTruceLog || truceInWeek) {
                    truceProtectedDays += 1;
                  } else if (!existingKeySet.has(`${camp.id}:${weekEnd}`)) {
                    missedWeekEnds.push(weekEnd);
                  }
                }
              }
              cursorMonday = addDays(cursorMonday, 7);
            }

            if (missedWeekEnds.length > 0) {
              const cappedPenalty = Math.min(3, missedWeekEnds.length);
              missedWeekEnds.forEach((d, idx) => {
                logsToInsert.push({
                  user_id: user.id,
                  campaign_id: camp.id,
                  log_date: d,
                  status: 'miss',
                  delta_days: idx < cappedPenalty ? -1 : 0,
                  completed_count: 0,
                });
              });
              const nextProgress = Math.max(0, camp.progress_days - cappedPenalty);
              const actualDrop = camp.progress_days - nextProgress;
              camp.progress_days = nextProgress;
              totalPenaltyApplied += actualDrop;
              affectedCampaigns += 1;

              await supabase
                .from('campaigns')
                .update({ progress_days: nextProgress })
                .eq('id', camp.id)
                .eq('user_id', user.id);
            }
          }
        }

        if (logsToInsert.length > 0) {
          await supabase.from('daily_logs').upsert(logsToInsert, {
            onConflict: 'campaign_id,log_date',
            ignoreDuplicates: true,
          });
        }

        if (affectedCampaigns > 0 || truceProtectedDays > 0) {
          rolloverSummary = {
            skippedDays: skippedDates.length,
            appliedPenaltyDays: totalPenaltyApplied,
            affectedCampaigns,
            truceProtectedDays,
          };
        }
      }

      kingdomUpdates.last_rollover_date = today;
    }

    if (Object.keys(kingdomUpdates).length > 0) {
      const { data: updatedKingdom } = await supabase
        .from('kingdoms')
        .update(kingdomUpdates)
        .eq('id', kingdom.id)
        .eq('user_id', user.id)
        .select('*')
        .single();
      if (updatedKingdom) {
        kingdom = updatedKingdom as Kingdom;
      }
    }

    // 5. Fetch cycle logs (35 days for hydration) and latest council summary
    const sevenDaysAgo = addDays(today, -6);
    const thirtyFiveDaysAgo = addDays(today, -35);

    const [cycleLogsRes, councilRes] = await Promise.all([
      supabase
        .from('daily_logs')
        .select('*')
        .eq('user_id', user.id)
        .gte('log_date', thirtyFiveDaysAgo)
        .lte('log_date', today)
        .order('log_date', { ascending: false }),
      supabase
        .from('council_summaries')
        .select('*')
        .eq('kingdom_id', kingdom.id)
        .order('week_start', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const cycleLogs = (cycleLogsRes.data ?? []) as DailyLog[];
    const todayLogs = cycleLogs.filter((l) => l.log_date.slice(0, 10) === today);
    const recentLogs = cycleLogs.filter(
      (l) => l.log_date.slice(0, 10) >= sevenDaysAgo
    );
    const latestCouncilSummary =
      (councilRes.data as CouncilSummaryRow | null) ?? null;

    const hydratedCampaigns = campaigns.map((camp) =>
      hydrateCampaignState(
        camp,
        cycleLogs.filter((l) => l.campaign_id === camp.id),
        today,
        timezone
      )
    );

    const payload: KingdomStateResponse = {
      kingdom,
      campaigns: hydratedCampaigns,
      todayLogs,
      recentLogs,
      monuments,
      latestCouncilSummary,
      today,
      castleLevel: computeCastleLevel(hydratedCampaigns, monuments),
      rolloverSummary,
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error('GET /api/kingdom/state failed:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memuat kerajaan.' },
      { status: 500 }
    );
  }
}
