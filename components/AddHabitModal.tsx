'use client';

import { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Loader2,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import { buildFallbackInterpretation } from '@/lib/fallback-interpret';
import { ADVISORS, ARCHETYPE_META } from '@/lib/types';
import type { FrequencyType, HabitInterpretation } from '@/lib/types';

export interface CreateHabitConfirmPayload {
  habitText: string;
  targetDays: number;
  frequencyType: FrequencyType;
  intervalDays: number;
  weeklyTarget: number;
  dailyTarget: number;
  interpretation: HabitInterpretation;
}

interface AddHabitModalProps {
  open: boolean;
  mode?: 'live' | 'demo';
  onClose: () => void;
  onConfirm: (payload: CreateHabitConfirmPayload) => void | Promise<void>;
}

const EXAMPLES = [
  'Sholat 5 waktu tepat waktu',
  'Tidur sebelum jam 21.00',
  'Nabung harian untuk masa depan',
  'Olahraga 3x seminggu',
];

const DAILY_DURATION_PRESETS = [30, 60, 90];
const DAILY_TARGET_PRESETS = [1, 2, 3, 5];
const INTERVAL_PRESETS = [10, 20, 30];
const WEEKLY_PRESETS = [12, 24, 36];

export default function AddHabitModal({
  open,
  mode = 'live',
  onClose,
  onConfirm,
}: AddHabitModalProps) {
  const [habitText, setHabitText] = useState('');
  const [frequencyType, setFrequencyType] = useState<FrequencyType>('daily');
  const [dailyTarget, setDailyTarget] = useState(1);
  const [durationDays, setDurationDays] = useState(30);
  const [intervalDays, setIntervalDays] = useState(3);
  const [weeklyTarget, setWeeklyTarget] = useState(3);
  const [targetSessions, setTargetSessions] = useState(12);
  const [showAllStages, setShowAllStages] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<HabitInterpretation | null>(null);

  if (!open) return null;

  const clampedDaily = Math.min(10, Math.max(1, Math.round(dailyTarget || 1)));
  const clampedDuration = Math.min(365, Math.max(4, Math.round(durationDays || 30)));
  const clampedWeekly = Math.min(14, Math.max(1, Math.round(weeklyTarget || 1)));
  const computedTargetPoints =
    frequencyType === 'daily'
      ? Math.min(3650, clampedDaily * clampedDuration)
      : Math.min(3650, Math.max(4, Math.round(targetSessions || 12)));

  const unitLabel =
    frequencyType === 'daily' ? (clampedDaily > 1 ? 'poin' : 'hari') : 'sesi';
  const targetPresets =
    frequencyType === 'every_n_days' ? INTERVAL_PRESETS : WEEKLY_PRESETS;

  const handleSelectFrequency = (next: FrequencyType) => {
    setFrequencyType(next);
    if (next === 'every_n_days' && ![10, 20, 30].includes(targetSessions)) {
      setTargetSessions(10);
    } else if (next === 'weekly' && ![12, 24, 36].includes(targetSessions)) {
      setTargetSessions(12);
    }
  };

  const resetAndClose = () => {
    setError(null);
    setPreview(null);
    setShowAllStages(false);
    setHabitText('');
    setFrequencyType('daily');
    setDailyTarget(1);
    setDurationDays(30);
    setIntervalDays(3);
    setWeeklyTarget(3);
    setTargetSessions(12);
    onClose();
  };

  const handleInterpret = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = habitText.trim();
    if (trimmed.length < 3) {
      setError('Tuliskan kebiasaan minimal 3 karakter.');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      if (mode === 'demo') {
        setPreview(
          buildFallbackInterpretation(
            trimmed,
            computedTargetPoints,
            frequencyType,
            intervalDays,
            clampedWeekly
          )
        );
        return;
      }
      const res = await fetch('/api/habits/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          habitText: trimmed,
          targetPoints: computedTargetPoints,
          targetDays: computedTargetPoints,
          frequencyType,
          intervalDays,
          weeklyTarget: clampedWeekly,
          dailyTarget: clampedDaily,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Gagal menafsirkan kebiasaan.');
        return;
      }
      setPreview(data as HabitInterpretation);
    } catch {
      setError('Koneksi gagal. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleChooseLocation = async () => {
    if (!preview) return;
    setSaving(true);
    setError(null);
    try {
      await onConfirm({
        habitText: habitText.trim(),
        targetDays: computedTargetPoints,
        frequencyType,
        intervalDays: frequencyType === 'every_n_days' ? intervalDays : 1,
        weeklyTarget: frequencyType === 'weekly' ? clampedWeekly : 1,
        dailyTarget: frequencyType === 'daily' ? clampedDaily : 1,
        interpretation: preview,
      });
      resetAndClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal melanjutkan penempatan bangunan.'
      );
    } finally {
      setSaving(false);
    }
  };

  const freqBadge =
    frequencyType === 'every_n_days'
      ? `Tiap ${intervalDays} Hari`
      : frequencyType === 'weekly'
        ? `${clampedWeekly}x / Minggu`
        : clampedDaily > 1
          ? `Harian ${clampedDaily}x/hari`
          : 'Harian';

  const stages = preview?.evolution_stages ?? [];
  const stageIndicesToShow = showAllStages
    ? stages.map((_, idx) => idx)
    : [0, 4, 9].filter((idx) => idx < stages.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#231b2e]/65 p-3 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Tambah Kebiasaan Baru"
    >
      <div className="wood-card max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-pixel text-[10px] text-amber-800">
              {preview ? 'TAFSIR DEWAN KERAJAAN' : 'KAMPANYE BARU'}
            </p>
            <h2 className="mt-0.5 text-lg font-extrabold text-[#332318]">
              {preview ? preview.lore_name : 'Tambah Kebiasaan'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Tutup modal"
            className="rounded-lg p-1.5 text-[#7c5f43] hover:bg-[#efe3cf]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        {!preview ? (
          <form onSubmit={handleInterpret} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="habit-input"
                className="mb-1.5 block text-xs font-bold text-[#4e3522]"
              >
                Kebiasaan apa yang ingin Baginda bangun?
              </label>
              <input
                id="habit-input"
                type="text"
                value={habitText}
                onChange={(e) => setHabitText(e.target.value)}
                placeholder="Contoh: Sholat 5 waktu tepat waktu"
                maxLength={140}
                className="w-full rounded-xl border-2 border-[#d4bc98] bg-[#fffdf8] px-3.5 py-2.5 text-sm text-[#332318] outline-none placeholder:text-[#a28a6c] focus:border-amber-600"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setHabitText(ex);
                      if (ex.includes('5 waktu')) {
                        setFrequencyType('daily');
                        setDailyTarget(5);
                        setDurationDays(30);
                      }
                    }}
                    className="rounded-full border border-[#dcc8aa] bg-[#f7efe0] px-2.5 py-1 text-[11px] font-medium text-[#5e422a] hover:bg-[#ede0c9]"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            {/* 3 Frequency Mode Selector */}
            <div>
              <span className="mb-1.5 block text-xs font-bold text-[#4e3522]">
                Mode Frekuensi
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'daily', label: 'Harian', desc: '1x-10x/hari' },
                    {
                      id: 'every_n_days',
                      label: 'Tiap N Hari',
                      desc: 'Jendela aman',
                    },
                    { id: 'weekly', label: 'Mingguan', desc: 'Bebas >1x/hari' },
                  ] as const
                ).map((opt) => {
                  const active = frequencyType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      id={`freq-${opt.id}`}
                      onClick={() => handleSelectFrequency(opt.id)}
                      className={`rounded-xl border-2 px-2 py-2 text-center transition ${
                        active
                          ? 'border-amber-700 bg-amber-100 text-amber-950'
                          : 'border-[#dcc8aa] bg-[#faf4e8] text-[#5c402a] hover:bg-[#f2e6cf]'
                      }`}
                    >
                      <span className="block text-[11px] font-extrabold leading-tight">
                        {opt.label}
                      </span>
                      <span className="mt-0.5 block text-[10px] font-medium opacity-80">
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {frequencyType === 'daily' && (
              <>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#4e3522]">
                      Target Sesi per Hari
                    </span>
                    <span className="text-[10px] font-semibold text-[#7c5f43]">
                      1x - 10x / hari
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {DAILY_TARGET_PRESETS.map((n) => {
                      const active = clampedDaily === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          id={`daily-target-${n}`}
                          onClick={() => setDailyTarget(n)}
                          className={`rounded-xl border-2 py-1.5 text-xs font-bold transition ${
                            active
                              ? 'border-emerald-700 bg-emerald-100 text-emerald-950'
                              : 'border-[#dcc8aa] bg-[#faf4e8] text-[#5c402a] hover:bg-[#f2e6cf]'
                          }`}
                        >
                          {n}x
                        </button>
                      );
                    })}
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={dailyTarget}
                      onChange={(e) =>
                        setDailyTarget(Math.min(10, Math.max(1, Number(e.target.value) || 1)))
                      }
                      aria-label="Target harian custom"
                      className="w-full rounded-xl border-2 border-[#dcc8aa] bg-[#fffdf8] px-1 text-center text-xs font-bold text-[#332318] outline-none focus:border-emerald-600"
                    />
                  </div>
                  {clampedDaily > 1 && (
                    <p className="mt-1 text-[10px] text-[#5c402a]">
                      Jika hari berganti di <strong>{clampedDaily - 1}/{clampedDaily}</strong>,
                      poin parsial +{clampedDaily - 1} tetap tersimpan tanpa penalti!
                    </p>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#4e3522]">
                      Durasi Kampanye (Hari)
                    </span>
                    <span className="text-[10px] font-bold text-amber-900">
                      Total: {clampedDaily}x × {clampedDuration}h = {computedTargetPoints} {unitLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {DAILY_DURATION_PRESETS.map((val) => {
                      const active = clampedDuration === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setDurationDays(val)}
                          className={`rounded-xl border-2 px-2 py-2 text-center transition ${
                            active
                              ? 'border-amber-700 bg-amber-100 text-amber-950'
                              : 'border-[#dcc8aa] bg-[#faf4e8] text-[#5c402a] hover:bg-[#f2e6cf]'
                          }`}
                        >
                          <span className="font-pixel block text-xs font-bold">
                            {val}
                          </span>
                          <span className="text-[10px] font-semibold">hari</span>
                        </button>
                      );
                    })}
                    <input
                      type="number"
                      min={4}
                      max={365}
                      value={durationDays}
                      onChange={(e) => setDurationDays(Number(e.target.value) || 4)}
                      aria-label="Durasi hari custom"
                      className="w-full rounded-xl border-2 border-[#dcc8aa] bg-[#fffdf8] px-2 text-center text-xs font-bold text-[#332318] outline-none focus:border-amber-600"
                    />
                  </div>
                </div>
              </>
            )}

            {frequencyType === 'every_n_days' && (
              <div>
                <span className="mb-1.5 block text-xs font-bold text-[#4e3522]">
                  Jeda Siklus (setiap berapa hari?)
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {[2, 3, 4, 5, 7].map((n) => {
                    const active = intervalDays === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setIntervalDays(n)}
                        className={`rounded-xl border-2 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'border-indigo-700 bg-indigo-100 text-indigo-950'
                            : 'border-[#dcc8aa] bg-[#faf4e8] text-[#5c402a] hover:bg-[#f2e6cf]'
                        }`}
                      >
                        {n}h
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-[10px] text-[#70553c]">
                  Selesai 1x dalam jendela {intervalDays} hari langsung aman
                  tanpa penalti di hari jeda.
                </p>
              </div>
            )}

            {frequencyType === 'weekly' && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#4e3522]">
                    Target Mingguan (Senin - Minggu)
                  </span>
                  <span className="text-[10px] font-semibold text-[#7c5f43]">
                    1x - 14x / minggu
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {[1, 2, 3, 5, 7].map((n) => {
                    const active = clampedWeekly === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setWeeklyTarget(n)}
                        className={`rounded-xl border-2 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'border-teal-700 bg-teal-100 text-teal-950'
                            : 'border-[#dcc8aa] bg-[#faf4e8] text-[#5c402a] hover:bg-[#f2e6cf]'
                        }`}
                      >
                        {n}x
                      </button>
                    );
                  })}
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={weeklyTarget}
                    onChange={(e) =>
                      setWeeklyTarget(Math.min(14, Math.max(1, Number(e.target.value) || 1)))
                    }
                    aria-label="Target mingguan custom"
                    className="w-full rounded-xl border-2 border-[#dcc8aa] bg-[#fffdf8] px-1 text-center text-xs font-bold text-[#332318] outline-none focus:border-teal-600"
                  />
                </div>
                <p className="mt-1 text-[10px] text-[#70553c]">
                  Boleh check-in lebih dari 1x dalam sehari selama kuota minggu
                  belum penuh!
                </p>
              </div>
            )}

            {frequencyType !== 'daily' && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#4e3522]">
                    Total Target Sesi Kampanye
                  </span>
                  <span className="text-[10px] font-semibold text-[#7c5f43]">
                    (4 - 3650 sesi)
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {targetPresets.map((val) => {
                    const active = targetSessions === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setTargetSessions(val)}
                        className={`rounded-xl border-2 px-2 py-2 text-center transition ${
                          active
                            ? 'border-amber-700 bg-amber-100 text-amber-950'
                            : 'border-[#dcc8aa] bg-[#faf4e8] text-[#5c402a] hover:bg-[#f2e6cf]'
                        }`}
                      >
                        <span className="font-pixel block text-xs font-bold">
                          {val}
                        </span>
                        <span className="text-[10px] font-semibold">sesi</span>
                      </button>
                    );
                  })}
                  <input
                    type="number"
                    min={4}
                    max={3650}
                    value={targetSessions}
                    onChange={(e) => setTargetSessions(Number(e.target.value) || 4)}
                    aria-label="Target custom"
                    className="w-full rounded-xl border-2 border-[#dcc8aa] bg-[#fffdf8] px-2 text-center text-xs font-bold text-[#332318] outline-none focus:border-amber-600"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              id="interpret-habit-btn"
              disabled={loading}
              className="wood-button flex w-full items-center justify-center gap-2 rounded-xl border border-amber-800 bg-[#b45309] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#9a4607] disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Dewan sedang menafsirkan...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Tafsirkan oleh Dewan
                </>
              )}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  ARCHETYPE_META[preview.archetype].accentClass
                }`}
              >
                {ARCHETYPE_META[preview.archetype].label}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  ADVISORS[preview.lead_advisor].badgeBg
                } ${ADVISORS[preview.lead_advisor].badgeText}`}
              >
                Dipimpin {ADVISORS[preview.lead_advisor].name}
              </span>
              <span className="rounded-full bg-[#f5eada] px-2.5 py-0.5 text-[11px] font-bold text-[#5a3d24]">
                {freqBadge} · {computedTargetPoints} {unitLabel}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-[#463122]">
              {preview.lore_desc}
            </p>

            {/* 10-Stage Evolution Preview */}
            {stages.length > 0 && (
              <div className="rounded-xl border border-amber-300/80 bg-[#fffaf0] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-extrabold text-amber-950">
                    Evolusi 10 Stage Bangunan
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAllStages((v) => !v)}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 hover:underline"
                  >
                    {showAllStages ? (
                      <>
                        Ringkas <ChevronUp className="h-3 w-3" />
                      </>
                    ) : (
                      <>
                        Lihat semua 10 tahap <ChevronDown className="h-3 w-3" />
                      </>
                    )}
                  </button>
                </div>
                <ol className="mt-2 space-y-1">
                  {stageIndicesToShow.map((idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-[11px] leading-snug text-[#463122]"
                    >
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-extrabold ${
                          idx === 9
                            ? 'bg-amber-200 text-amber-950'
                            : 'bg-[#efe3cf] text-[#5c3e26]'
                        }`}
                      >
                        S{idx + 1}
                      </span>
                      <span>{stages[idx]}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <div className="rounded-xl border border-[#e3d2b8] bg-[#fffaf0] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#7c5f43]">
                Sambutan {ADVISORS[preview.lead_advisor].name}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#332318]">
                &ldquo;{preview.dialogue_pool[preview.lead_advisor].done[0]}&rdquo;
              </p>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPreview(null)}
                disabled={saving}
                className="flex items-center justify-center gap-1 rounded-xl border border-[#d0b692] bg-[#f7efe0] px-3.5 py-2.5 text-xs font-bold text-[#5c3e26] hover:bg-[#eee0c7]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Ubah
              </button>
              <button
                type="button"
                id="confirm-create-habit-btn"
                onClick={handleChooseLocation}
                disabled={saving}
                className="wood-button flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-800 bg-[#2d6a4f] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#23543e] disabled:opacity-70"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Membuka peta...
                  </>
                ) : (
                  <>
                    <MapPin className="h-4 w-4" />
                    Pilih Lokasi di Peta
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
