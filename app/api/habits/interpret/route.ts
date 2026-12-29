import { NextResponse } from 'next/server';
import { interpretHabit } from '@/lib/gemini';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const habitText =
      typeof body?.habitText === 'string' ? body.habitText.trim() : '';
    const rawTarget = Number(body?.targetDays);
    const targetDays: 30 | 60 | 90 =
      rawTarget === 60 ? 60 : rawTarget === 90 ? 90 : 30;

    if (!habitText || habitText.length < 3) {
      return NextResponse.json(
        { error: 'Tulis kebiasaan minimal 3 karakter.' },
        { status: 400 }
      );
    }

    // Protect Gemini API quota in production so anonymous callers cannot burn credits
    if (process.env.GEMINI_API_KEY && process.env.NODE_ENV === 'production') {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json(
          { error: 'Silakan masuk terlebih dahulu untuk memakai penafsiran AI.' },
          { status: 401 }
        );
      }
    }

    const interpretation = await interpretHabit(habitText, targetDays);
    return NextResponse.json(interpretation);
  } catch (err) {
    console.error('POST /api/habits/interpret failed:', err);
    return NextResponse.json(
      { error: 'Gagal menafsirkan kebiasaan.' },
      { status: 500 }
    );
  }
}
