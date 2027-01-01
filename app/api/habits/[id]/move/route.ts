import { NextResponse } from 'next/server';
import { addDays, getLocalDateString, hydrateCampaignState } from '@/lib/dates';
import { isTileAvailable } from '@/lib/sideview-map';
import { createClient } from '@/lib/supabase/server';
import type { Campaign, DailyLog, Monument } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const gx = Number(body?.grid_x);
    const gy = Number(body?.grid_y);

    if (!Number.isInteger(gx) || !Number.isInteger(gy)) {
      return NextResponse.json(
        { error: 'Koordinat grid_x dan grid_y harus berupa bilangan bulat.' },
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
        { error: 'Hanya bangunan kampanye aktif yang dapat dipindahkan.' },
        { status: 409 }
      );
    }

    const [activeCampsRes, visibleMonsRes, kingdomRes] = await Promise.all([
      supabase
        .from('campaigns')
        .select('id, status, grid_x, grid_y')
        .eq('kingdom_id', campaign.kingdom_id)
        .eq('status', 'active'),
      supabase
        .from('monuments')
        .select('id, is_visible_on_map, grid_x, grid_y')
        .eq('kingdom_id', campaign.kingdom_id)
        .eq('is_visible_on_map', true),
      supabase
        .from('kingdoms')
        .select('timezone')
        .eq('id', campaign.kingdom_id)
        .single(),
    ]);

    const existingCamps = (activeCampsRes.data ?? []) as Pick<
      Campaign,
      'id' | 'status' | 'grid_x' | 'grid_y'
    >[];
    const existingMons = (visibleMonsRes.data ?? []) as Pick<
      Monument,
      'id' | 'is_visible_on_map' | 'grid_x' | 'grid_y'
    >[];

    if (!isTileAvailable(gx, gy, existingCamps, existingMons, campaign.id)) {
      return NextResponse.json(
        {
          error:
            'Slot lahan tujuan sudah terisi atau tidak dapat dibangun. Pilih slot lahan kosong lain.',
        },
        { status: 409 }
      );
    }

    const { data: updated, error: updateError } = await supabase
      .from('campaigns')
      .update({ grid_x: gx, grid_y: gy })
      .eq('id', campaign.id)
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (updateError) {
      if (updateError.code === '23505') {
        return NextResponse.json(
          { error: 'Petak tersebut baru saja ditempati bangunan lain.' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: updateError.message ?? 'Gagal memindahkan bangunan.' },
        { status: 500 }
      );
    }

    const timezone = kingdomRes.data?.timezone || 'Asia/Jakarta';
    const today = getLocalDateString(timezone);
    const thirtyFiveDaysAgo = addDays(today, -35);
    const { data: logs } = await supabase
      .from('daily_logs')
      .select('*')
      .eq('campaign_id', campaign.id)
      .gte('log_date', thirtyFiveDaysAgo)
      .lte('log_date', today);

    const hydrated = hydrateCampaignState(
      updated as Campaign,
      (logs ?? []) as DailyLog[],
      today,
      timezone
    );

    return NextResponse.json({ campaign: hydrated });
  } catch (err) {
    console.error('PATCH /api/habits/[id]/move failed:', err);
    return NextResponse.json(
      { error: 'Gagal memindahkan bangunan.' },
      { status: 500 }
    );
  }
}
