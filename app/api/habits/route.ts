import { NextResponse } from 'next/server';
import { getLocalDateString, hydrateCampaignState } from '@/lib/dates';
import { normalizeEvolutionStages } from '@/lib/gemini';
import { findNextAvailableTile, isTileAvailable } from '@/lib/sideview-map';
import { createClient } from '@/lib/supabase/server';
import type {
  AdvisorId,
  Archetype,
  Campaign,
  FrequencyType,
  Monument,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_ARCHETYPES: Archetype[] = [
  'threat',
  'fog',
  'tower',
  'garden',
  'guild',
];
const VALID_ADVISORS: AdvisorId[] = [
  'vizier',
  'commander',
  'ustad',
  'scientist',
];
const VALID_FREQUENCIES: FrequencyType[] = ['daily', 'every_n_days', 'weekly'];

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

    const { data: campaigns, error } = await supabase
      .from('campaigns')
      .select('*')
      .eq('user_id', user.id)
      .neq('status', 'archived')
      .order('created_at', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ campaigns: (campaigns ?? []) as Campaign[] });
  } catch (err) {
    console.error('GET /api/habits failed:', err);
    return NextResponse.json(
      { error: 'Gagal memuat daftar kampanye.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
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
      .select('id, timezone')
      .eq('user_id', user.id)
      .single();

    if (kingdomError || !kingdom) {
      return NextResponse.json(
        { error: 'Kerajaan belum ditemukan.' },
        { status: 404 }
      );
    }

    const timezone = kingdom.timezone || 'Asia/Jakarta';
    const today = getLocalDateString(timezone);

    const body = await request.json();
    const habitText =
      typeof body?.habitText === 'string' ? body.habitText.trim() : '';

    if (!habitText) {
      return NextResponse.json(
        { error: 'Teks kebiasaan wajib diisi.' },
        { status: 400 }
      );
    }

    const rawTarget = Number(body?.targetPoints ?? body?.targetDays);
    const targetDays = Number.isFinite(rawTarget)
      ? Math.min(3650, Math.max(4, Math.round(rawTarget)))
      : 30;

    const rawFreq = body?.frequencyType ?? body?.frequency_type;
    const frequencyType: FrequencyType = VALID_FREQUENCIES.includes(rawFreq)
      ? rawFreq
      : 'daily';

    const rawInterval = Number(body?.intervalDays ?? body?.interval_days);
    const intervalDays =
      frequencyType === 'every_n_days' && Number.isFinite(rawInterval)
        ? Math.min(30, Math.max(1, Math.round(rawInterval)))
        : 1;

    const rawWeekly = Number(body?.weeklyTarget ?? body?.weekly_target);
    const weeklyTarget =
      frequencyType === 'weekly' && Number.isFinite(rawWeekly)
        ? Math.min(14, Math.max(1, Math.round(rawWeekly)))
        : 1;

    const rawDaily = Number(body?.dailyTarget ?? body?.daily_target);
    const dailyTarget =
      frequencyType === 'daily' && Number.isFinite(rawDaily)
        ? Math.min(10, Math.max(1, Math.round(rawDaily)))
        : 1;

    const archetype: Archetype = VALID_ARCHETYPES.includes(body?.archetype)
      ? body.archetype
      : 'garden';
    const leadAdvisor: AdvisorId = VALID_ADVISORS.includes(body?.lead_advisor)
      ? body.lead_advisor
      : 'vizier';
    const loreName =
      typeof body?.lore_name === 'string' && body.lore_name.trim()
        ? body.lore_name.trim()
        : 'Kampanye Nusantara';

    // Validate isometric grid coordinates against active campaigns & visible monuments
    const [activeCampsRes, visibleMonsRes] = await Promise.all([
      supabase
        .from('campaigns')
        .select('id, status, grid_x, grid_y')
        .eq('kingdom_id', kingdom.id)
        .eq('status', 'active'),
      supabase
        .from('monuments')
        .select('id, is_visible_on_map, grid_x, grid_y')
        .eq('kingdom_id', kingdom.id)
        .eq('is_visible_on_map', true),
    ]);

    const existingCamps = (activeCampsRes.data ?? []) as Pick<
      Campaign,
      'id' | 'status' | 'grid_x' | 'grid_y'
    >[];
    const existingMons = (visibleMonsRes.data ?? []) as Pick<
      Monument,
      'id' | 'is_visible_on_map' | 'grid_x' | 'grid_y'
    >[];

    let gridX: number | null = null;
    let gridY: number | null = null;
    const hasExplicitCoords =
      body?.grid_x !== undefined &&
      body?.grid_x !== null &&
      body?.grid_y !== undefined &&
      body?.grid_y !== null;

    if (hasExplicitCoords) {
      const rx = Number(body.grid_x);
      const ry = Number(body.grid_y);
      if (!isTileAvailable(rx, ry, existingCamps, existingMons)) {
        return NextResponse.json(
          {
            error:
              'Slot lahan yang dipilih sudah terisi atau tidak dapat dibangun. Pilih slot lahan kosong lain.',
          },
          { status: 409 }
        );
      }
      gridX = rx;
      gridY = ry;
    } else {
      const autoTile = findNextAvailableTile(existingCamps, existingMons);
      if (autoTile) {
        gridX = autoTile.gx;
        gridY = autoTile.gy;
      }
    }

    const evolutionStages = normalizeEvolutionStages(
      body?.evolution_stages,
      archetype,
      loreName
    );

    const { data: campaign, error: insertError } = await supabase
      .from('campaigns')
      .insert({
        user_id: user.id,
        kingdom_id: kingdom.id,
        habit_text: habitText,
        counter_bad_habit:
          typeof body?.counter_bad_habit === 'string'
            ? body.counter_bad_habit.trim() || null
            : null,
        archetype,
        lead_advisor: leadAdvisor,
        lore_name: loreName,
        lore_desc:
          typeof body?.lore_desc === 'string'
            ? body.lore_desc.trim()
            : 'Kebiasaan baik baru yang memperkuat kerajaan.',
        visual_change_done:
          typeof body?.visual_change_done === 'string'
            ? body.visual_change_done.trim()
            : 'Cahaya hangat menerangi sudut kerajaan.',
        visual_change_miss:
          typeof body?.visual_change_miss === 'string'
            ? body.visual_change_miss.trim()
            : 'Bayangan tipis sempat mendekati kerajaan.',
        progress_days: 0,
        target_days: targetDays,
        status: 'active',
        started_at: today,
        frequency_type: frequencyType,
        interval_days: intervalDays,
        weekly_target: weeklyTarget,
        daily_target: dailyTarget,
        grid_x: gridX,
        grid_y: gridY,
        evolution_stages: evolutionStages,
        dialogue_pool:
          body?.dialogue_pool && typeof body.dialogue_pool === 'object'
            ? body.dialogue_pool
            : {},
      })
      .select('*')
      .single();

    if (insertError) {
      if (insertError.code === '23505') {
        return NextResponse.json(
          { error: 'Petak tersebut baru saja terisi bangunan lain.' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: insertError.message ?? 'Gagal menyimpan kampanye.' },
        { status: 500 }
      );
    }

    if (!campaign) {
      return NextResponse.json(
        { error: 'Gagal menyimpan kampanye.' },
        { status: 500 }
      );
    }

    const hydrated = hydrateCampaignState(
      campaign as Campaign,
      [],
      today,
      timezone
    );

    return NextResponse.json({ campaign: hydrated }, { status: 201 });
  } catch (err) {
    console.error('POST /api/habits failed:', err);
    return NextResponse.json(
      { error: 'Gagal membuat kampanye baru.' },
      { status: 500 }
    );
  }
}
