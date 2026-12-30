import { NextResponse } from 'next/server';
import {
  allocateMonumentSlot,
  computeCastleLevel,
  computeVisualStage,
  getCampaignCycleWindow,
  getCampaignStartDate,
  getLocalDateString,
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

    // Layer 2a: STRICT idempotency check for todayLocal
    const { data: existingTodayLog } = await supabase
      .from('daily_logs')
      .select('*')
      .eq('campaign_id', campaign.id)
      .eq('log_date', today)
      .maybeSingle();

    if (existingTodayLog) {
      return NextResponse.json(
        {
          error: 'Sudah tercatat untuk hari ini.',
          alreadyLogged: true,
          todayStatus: existingTodayLog.status,
          progressDays: campaign.progress_days,
          visualStage: computeVisualStage(
            campaign.progress_days,
            campaign.target_days
          ),
          todayLog: existingTodayLog as DailyLog,
        },
        { status: 409 }
      );
    }

    // Layer 2b: STRICT cycle-level check for every_n_days and weekly modes
    const cycleWindow = getCampaignCycleWindow(campaign, today, timezone);
    const { data: cycleLogRows } = await supabase
      .from('daily_logs')
      .select('*')
      .eq('campaign_id', campaign.id)
      .gte('log_date', cycleWindow.cycleStart)
      .lte('log_date', cycleWindow.cycleEnd);

    const cycleLogs = (cycleLogRows ?? []) as DailyLog[];
    const cycleDoneCount = cycleLogs.filter((l) => l.status === 'done').length;

    if (campaign.frequency_type === 'every_n_days' && cycleDoneCount >= 1) {
      return NextResponse.json(
        {
          error: 'Siklus ini sudah tuntas. Tunggu jendela berikutnya.',
          alreadyLogged: true,
          cycleCompleted: true,
          progressDays: campaign.progress_days,
          visualStage: computeVisualStage(
            campaign.progress_days,
            campaign.target_days
          ),
        },
        { status: 409 }
      );
    }

    if (
      campaign.frequency_type === 'weekly' &&
      requestedStatus === 'done' &&
      cycleDoneCount >= Math.max(1, campaign.weekly_target || 1)
    ) {
      return NextResponse.json(
        {
          error: 'Kuota minggu ini sudah terpenuhi.',
          alreadyLogged: true,
          cycleCompleted: true,
          progressDays: campaign.progress_days,
          visualStage: computeVisualStage(
            campaign.progress_days,
            campaign.target_days
          ),
        },
        { status: 409 }
      );
    }

    // Respect active Truce Shield for today (no -1 penalty)
    const isTruceActive = kingdom.active_truce_date === today;
    const finalStatus: DailyLog['status'] =
      requestedStatus === 'miss' && isTruceActive ? 'truce' : requestedStatus;
    const newDelta: -1 | 0 | 1 =
      finalStatus === 'done' ? 1 : finalStatus === 'miss' ? -1 : 0;

    // Layer 1 + 2c: INSERT (not upsert!) so unique (campaign_id, log_date) blocks race conditions
    const { data: savedLog, error: logError } = await supabase
      .from('daily_logs')
      .insert({
        user_id: user.id,
        campaign_id: campaign.id,
        log_date: today,
        status: finalStatus,
        delta_days: newDelta,
      })
      .select('*')
      .single();

    if (logError) {
      if (logError.code === '23505') {
        return NextResponse.json(
          {
            error: 'Sudah tercatat untuk hari ini.',
            alreadyLogged: true,
            progressDays: campaign.progress_days,
            visualStage: computeVisualStage(
              campaign.progress_days,
              campaign.target_days
            ),
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: logError.message ?? 'Gagal mencatat progres hari ini.' },
        { status: 500 }
      );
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
      const { data: existingMonumentsRows } = await supabase
        .from('monuments')
        .select('*')
        .eq('kingdom_id', kingdom.id);

      const existingMonuments = (existingMonumentsRows ?? []) as Monument[];
      const freeSlot = allocateMonumentSlot(existingMonuments);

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
          slot_id: freeSlot,
          is_visible_on_map: Boolean(freeSlot),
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

    const hydratedCampaign = hydrateCampaignState(
      updatedCamp as Campaign,
      [...cycleLogs, savedLog as DailyLog],
      today,
      timezone
    );

    return NextResponse.json({
      campaign: hydratedCampaign,
      todayLog: savedLog as DailyLog,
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
