'use client';

import { useState } from 'react';
import { Loader2, Sparkles, X, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { buildFallbackInterpretation } from '@/lib/fallback-interpret';
import { ADVISORS, ARCHETYPE_META } from '@/lib/types';
import type { HabitInterpretation } from '@/lib/types';

interface AddHabitModalProps {
  open: boolean;
  mode?: 'live' | 'demo';
  onClose: () => void;
  onConfirm: (payload: {
    habitText: string;
    targetDays: 30 | 60 | 90;
    interpretation: HabitInterpretation;
  }) => Promise<void>;
}

const EXAMPLES = [
  'Tidur sebelum jam 21.00',
  'Olahraga ringan 20 menit pagi',
  'Belajar hal baru 30 menit',
  'Kurangi minuman manis',
];

export default function AddHabitModal({
  open,
  mode = 'live',
  onClose,
  onConfirm,
}: AddHabitModalProps) {
  const [habitText, setHabitText] = useState('');
  const [targetDays, setTargetDays] = useState<30 | 60 | 90>(30);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<HabitInterpretation | null>(null);

  if (!open) return null;

  const resetAndClose = () => {
    setError(null);
    setPreview(null);
    setHabitText('');
    setTargetDays(30);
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
      const res = await fetch('/api/habits/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ habitText: trimmed, targetDays }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (mode === 'demo') {
          setPreview(buildFallbackInterpretation(trimmed, targetDays));
          return;
        }
        setError(data?.error || 'Gagal menafsirkan kebiasaan.');
        return;
      }
      setPreview(data as HabitInterpretation);
    } catch {
      if (mode === 'demo') {
        setPreview(buildFallbackInterpretation(trimmed, targetDays));
        return;
      }
      setError('Koneksi gagal. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!preview) return;
    setSaving(true);
    setError(null);
    try {
      await onConfirm({
        habitText: habitText.trim(),
        targetDays,
        interpretation: preview,
      });
      resetAndClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan kampanye baru.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#23170d]/60 p-3 backdrop-blur-[2px] sm:items-center"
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
                placeholder="Contoh: tidur sebelum jam 21.00"
                maxLength={140}
                className="w-full rounded-xl border-2 border-[#d4bc98] bg-[#fffdf8] px-3.5 py-2.5 text-sm text-[#332318] outline-none placeholder:text-[#a28a6c] focus:border-amber-600"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setHabitText(ex)}
                    className="rounded-full border border-[#dcc8aa] bg-[#f7efe0] px-2.5 py-1 text-[11px] font-medium text-[#5e422a] hover:bg-[#ede0c9]"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-bold text-[#4e3522]">
                Target Durasi Kampanye
              </span>
              <div className="grid grid-cols-3 gap-2">
                {([30, 60, 90] as const).map((days) => {
                  const active = targetDays === days;
                  return (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setTargetDays(days)}
                      className={`rounded-xl border-2 px-3 py-2 text-center transition ${
                        active
                          ? 'border-amber-700 bg-amber-100 text-amber-950'
                          : 'border-[#dcc8aa] bg-[#faf4e8] text-[#5c402a] hover:bg-[#f2e6cf]'
                      }`}
                    >
                      <span className="font-pixel block text-xs font-bold">
                        {days}
                      </span>
                      <span className="text-[10px] font-semibold">hari</span>
                    </button>
                  );
                })}
              </div>
            </div>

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
                {targetDays} Hari
              </span>
              {preview.source === 'gemini' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                  <Sparkles className="h-3 w-3" />
                  Gemini AI
                </span>
              )}
              {preview.source === 'fallback' && (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-300">
                  Mode Lokal
                </span>
              )}
            </div>

            <p className="text-xs leading-relaxed text-[#463122]">
              {preview.lore_desc}
            </p>

            {preview.counter_bad_habit && (
              <div className="rounded-xl border border-[#dfd0b8] bg-[#faf3e6] px-3 py-2 text-xs">
                <span className="font-bold text-[#5c3e26]">
                  Kebiasaan buruk yang terlawan:{' '}
                </span>
                <span className="text-[#332318]">
                  {preview.counter_bad_habit}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-[11px] text-emerald-950">
                <p className="font-bold">Saat Selesai (+1):</p>
                <p className="mt-0.5">{preview.visual_change_done}</p>
              </div>
              <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-2.5 text-[11px] text-violet-950">
                <p className="font-bold">Saat Terlewat (-1):</p>
                <p className="mt-0.5">{preview.visual_change_miss}</p>
              </div>
            </div>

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
                onClick={handleSave}
                disabled={saving}
                className="wood-button flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-800 bg-[#2d6a4f] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#23543e] disabled:opacity-70"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Mulai Kampanye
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
