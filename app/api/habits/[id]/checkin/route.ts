import { NextResponse } from 'next/server';
import { computeCastleLevel, getLocalDateString } from '@/lib/dates';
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

    const today = getLocalDateString(kingdom.timezone || 'Asia/Jakarta');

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

    // Respect active Truce Shield for today (no -1 penalty)
    const isTruceActive = kingdom.active_truce_date === today;
    const finalStatus: DailyLog['status'] =
      requestedStatus === 'miss' && isTruceActive ? 'truce' : requestedStatus;
    const newDelta: -1 | 0 | 1 =
      finalStatus === 'done' ? 1 : finalStatus === 'miss' ? -1 : 0;

    // Check existing log today for idempotent delta recalculation
    const { data: existingLog } = await supabase
      .from('daily_logs')
      .select('*')
      .eq('campaign_id', campaign.id)
      .eq('log_date', today)
      .maybeSingle();

    const oldDelta = (existingLog?.delta_days ?? 0) as -1 | 0 | 1;
    const deltaDiff = newDelta - oldDelta;
    const nextProgress = Math.max(
      0,
      Math.min(campaign.target_days, campaign.progress_days + deltaDiff)
    );

    const { data: savedLog, error: logError } = await supabase
      .from('daily_logs')
      .upsert(
        {
          user_id: user.id,
          campaign_id: campaign.id,
          log_date: today,
          status: finalStatus,
          delta_days: newDelta,
        },
        { onConflict: 'campaign_id,log_date' }
      )
      .select('*')
      .single();

    if (logError || !savedLog) {
      return NextResponse.json(
        { error: logError?.message ?? 'Gagal mencatat progres hari ini.' },
        { status: 500 }
      );
    }

    const completedNow = nextProgress >= campaign.target_days;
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
      await supabase.from('monuments').upsert(
        {
          user_id: user.id,
          kingdom_id: kingdom.id,
          campaign_id: campaign.id,
          lore_name: campaign.lore_name,
          habit_text: campaign.habit_text,
          target_days: campaign.target_days,
          completed_date: today,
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

    return NextResponse.json({
      campaign: updatedCamp as Campaign,
      todayLog: savedLog as DailyLog,
      monuments,
      completedNow,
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
