import { NextResponse } from 'next/server';
import {
  computeCastleLevel,
  computeVisualStage,
  getCampaignCycleWindow,
  getCampaignStartDate,
  getLocalDateString,
  getLogCompletedCount,
  hydrateCampaignState,
} from '@/lib/dates';
import { createClient } from '@/lib/supabase/server';
import type { Campaign, DailyLog, Monument } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const requestedStatus = body?.status;

    if (requestedStatus !== 'done' && requestedStatus !== 'miss') {
      return NextResponse.json(
        { error: 'Status harus done atau miss.' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Belum masuk akun.' }, { status: 401 });
    }

    const { data: kingdom, error: kingdomError } = await supabase
      .from('kingdoms')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (kingdomError || !kingdom) {
      return NextResponse.json(
        { error: 'Kerajaan tidak ditemukan.' },
        { status: 404 }
      );
    }

    const timezone = kingdom.timezone || 'Asia/Jakarta';
    const today = getLocalDateString(timezone);

    const { data: campRow, error: campError } = await supabase
      .from('campaigns')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (campError || !campRow) {
      return NextResponse.json(
        { error: 'Kampanye tidak ditemukan.' },
        { status: 404 }
      );
    }

    const campaign = campRow as Campaign;
    if (campaign.status !== 'active') {
      return NextResponse.json(
        { error: 'Kampanye ini sudah selesai atau diarsipkan.' },
        { status: 409 }
      );
    }

    const frequencyType = campaign.frequency_type || 'daily';
    const dailyTarget = Math.min(10, Math.max(1, Number(campaign.daily_target) || 1));
    const weeklyTarget = Math.min(14, Math.max(1, Number(campaign.weekly_target) || 1));

    // Read existing today log & current cycle logs
    const cycleWindow = getCampaignCycleWindow(campaign, today, timezone);
    const [todayLogRes, cycleLogsRes] = await Promise.all([
      supabase
        .from('daily_logs')
        .select('*')
        .eq('campaign_id', campaign.id)
        .eq('log_date', today)
        .maybeSingle(),
      supabase
        .from('daily_logs')
        .select('*')
        .eq('campaign_id', campaign.id)
        .gte('log_date', cycleWindow.cycleStart)
        .lte('log_date', cycleWindow.cycleEnd),
    ]);

    const existingTodayLog = (todayLogRes.data as DailyLog | null) ?? null;
    const cycleLogs = (cycleLogsRes.data ?? []) as DailyLog[];
    const todayCount = existingTodayLog ? getLogCompletedCount(existingTodayLog) : 0;
    const cycleDoneCount = cycleLogs
      .filter((l) => l.status === 'done')
      .reduce((sum, l) => sum + getLogCompletedCount(l), 0);
    const cycleTarget =
      frequencyType === 'daily'
        ? dailyTarget
        : frequencyType === 'weekly'
          ? weeklyTarget
          : 1;

    const buildConflictResponse = (msg: string) =>
      NextResponse.json(
        {
          error: msg,
          alreadyLogged: true,
          todayStatus: existingTodayLog?.status ?? 'done',
          todayCount,
          cycleDoneCount,
          cycleTarget,
          progressDays: campaign.progress_days,
          visualStage: computeVisualStage(
            campaign.progress_days,
            campaign.target_days
          ),
          todayLog: existingTodayLog,
        },
        { status: 409 }
      );

    // Handle 'miss' (strictly blocked if any progress already logged today or cycle already completed)
    if (requestedStatus === 'miss') {
      if (existingTodayLog) {
        return buildConflictResponse('Sudah tercatat untuk hari ini.');
      }
      if (frequencyType === 'every_n_days' && cycleDoneCount >= 1) {
        return buildConflictResponse(
          'Siklus ini sudah tuntas. Tunggu jendela berikutnya.'
        );
      }
      if (frequencyType === 'weekly' && cycleDoneCount >= weeklyTarget) {
        return buildConflictResponse('Kuota minggu ini sudah terpenuhi.');
      }
    }

    // Handle 'done' with strict partial/multi-session quota checks
    if (requestedStatus === 'done') {
      if (existingTodayLog?.status === 'miss' || existingTodayLog?.status === 'truce') {
        return buildConflictResponse('Hari ini sudah terkunci.');
      }
      if (frequencyType === 'daily' && todayCount >= dailyTarget) {
        return buildConflictResponse(
          dailyTarget > 1
            ? `Kuota hari ini (${dailyTarget}/${dailyTarget}) sudah penuh.`
            : 'Sudah tercatat untuk hari ini.'
        );
      }
      if (frequencyType === 'every_n_days' && cycleDoneCount >= 1) {
        return buildConflictResponse(
          'Siklus ini sudah tuntas. Tunggu jendela berikutnya.'
        );
      }
      if (frequencyType === 'weekly' && cycleDoneCount >= weeklyTarget) {
        return buildConflictResponse(
          `Kuota minggu ini (${weeklyTarget}/${weeklyTarget}) sudah penuh.`
        );
      }
    }

    // Determine truce protection for 'miss'
    const isTruceActive = kingdom.active_truce_date === today;
    const finalStatus: DailyLog['status'] =
      requestedStatus === 'miss' && isTruceActive ? 'truce' : requestedStatus;
    const newDelta: -1 | 0 | 1 =
      finalStatus === 'done' ? 1 : finalStatus === 'miss' ? -1 : 0;

    let savedLog: DailyLog | null = null;

    if (!existingTodayLog) {
      // Strict INSERT so unique (campaign_id, log_date) guards concurrent first clicks
      const { data: insertedLog, error: logError } = await supabase
        .from('daily_logs')
        .insert({
          user_id: user.id,
          campaign_id: campaign.id,
          log_date: today,
          status: finalStatus,
          delta_days: newDelta,
          completed_count: finalStatus === 'done' ? 1 : 0,
        })
        .select('*')
        .single();

      if (logError) {
        if (logError.code === '23505') {
          return buildConflictResponse('Sudah tercatat untuk hari ini.');
        }
        return NextResponse.json(
          { error: logError.message ?? 'Gagal mencatat progres hari ini.' },
          { status: 500 }
        );
      }
      savedLog = insertedLog as DailyLog;
    } else {
      // Optimistic-lock atomic increment for multi-session daily (>1x/day) or weekly (>1x/day)
      const prevCount = todayCount;
      const prevDelta = Number(existingTodayLog.delta_days) || prevCount;
      const nextCount = prevCount + 1;
      const nextDelta = Math.min(14, prevDelta + 1);

      const { data: updatedLog, error: updateLogError } = await supabase
        .from('daily_logs')
        .update({
          completed_count: nextCount,
          delta_days: nextDelta,
        })
        .eq('id', existingTodayLog.id)
        .eq('user_id', user.id)
        .eq('completed_count', prevCount)
        .select('*')
        .maybeSingle();

      if (updateLogError) {
        return NextResponse.json(
          { error: updateLogError.message ?? 'Gagal menambah sesi hari ini.' },
          { status: 500 }
        );
      }
      if (!updatedLog) {
        return buildConflictResponse(
          'Sesi sedang diproses, silakan muat ulang status.'
        );
      }
      savedLog = updatedLog as DailyLog;
    }

    const prevStage = computeVisualStage(
      campaign.progress_days,
      campaign.target_days
    );
    const nextProgress = Math.max(
      0,
      Math.min(campaign.target_days, campaign.progress_days + newDelta)
    );
    const newStage = computeVisualStage(nextProgress, campaign.target_days);
    const completedNow = nextProgress >= campaign.target_days;
    const stageUp = newStage > prevStage && !completedNow;

    const campaignPatch: Partial<Campaign> = {
      progress_days: nextProgress,
      ...(completedNow
        ? {
            status: 'completed',
            completed_at: new Date().toISOString(),
          }
        : {}),
    };

    const { data: updatedCamp, error: updateError } = await supabase
      .from('campaigns')
      .update(campaignPatch)
      .eq('id', campaign.id)
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (updateError || !updatedCamp) {
      return NextResponse.json(
        { error: updateError?.message ?? 'Gagal memperbarui kampanye.' },
        { status: 500 }
      );
    }

    if (completedNow) {
      const hasCoords =
        typeof campaign.grid_x === 'number' && typeof campaign.grid_y === 'number';
      await supabase.from('monuments').upsert(
        {
          user_id: user.id,
          kingdom_id: kingdom.id,
          campaign_id: campaign.id,
          lore_name: campaign.lore_name,
          habit_text: campaign.habit_text,
          target_days: campaign.target_days,
          started_date: getCampaignStartDate(campaign, timezone),
          completed_date: today,
          grid_x: hasCoords ? campaign.grid_x : null,
          grid_y: hasCoords ? campaign.grid_y : null,
          archetype: campaign.archetype,
          evolution_stages: campaign.evolution_stages ?? [],
          is_visible_on_map: hasCoords,
        },
        { onConflict: 'campaign_id' }
      );
    }

    const [allCampsRes, monumentsRes] = await Promise.all([
      supabase
        .from('campaigns')
        .select('*')
        .eq('kingdom_id', kingdom.id)
        .neq('status', 'archived'),
      supabase
        .from('monuments')
        .select('*')
        .eq('kingdom_id', kingdom.id)
        .order('completed_date', { ascending: false }),
    ]);

    const monuments = (monumentsRes.data ?? []) as Monument[];
    const allCampaigns = (allCampsRes.data ?? []) as Campaign[];
    const variantIndex: 0 | 1 = nextProgress % 2 === 0 ? 0 : 1;

    const mergedLogs = [
      ...cycleLogs.filter((l) => l.id !== savedLog.id),
      savedLog,
    ];
    const hydratedCampaign = hydrateCampaignState(
      updatedCamp as Campaign,
      mergedLogs,
      today,
      timezone
    );

    return NextResponse.json({
      campaign: hydratedCampaign,
      todayLog: savedLog,
      monuments,
      completedNow,
      stageUp,
      prevStage,
      newStage,
      castleLevel: computeCastleLevel(allCampaigns, monuments),
      variantIndex,
    });
  } catch (err) {
    console.error('POST /api/habits/[id]/checkin failed:', err);
    return NextResponse.json(
      { error: 'Gagal memproses check-in.' },
      { status: 500 }
    );
  }
}
