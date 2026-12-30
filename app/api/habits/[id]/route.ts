import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Belum masuk akun.' }, { status: 401 });
    }

    const { data: existing } = await supabase
      .from('campaigns')
      .select('id, grid_x, grid_y, lore_name, habit_text, archetype, lead_advisor, dialogue_pool')
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle();

    const { error } = await supabase
      .from('campaigns')
      .update({ status: 'archived', grid_x: null, grid_y: null })
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      id,
      previous: existing
        ? {
            grid_x: existing.grid_x,
            grid_y: existing.grid_y,
            lore_name: existing.lore_name,
            habit_text: existing.habit_text,
            archetype: existing.archetype,
            lead_advisor: existing.lead_advisor,
          }
        : null,
    });
  } catch (err) {
    console.error('DELETE /api/habits/[id] failed:', err);
    return NextResponse.json(
      { error: 'Gagal membongkar kampanye.' },
      { status: 500 }
    );
  }
}
