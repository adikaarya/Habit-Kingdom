import Link from 'next/link';
import { Crown, Shield, Sparkles, Swords } from 'lucide-react';
import AuthForm from '@/components/AuthForm';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="mx-auto flex min-h-dvh max-w-4xl flex-col items-center justify-center px-4 py-8">
      <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-2 md:items-center">
        {/* Left: Kingdom Story */}
        <div className="space-y-4 text-center md:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-100/80 px-3 py-1 text-xs font-bold text-amber-900">
            <Crown className="h-3.5 w-3.5" />
            Kerajaan Habit
          </div>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-[#332318] sm:text-4xl">
            Bangun kerajaan dari kebiasaan kecil setiap hari.
          </h1>
          <p className="text-sm leading-relaxed text-[#624932]">
            Setiap kebiasaan menjadi kampanye 30, 60, atau 90 hari di dunia
            pixel art Nusantara yang hidup. Didampingi 4 penasihat Dewan
            Kerajaan tanpa rasa bersalah saat satu hari terlewat.
          </p>

          <div className="grid grid-cols-3 gap-2 pt-1 text-left">
            <div className="rounded-xl border border-[#e2d2b8] bg-[#fffaf0] p-2.5">
              <Swords className="h-4 w-4 text-amber-700" />
              <p className="mt-1 text-[11px] font-bold text-[#332318]">
                Anti-Burnout
              </p>
              <p className="text-[10px] text-[#70553c]">Terlewat hanya -1 hari</p>
            </div>
            <div className="rounded-xl border border-[#e2d2b8] bg-[#fffaf0] p-2.5">
              <Shield className="h-4 w-4 text-sky-700" />
              <p className="mt-1 text-[11px] font-bold text-[#332318]">
                Gencatan
              </p>
              <p className="text-[10px] text-[#70553c]">3 perisai tiap bulan</p>
            </div>
            <div className="rounded-xl border border-[#e2d2b8] bg-[#fffaf0] p-2.5">
              <Sparkles className="h-4 w-4 text-emerald-700" />
              <p className="mt-1 text-[11px] font-bold text-[#332318]">
                4 Penasihat
              </p>
              <p className="text-[10px] text-[#70553c]">Perspektif instan</p>
            </div>
          </div>
        </div>

        {/* Right: Auth Card */}
        <div className="wood-card rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-[#332318]">
            Masuk ke Istana
          </h2>
          <p className="mt-0.5 mb-4 text-xs text-[#70553c]">
            Progres kerajaan Baginda tersimpan aman di akun pribadi.
          </p>
          <AuthForm initialError={params.error} />
          <p className="mt-4 text-center text-[11px] text-[#8a6e51]">
            Ingin melihat peta hidup dulu?{' '}
            <Link href="/demo" className="font-bold text-[#5c3a21] underline">
              Buka Mode Demo
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
