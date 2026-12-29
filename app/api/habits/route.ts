import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { AdvisorId, Archetype } from '@/lib/types';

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
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (kingdomError || !kingdom) {
      return NextResponse.json(
        { error: 'Kerajaan belum ditemukan.' },
        { status: 404 }
      );
    }

    const body = await request.json();
    const habitText =
      typeof body?.habitText === 'string' ? body.habitText.trim() : '';
    const rawTarget = Number(body?.targetDays);
    const targetDays: 30 | 60 | 90 =
      rawTarget === 60 ? 60 : rawTarget === 90 ? 90 : 30;
    const archetype: Archetype = VALID_ARCHETYPES.includes(body?.archetype)
      ? body.archetype
      : 'garden';
    const leadAdvisor: AdvisorId = VALID_ADVISORS.includes(body?.lead_advisor)
      ? body.lead_advisor
      : 'vizier';

    if (!habitText) {
      return NextResponse.json(
        { error: 'Teks kebiasaan wajib diisi.' },
        { status: 400 }
      );
    }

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
        lore_name:
          typeof body?.lore_name === 'string' && body.lore_name.trim()
            ? body.lore_name.trim()
            : 'Kampanye Nusantara',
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
        dialogue_pool:
          body?.dialogue_pool && typeof body.dialogue_pool === 'object'
            ? body.dialogue_pool
            : {},
      })
      .select('*')
      .single();

    if (insertError || !campaign) {
      return NextResponse.json(
        { error: insertError?.message ?? 'Gagal menyimpan kampanye.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    console.error('POST /api/habits failed:', err);
    return NextResponse.json(
      { error: 'Gagal membuat kampanye baru.' },
      { status: 500 }
    );
  }
}
