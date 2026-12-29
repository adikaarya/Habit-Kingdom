import { NextResponse } from 'next/server';
import { addDays, getLocalDateString, getWeekStartDate } from '@/lib/dates';
import { generateWeeklyCouncil } from '@/lib/gemini';
import { createClient } from '@/lib/supabase/server';
import type { Campaign, DailyLog, Kingdom, Monument } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    let forceRefresh = false;
    try {
      const body = await request.json();
      forceRefresh = Boolean(body?.forceRefresh);
    } catch {
      // empty body is fine
    }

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
    const today = getLocalDateString(kingdom.timezone || 'Asia/Jakarta');
    const weekStart = getWeekStartDate(today);

    if (!forceRefresh) {
      const { data: cached } = await supabase
        .from('council_summaries')
        .select('*')
        .eq('kingdom_id', kingdom.id)
        .eq('week_start', weekStart)
        .maybeSingle();

      if (cached) {
        return NextResponse.json({ summary: cached, cached: true });
      }
    }

    const sevenDaysAgo = addDays(today, -6);
    const [campsRes, logsRes, monumentsRes] = await Promise.all([
      supabase
        .from('campaigns')
        .select('*')
        .eq('kingdom_id', kingdom.id)
        .neq('status', 'archived'),
      supabase
        .from('daily_logs')
        .select('*')
        .eq('user_id', user.id)
        .gte('log_date', sevenDaysAgo)
        .lte('log_date', today),
      supabase
        .from('monuments')
        .select('*')
        .eq('kingdom_id', kingdom.id),
    ]);

    const summaryJson = await generateWeeklyCouncil({
      kingdomName: kingdom.kingdom_name,
      campaigns: (campsRes.data ?? []) as Campaign[],
      recentLogs: (logsRes.data ?? []) as DailyLog[],
      monuments: (monumentsRes.data ?? []) as Monument[],
    });

    const { data: saved, error: saveError } = await supabase
      .from('council_summaries')
      .upsert(
        {
          user_id: user.id,
          kingdom_id: kingdom.id,
          week_start: weekStart,
          summary_json: summaryJson,
        },
        { onConflict: 'kingdom_id,week_start' }
      )
      .select('*')
      .single();

    if (saveError || !saved) {
      return NextResponse.json(
        { error: saveError?.message ?? 'Gagal menyimpan sidang dewan.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ summary: saved, cached: false });
  } catch (err) {
    console.error('POST /api/kingdom/council failed:', err);
    return NextResponse.json(
      { error: 'Gagal menyusun ringkasan Dewan Mingguan.' },
      { status: 500 }
    );
  }
}
