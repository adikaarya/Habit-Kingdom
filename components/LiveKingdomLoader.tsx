'use client';

import { useEffect, useState } from 'react';
import { Loader2, Crown } from 'lucide-react';
import type { KingdomStateResponse } from '@/lib/types';
import KingdomApp from './KingdomApp';

export default function LiveKingdomLoader({
  userEmail,
}: {
  userEmail?: string | null;
}) {
  const [state, setState] = useState<KingdomStateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch('/api/kingdom/state', { cache: 'no-store' });
        const data = await res.json();
        if (!res.ok) {
          if (!cancelled) setError(data?.error || 'Gagal memuat kerajaan.');
          return;
        }
        if (!cancelled) setState(data as KingdomStateResponse);
      } catch {
        if (!cancelled) setError('Tidak dapat terhubung ke server kerajaan.');
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center p-6 text-center">
        <div className="wood-card w-full rounded-2xl p-6">
          <p className="text-sm font-bold text-rose-800">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="wood-button mt-4 rounded-xl bg-[#b45309] px-4 py-2 text-xs font-bold text-white"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center p-6 text-center">
        <div className="wood-card flex w-full flex-col items-center rounded-2xl p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#7a5435] bg-[#5c3a21] text-amber-200">
            <Crown className="h-6 w-6" />
          </div>
          <Loader2 className="mt-4 h-5 w-5 animate-spin text-amber-700" />
          <p className="mt-2 text-sm font-bold text-[#332318]">
            Membuka gerbang kerajaan...
          </p>
          <p className="mt-1 text-xs text-[#70553c]">
            Dewan sedang memeriksa catatan harian Baginda.
          </p>
        </div>
      </div>
    );
  }

  return <KingdomApp mode="live" initialState={state} userEmail={userEmail} />;
}
