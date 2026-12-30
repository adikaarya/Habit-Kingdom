import { NextResponse } from 'next/server';
import {
  addDays,
  getLocalDateString,
  getLocalMonthString,
  hydrateCampaignState,
} from '@/lib/dates';
import { createClient } from '@/lib/supabase/server';
import type { Campaign, DailyLog, Kingdom } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Belum masuk akun.' }, { status: 401 });
    }

    const { data: kingdomRow, error: kingdomError } = await supabase
      .from('kingdoms')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (kingdomError || !kingdomRow) {
      return NextResponse.json(
        { error: 'Kerajaan tidak ditemukan.' },
        { status: 404 }
      );
    }

    const kingdom = kingdomRow as Kingdom;
    const timezone = kingdom.timezone || 'Asia/Jakarta';
    const today = getLocalDateString(timezone);
    const currentMonth = getLocalMonthString(timezone);

    let tokens = kingdom.truce_tokens;
    let resetMonth = kingdom.truce_reset_month;
    if (resetMonth !== currentMonth) {
      tokens = 3;
      resetMonth = currentMonth;
    }

    if (kingdom.active_truce_date === today) {
      return NextResponse.json(
        { error: 'Gencatan Senjata sudah aktif hari ini.' },
        { status: 409 }
      );
    }

    if (tokens <= 0) {
      return NextResponse.json(
        { error: 'Token Gencatan bulan ini sudah habis. Akan terisi lagi bulan depan.' },
        { status: 400 }
      );
    }

    const { data: updatedKingdom, error: updateKingdomError } = await supabase
      .from('kingdoms')
      .update({
        truce_tokens: tokens - 1,
        truce_reset_month: resetMonth,
        active_truce_date: today,
      })
      .eq('id', kingdom.id)
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (updateKingdomError || !updatedKingdom) {
      return NextResponse.json(
        { error: updateKingdomError?.message ?? 'Gagal mengaktifkan Gencatan.' },
        { status: 500 }
      );
    }

    // Protect all active campaigns without a 'done' log today
    const { data: campRows } = await supabase
      .from('campaigns')
      .select('*')
      .eq('kingdom_id', kingdom.id)
      .eq('status', 'active');

    const activeCampaigns = (campRows ?? []) as Campaign[];
    const { data: todayLogRows } = await supabase
      .from('daily_logs')
      .select('*')
      .eq('user_id', user.id)
      .eq('log_date', today);

    const logByCampaign = new Map<string, DailyLog>(
      ((todayLogRows ?? []) as DailyLog[]).map((l) => [l.campaign_id, l])
    );

    for (const camp of activeCampaigns) {
      const existing = logByCampaign.get(camp.id);
      if (existing?.status === 'done') continue;

      // Refund +1 if user accidentally clicked 'miss' earlier today
      if (existing?.status === 'miss' && existing.delta_days === -1) {
        const refunded = Math.min(camp.target_days, camp.progress_days + 1);
        camp.progress_days = refunded;
        await supabase
          .from('campaigns')
          .update({ progress_days: refunded })
          .eq('id', camp.id)
          .eq('user_id', user.id);
      }

      await supabase.from('daily_logs').upsert(
        {
          user_id: user.id,
          campaign_id: camp.id,
          log_date: today,
          status: 'truce',
          delta_days: 0,
          completed_count: 0,
        },
        { onConflict: 'campaign_id,log_date' }
      );
    }

    const thirtyFiveDaysAgo = addDays(today, -35);
    const [freshCampsRes, cycleLogsRes] = await Promise.all([
      supabase
        .from('campaigns')
        .select('*')
        .eq('kingdom_id', kingdom.id)
        .neq('status', 'archived')
        .order('created_at', { ascending: true }),
      supabase
        .from('daily_logs')
        .select('*')
        .eq('user_id', user.id)
        .gte('log_date', thirtyFiveDaysAgo)
        .lte('log_date', today),
    ]);

    const cycleLogs = (cycleLogsRes.data ?? []) as DailyLog[];
    const todayLogs = cycleLogs.filter((l) => l.log_date.slice(0, 10) === today);
    const freshCampaigns = ((freshCampsRes.data ?? []) as Campaign[]).map((c) =>
      hydrateCampaignState(
        c,
        cycleLogs.filter((l) => l.campaign_id === c.id),
        today,
        timezone
      )
    );

    return NextResponse.json({
      kingdom: updatedKingdom as Kingdom,
      campaigns: freshCampaigns,
      todayLogs,
    });
  } catch (err) {
    console.error('POST /api/kingdom/truce failed:', err);
    return NextResponse.json(
      { error: 'Gagal mengaktifkan Gencatan Senjata.' },
      { status: 500 }
    );
  }
}
