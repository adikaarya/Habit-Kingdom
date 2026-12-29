import { NextResponse } from 'next/server';
import {
  addDays,
  computeCastleLevel,
  enumerateDatesRange,
  getLocalDateString,
  getLocalMonthString,
} from '@/lib/dates';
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

      // Seed 3 cozy starter campaigns for brand-new users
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

    // 3. Fetch campaigns
    const { data: campaignRows, error: campaignsError } = await supabase
      .from('campaigns')
      .select('*')
      .eq('kingdom_id', kingdom.id)
      .neq('status', 'archived')
      .order('created_at', { ascending: true });

    if (campaignsError) {
      return NextResponse.json(
        { error: campaignsError.message },
        { status: 500 }
      );
    }

    const campaigns = (campaignRows ?? []) as Campaign[];
    let rolloverSummary: RolloverSummary | null = null;

    // 4. Lazy Daily Rollover (max -3 days penalty per absence)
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
        const { data: existingPastLogs } = await supabase
          .from('daily_logs')
          .select('campaign_id, log_date, status')
          .in('campaign_id', campaignIds)
          .gte('log_date', skippedDates[0])
          .lte('log_date', yesterday);

        const existingMap = new Set(
          (existingPastLogs ?? []).map((l) => `${l.campaign_id}:${l.log_date}`)
        );

        const logsToInsert: Array<{
          user_id: string;
          campaign_id: string;
          log_date: string;
          status: 'miss' | 'truce';
          delta_days: -1 | 0;
        }> = [];

        let totalPenaltyApplied = 0;
        let affectedCampaigns = 0;
        let truceProtectedDays = 0;

        for (const camp of activeCampaigns) {
          const createdLocalDate = camp.created_at
            ? getLocalDateString(timezone, new Date(camp.created_at))
            : skippedDates[0];

          const missedDates: string[] = [];

          for (const d of skippedDates) {
            if (d < createdLocalDate) continue;
            if (existingMap.has(`${camp.id}:${d}`)) continue;

            if (kingdom.active_truce_date === d) {
              logsToInsert.push({
                user_id: user.id,
                campaign_id: camp.id,
                log_date: d,
                status: 'truce',
                delta_days: 0,
              });
              truceProtectedDays += 1;
            } else {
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

        if (logsToInsert.length > 0) {
          await supabase
            .from('daily_logs')
            .upsert(logsToInsert, {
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

    // 5. Fetch todayLogs, recentLogs (last 7 days), monuments, and latest council summary
    const sevenDaysAgo = addDays(today, -6);

    const [todayRes, recentRes, monumentsRes, councilRes] = await Promise.all([
      supabase
        .from('daily_logs')
        .select('*')
        .eq('user_id', user.id)
        .eq('log_date', today),
      supabase
        .from('daily_logs')
        .select('*')
        .eq('user_id', user.id)
        .gte('log_date', sevenDaysAgo)
        .lte('log_date', today)
        .order('log_date', { ascending: false }),
      supabase
        .from('monuments')
        .select('*')
        .eq('kingdom_id', kingdom.id)
        .order('completed_date', { ascending: false }),
      supabase
        .from('council_summaries')
        .select('*')
        .eq('kingdom_id', kingdom.id)
        .order('week_start', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const monuments = (monumentsRes.data ?? []) as Monument[];
    const todayLogs = (todayRes.data ?? []) as DailyLog[];
    const recentLogs = (recentRes.data ?? []) as DailyLog[];
    const latestCouncilSummary =
      (councilRes.data as CouncilSummaryRow | null) ?? null;

    const payload: KingdomStateResponse = {
      kingdom,
      campaigns,
      todayLogs,
      recentLogs,
      monuments,
      latestCouncilSummary,
      today,
      castleLevel: computeCastleLevel(campaigns, monuments),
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
