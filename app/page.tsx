import Link from 'next/link';
import { Crown, Play, Shield, Sparkles, Swords } from 'lucide-react';
import AuthForm from '@/components/AuthForm';
import LiveKingdomLoader from '@/components/LiveKingdomLoader';
import { createClient, hasSupabaseEnv } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let user: { id: string; email?: string | null } | null = null;

  if (hasSupabaseEnv()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.auth.getUser();
      if (data?.user) {
        user = { id: data.user.id, email: data.user.email };
      }
    } catch {
      user = null;
    }
  }

  if (user) {
    return <LiveKingdomLoader userEmail={user.email} />;
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col items-center justify-center px-4 py-10">
      <div className="grid w-full grid-cols-1 gap-8 md:grid-cols-12 md:items-center">
        <div className="space-y-4 text-center md:col-span-7 md:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-100/90 px-3 py-1 text-xs font-bold text-amber-900">
            <Crown className="h-3.5 w-3.5" />
            Kerajaan Habit
          </div>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-[#332318] sm:text-5xl">
            Jadilah Raja di kerajaan kebiasaan Nusantara.
          </h1>
          <p className="text-sm leading-relaxed text-[#624932] sm:text-base">
            Ubah rutinitas harian menjadi kampanye 30, 60, atau 90 hari dalam
            peta pixel art yang hidup. Setiap progres memperkuat benteng,
            menyalakan menara, dan menumbuhkan monumen sejarah permanen.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 md:justify-start">
            <Link
              href="/demo"
              id="try-demo-cta"
              className="wood-button inline-flex items-center gap-2 rounded-xl border-2 border-amber-800 bg-[#b45309] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#994507]"
            >
              <Play className="h-4 w-4" />
              Coba Mode Demo Sekarang
            </Link>
            <div className="flex items-center gap-2">
              {['vizier', 'commander', 'ustad', 'scientist'].map((id) => (
                <img
                  key={id}
                  src={`/advisors/${id}.jpg`}
                  alt={`Potret penasihat ${id}`}
                  width={36}
                  height={36}
                  className="pixelated h-9 w-9 rounded-lg border-2 border-[#c9b08c] object-cover shadow-sm"
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-2 text-left">
            <div className="wood-card rounded-xl p-3">
              <Swords className="h-4 w-4 text-amber-700" />
              <p className="mt-1 text-xs font-bold text-[#332318]">
                Anti-Burnout
              </p>
              <p className="text-[11px] text-[#70553c]">
                Terlewat hanya -1, maks -3 saat absen
              </p>
            </div>
            <div className="wood-card rounded-xl p-3">
              <Shield className="h-4 w-4 text-sky-700" />
              <p className="mt-1 text-xs font-bold text-[#332318]">
                Gencatan
              </p>
              <p className="text-[11px] text-[#70553c]">
                Perisai biru 3x per bulan
              </p>
            </div>
            <div className="wood-card rounded-xl p-3">
              <Sparkles className="h-4 w-4 text-emerald-700" />
              <p className="mt-1 text-xs font-bold text-[#332318]">
                Dewan AI
              </p>
              <p className="text-[11px] text-[#70553c]">
                Gemini + 4 sudut pandang
              </p>
            </div>
          </div>
        </div>

        <div className="wood-card rounded-2xl p-5 sm:p-6 md:col-span-5">
          <h2 className="text-lg font-extrabold text-[#332318]">
            Masuk / Daftar
          </h2>
          <p className="mt-0.5 mb-4 text-xs text-[#70553c]">
            Masuk untuk menyimpan progres kerajaan ke Supabase.
          </p>
          <AuthForm />
        </div>
      </div>
    </div>
  );
}
