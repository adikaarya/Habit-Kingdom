import { NextResponse } from 'next/server';
import { allocateMonumentSlot } from '@/lib/dates';
import { createClient } from '@/lib/supabase/server';
import type { Monument } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Belum masuk akun.' }, { status: 401 });
    }

    const { data: monRow, error: monError } = await supabase
      .from('monuments')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (monError || !monRow) {
      return NextResponse.json(
        { error: 'Monumen tidak ditemukan.' },
        { status: 404 }
      );
    }

    const monument = monRow as Monument;
    const nextVisible =
      typeof body?.is_visible_on_map === 'boolean'
        ? body.is_visible_on_map
        : !monument.is_visible_on_map;

    let patch: { is_visible_on_map: boolean; slot_id: string | null };

    if (!nextVisible) {
      patch = {
        is_visible_on_map: false,
        slot_id: null,
      };
    } else {
      const { data: allRows } = await supabase
        .from('monuments')
        .select('*')
        .eq('kingdom_id', monument.kingdom_id);

      const allMonuments = (allRows ?? []) as Monument[];
      const preferredSlot =
        typeof body?.slot_id === 'string' ? body.slot_id : monument.slot_id;
      const assignedSlot = allocateMonumentSlot(
        allMonuments,
        preferredSlot,
        monument.id
      );

      if (!assignedSlot) {
        return NextResponse.json(
          {
            error:
              'Semua 3 slot Monumen di Distrik 1 sedang terisi. Sembunyikan salah satu monumen dulu agar tidak tumpang tindih.',
          },
          { status: 409 }
        );
      }

      patch = {
        is_visible_on_map: true,
        slot_id: assignedSlot,
      };
    }

    const { data: updated, error: updateError } = await supabase
      .from('monuments')
      .update(patch)
      .eq('id', monument.id)
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (updateError || !updated) {
      return NextResponse.json(
        { error: updateError?.message ?? 'Gagal memperbarui tampilan monumen.' },
        { status: 500 }
      );
    }

    const { data: freshMonuments } = await supabase
      .from('monuments')
      .select('*')
      .eq('kingdom_id', monument.kingdom_id)
      .order('completed_date', { ascending: false });

    return NextResponse.json({
      monument: updated as Monument,
      monuments: (freshMonuments ?? []) as Monument[],
    });
  } catch (err) {
    console.error('PATCH /api/monuments/[id] failed:', err);
    return NextResponse.json(
      { error: 'Gagal mengatur slot monumen.' },
      { status: 500 }
    );
  }
}
