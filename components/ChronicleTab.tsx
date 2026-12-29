'use client';

import { Landmark, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { formatIndonesianDate } from '@/lib/dates';
import { ADVISORS, ADVISOR_ORDER } from '@/lib/types';
import type { CouncilSummaryRow, Monument } from '@/lib/types';

interface ChronicleTabProps {
  monuments: Monument[];
  latestCouncilSummary: CouncilSummaryRow | null;
  loadingCouncil: boolean;
  onGenerateCouncil: (forceRefresh?: boolean) => void;
}

export default function ChronicleTab({
  monuments,
  latestCouncilSummary,
  loadingCouncil,
  onGenerateCouncil,
}: ChronicleTabProps) {
  const summary = latestCouncilSummary?.summary_json;

  return (
    <div className="space-y-4">
      {/* Monumen Sejarah */}
      <section className="wood-card rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-amber-700" />
            <h2 className="text-sm font-extrabold text-[#332318]">
              Monumen Sejarah
            </h2>
          </div>
          <span className="font-pixel rounded-md bg-amber-100 px-2 py-0.5 text-[10px] text-amber-900">
            {monuments.length}
          </span>
        </div>

        {monuments.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-[#d8c3a5] bg-[#faf4e8] p-3 text-xs leading-relaxed text-[#6f533a]">
            Belum ada monumen yang berdiri. Selesaikan satu kampanye 30, 60,
            atau 90 hari agar monumen emas muncul permanen di pelataran istana.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {monuments.map((m) => (
              <div
                key={m.id}
                className="flex items-start gap-3 rounded-xl border border-amber-200 bg-gradient-to-r from-[#fffaf0] to-[#fcf2da] p-3"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-amber-100 text-amber-800">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-extrabold text-[#332318]">
                    {m.lore_name}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[#5e432c]">
                    {m.habit_text}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-amber-800">
                    {m.target_days} hari tuntas ·{' '}
                    {formatIndonesianDate(m.completed_date)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sidang Dewan Mingguan */}
      <section className="wood-card rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#332318]">
              Sidang Dewan Mingguan
            </h2>
            <p className="text-[11px] text-[#70553c]">
              Rangkuman 7 hari terakhir dari 4 sudut pandang penasihat.
            </p>
          </div>
          <button
            type="button"
            id="generate-council-btn"
            disabled={loadingCouncil}
            onClick={() => onGenerateCouncil(Boolean(summary))}
            className="wood-button inline-flex items-center gap-1.5 rounded-xl border border-amber-800 bg-[#b45309] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#994507] disabled:opacity-60"
          >
            {loadingCouncil ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {summary ? 'Perbarui' : 'Buka Sidang'}
          </button>
        </div>

        {!summary ? (
          <p className="mt-3 rounded-xl border border-dashed border-[#d8c3a5] bg-[#faf4e8] p-3 text-xs leading-relaxed text-[#6f533a]">
            Ketuk &ldquo;Buka Sidang&rdquo; untuk mendengar evaluasi mingguan
            dari Penasihat Aldric, Panglima Bram, Ustad Hasan, dan Ilmuwan Arka.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="rounded-xl border border-amber-200 bg-[#fffaf0] p-3">
              <p className="text-xs font-extrabold text-[#332318]">
                {summary.headline}
              </p>
              <p className="mt-1 text-[11px] text-[#5e432c]">
                Fokus pekan depan: {summary.focus_recommendation}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold">
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-900">
                  {summary.stats.done} Selesai
                </span>
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-rose-900">
                  {summary.stats.miss} Terlewat
                </span>
                <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-900">
                  {summary.stats.truce} Gencatan
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {ADVISOR_ORDER.map((id) => {
                const meta = ADVISORS[id];
                return (
                  <div
                    key={id}
                    className="rounded-xl border border-[#e3d3bc] bg-[#faf4e8] p-2.5"
                  >
                    <p className="text-[11px] font-extrabold text-[#332318]">
                      {meta.name}{' '}
                      <span className="font-normal text-[#7a5d42]">
                        ({meta.domain})
                      </span>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#463121]">
                      {summary.perspectives[id]}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
