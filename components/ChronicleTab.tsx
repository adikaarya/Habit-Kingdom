'use client';

import { Eye, EyeOff, Landmark, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { formatShortIndonesianDate } from '@/lib/dates';
import { ADVISORS, ADVISOR_ORDER, MONUMENT_SLOTS } from '@/lib/types';
import type { CouncilSummaryRow, Monument } from '@/lib/types';

interface ChronicleTabProps {
  monuments: Monument[];
  latestCouncilSummary: CouncilSummaryRow | null;
  loadingCouncil: boolean;
  busyMonumentId?: string | null;
  onGenerateCouncil: (forceRefresh?: boolean) => void;
  onToggleMonumentVisibility: (monument: Monument) => void;
}

function getSlotLabel(slotId: string | null): string {
  if (!slotId) return 'Belum di slot';
  const idx = (MONUMENT_SLOTS as readonly string[]).indexOf(slotId);
  return idx >= 0 ? `Slot ${idx + 1}` : slotId;
}

export default function ChronicleTab({
  monuments,
  latestCouncilSummary,
  loadingCouncil,
  busyMonumentId = null,
  onGenerateCouncil,
  onToggleMonumentVisibility,
}: ChronicleTabProps) {
  const summary = latestCouncilSummary?.summary_json;
  const visibleCount = monuments.filter(
    (m) => m.is_visible_on_map && m.slot_id
  ).length;

  return (
    <div className="space-y-4">
      {/* Monumen Sejarah */}
      <section className="wood-card rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-amber-700" />
            <h2 className="text-sm font-extrabold text-[#332318]">
              Monumen Sejarah
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="rounded-full border border-[#d8c3a5] bg-[#f7efe0] px-2 py-0.5 text-[10px] font-bold text-[#5c3e26]">
              {visibleCount}/{MONUMENT_SLOTS.length} slot peta Distrik 1
            </span>
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
              Distrik 2 segera hadir
            </span>
          </div>
        </div>

        {monuments.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-[#d8c3a5] bg-[#faf4e8] p-3 text-xs leading-relaxed text-[#6f533a]">
            Belum ada monumen yang berdiri. Selesaikan satu kampanye hingga
            Stage 10 (100%) agar Monumen Abadi bersinar permanen di pelataran
            istana.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {monuments.map((m) => {
              const isVisible = Boolean(m.is_visible_on_map && m.slot_id);
              const dateRange = m.started_date
                ? `${formatShortIndonesianDate(m.started_date)} - ${formatShortIndonesianDate(m.completed_date)}`
                : formatShortIndonesianDate(m.completed_date);
              const isBusy = busyMonumentId === m.id;

              return (
                <div
                  key={m.id}
                  className={`rounded-xl border p-3 transition ${
                    isVisible
                      ? 'border-amber-200 bg-gradient-to-r from-[#fffaf0] to-[#fcf2da]'
                      : 'border-[#ddd0bc] bg-[#f6efe2]/75'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                        isVisible
                          ? 'border-amber-300 bg-amber-100 text-amber-800'
                          : 'border-[#cbbba2] bg-[#e9dfd0] text-[#7c6650]'
                      }`}
                    >
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-xs font-extrabold text-[#332318]">
                          {m.lore_name}
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                            isVisible
                              ? 'border border-emerald-300 bg-emerald-100 text-emerald-900'
                              : 'border border-[#cbbba2] bg-[#ebe2d3] text-[#6d5843]'
                          }`}
                        >
                          {isVisible
                            ? `Tampil di Peta · ${getSlotLabel(m.slot_id)}`
                            : 'Disembunyikan dari Peta'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#5e432c]">
                        {m.habit_text}
                      </p>
                      <p className="mt-1 text-[10px] font-semibold text-amber-800">
                        {dateRange} · {m.target_days} sesi tuntas
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#e5d5bc]/70 pt-2">
                    <span className="text-[10px] text-[#7c6148]">
                      Achievement tetap tersimpan permanen
                    </span>
                    <button
                      type="button"
                      id={`toggle-monument-${m.id}`}
                      disabled={isBusy}
                      onClick={() => onToggleMonumentVisibility(m)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-60 ${
                        isVisible
                          ? 'border-[#cfb695] bg-[#fffdf8] text-[#5e402a] hover:bg-[#efe0c6]'
                          : 'border-emerald-700 bg-[#2d6a4f] text-white hover:bg-[#245740]'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isVisible ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                      {isVisible
                        ? 'Sembunyikan di Peta'
                        : 'Tampilkan di Peta'}
                    </button>
                  </div>
                </div>
              );
            })}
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
