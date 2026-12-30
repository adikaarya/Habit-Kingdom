import { NextResponse } from 'next/server';
import { interpretHabit } from '@/lib/gemini';
import { createClient } from '@/lib/supabase/server';
import type { FrequencyType } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_FREQUENCIES: FrequencyType[] = ['daily', 'every_n_days', 'weekly'];

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const habitText =
      typeof body?.habitText === 'string' ? body.habitText.trim() : '';

    const rawPoints = Number(body?.targetPoints ?? body?.targetDays);
    const targetPoints = Number.isFinite(rawPoints)
      ? Math.min(3650, Math.max(4, Math.round(rawPoints)))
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

    const interpretation = await interpretHabit({
      habitText,
      targetPoints,
      frequencyType,
      intervalDays,
      weeklyTarget,
      dailyTarget,
    });
    return NextResponse.json(interpretation);
  } catch (err) {
    console.error('POST /api/habits/interpret failed:', err);
    return NextResponse.json(
      { error: 'Gagal menafsirkan kebiasaan.' },
      { status: 500 }
    );
  }
}
