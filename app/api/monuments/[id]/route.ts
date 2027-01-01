import { NextResponse } from 'next/server';
import { findNextAvailableTile, isTileAvailable } from '@/lib/sideview-map';
import { createClient } from '@/lib/supabase/server';
import type { Campaign, Monument } from '@/lib/types';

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
    const hasCoords =
      body?.grid_x !== undefined &&
      body?.grid_x !== null &&
      body?.grid_y !== undefined &&
      body?.grid_y !== null;

    const nextVisible =
      typeof body?.is_visible_on_map === 'boolean'
        ? body.is_visible_on_map
        : hasCoords
          ? true
          : !monument.is_visible_on_map;

    let patch: {
      is_visible_on_map: boolean;
      grid_x: number | null;
      grid_y: number | null;
      slot_id?: string | null;
    };

    if (!nextVisible) {
      // Bulldoze Monument (achievement stays permanent in Chronicle)
      patch = {
        is_visible_on_map: false,
        grid_x: null,
        grid_y: null,
        slot_id: null,
      };
    } else {
      const [activeCampsRes, allMonsRes] = await Promise.all([
        supabase
          .from('campaigns')
          .select('id, status, grid_x, grid_y')
          .eq('kingdom_id', monument.kingdom_id)
          .eq('status', 'active'),
        supabase
          .from('monuments')
          .select('*')
          .eq('kingdom_id', monument.kingdom_id),
      ]);

      const activeCamps = (activeCampsRes.data ?? []) as Pick<
        Campaign,
        'id' | 'status' | 'grid_x' | 'grid_y'
      >[];
      const allMonuments = (allMonsRes.data ?? []) as Monument[];

      if (hasCoords) {
        const gx = Number(body.grid_x);
        const gy = Number(body.grid_y);
        if (!isTileAvailable(gx, gy, activeCamps, allMonuments, monument.id)) {
          return NextResponse.json(
            {
              error:
                'Slot lahan tersebut sudah terisi atau tidak dapat dibangun. Pilih slot lahan kosong lain.',
            },
            { status: 409 }
          );
        }
        patch = {
          is_visible_on_map: true,
          grid_x: gx,
          grid_y: gy,
        };
      } else {
        const preferred =
          typeof monument.grid_x === 'number' && typeof monument.grid_y === 'number'
            ? { gx: monument.grid_x, gy: monument.grid_y }
            : null;
        const autoTile = findNextAvailableTile(
          activeCamps,
          allMonuments,
          preferred,
          monument.id
        );
        if (!autoTile) {
          return NextResponse.json(
            {
              error:
                'Tidak ada slot lahan kosong tersisa di peta. Pindahkan atau bongkar salah satu bangunan terlebih dahulu.',
            },
            { status: 409 }
          );
        }
        patch = {
          is_visible_on_map: true,
          grid_x: autoTile.gx,
          grid_y: autoTile.gy,
        };
      }
    }

    const { data: updated, error: updateError } = await supabase
      .from('monuments')
      .update(patch)
      .eq('id', monument.id)
      .eq('user_id', user.id)
      .select('*')
      .single();

    if (updateError) {
      if (updateError.code === '23505') {
        return NextResponse.json(
          { error: 'Petak tersebut baru saja terisi monumen lain.' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: updateError.message ?? 'Gagal memperbarui monumen.' },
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
      { error: 'Gagal mengatur monumen di peta.' },
      { status: 500 }
    );
  }
}
