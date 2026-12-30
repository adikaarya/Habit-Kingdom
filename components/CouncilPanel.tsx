'use client';

import { useState } from 'react';
import { MessageSquareQuote } from 'lucide-react';
import { ADVISORS, ADVISOR_ORDER } from '@/lib/types';
import type { AdvisorId, VisualFeedbackEvent } from '@/lib/types';

interface CouncilPanelProps {
  selectedAdvisor: AdvisorId;
  onSelectAdvisor: (id: AdvisorId) => void;
  activeEvent: VisualFeedbackEvent | null;
}

function getAdvisorSpeech(
  advisorId: AdvisorId,
  event: VisualFeedbackEvent | null
): string {
  if (!event) return ADVISORS[advisorId].greeting;
  const entry = event.dialoguePool?.[advisorId];
  if (!entry) return ADVISORS[advisorId].greeting;

  if (event.kind === 'monument') {
    return entry.monument || ADVISORS[advisorId].greeting;
  }
  if (event.kind === 'truce') {
    if (advisorId === 'vizier') {
      return 'Gencatan Senjata aktif hari ini. Beristirahat dengan tenang menjaga kerajaan tetap lestari.';
    }
    if (advisorId === 'commander') {
      return 'Perisai biru sudah menutup gerbang selatan. Tidak ada penalti hari ini, pulihkan tenaga Baginda.';
    }
    if (advisorId === 'ustad') {
      return 'Tubuh dan pikiran berhak rehat sejenak. Semoga jeda hari ini membawa semangat baru esok.';
    }
    return 'Data jangka panjang menunjukkan jeda terencana mencegah kelelahan dan menjaga konsistensi tetap tinggi.';
  }
  if (event.kind === 'create') {
    return `Kampanye baru "${event.campaignTitle}" telah berdiri di peta kerajaan. Mari kita rawat perlahan bersama.`;
  }
  if (event.kind === 'bulldoze') {
    if (advisorId === 'vizier') {
      return `Sayang sekali "${event.campaignTitle}" harus dibongkar lebih awal. Tidak apa Baginda, menata ulang prioritas adalah bagian dari kebijaksanaan.`;
    }
    if (advisorId === 'commander') {
      return `Rakyat sempat sedih melihat reruntuhannya, tapi semangat pasukan tidak padam. Kapan pun Baginda siap, kita bangun lagi lebih kuat!`;
    }
    if (advisorId === 'ustad') {
      return `Jangan berlarut bersedih, Baginda. Semoga keputusan ini melapangkan langkah untuk kebaikan yang lebih utama di esok hari.`;
    }
    return `Membongkar kebiasaan yang kurang cocok justru membebaskan energi fokus Baginda. Kita bisa merancang ulang target yang lebih ringan.`;
  }
  if (event.kind === 'miss') {
    return entry.miss?.[event.variantIndex] || entry.miss?.[0] || ADVISORS[advisorId].greeting;
  }
  return entry.done?.[event.variantIndex] || entry.done?.[0] || ADVISORS[advisorId].greeting;
}

function AdvisorPortrait({
  advisorId,
  size = 44,
}: {
  advisorId: AdvisorId;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const meta = ADVISORS[advisorId];

  if (failed) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-xl border-2 ${meta.accentBorder} ${meta.badgeBg} font-pixel text-sm font-bold ${meta.badgeText}`}
        style={{ width: size, height: size }}
      >
        {meta.initial}
      </div>
    );
  }

  return (
    <img
      src={meta.portrait}
      alt={`Potret ${meta.name}`}
      width={size}
      height={size}
      onError={() => setFailed(true)}
      className={`pixelated shrink-0 rounded-xl border-2 object-cover ${meta.accentBorder}`}
      style={{ width: size, height: size }}
    />
  );
}

export default function CouncilPanel({
  selectedAdvisor,
  onSelectAdvisor,
  activeEvent,
}: CouncilPanelProps) {
  const meta = ADVISORS[selectedAdvisor];
  const speech = getAdvisorSpeech(selectedAdvisor, activeEvent);
  const isLeadForEvent = activeEvent?.leadAdvisor === selectedAdvisor;

  return (
    <section
      aria-label="Dewan Kerajaan"
      className="wood-card overflow-hidden rounded-2xl"
    >
      {/* 4 Switchable Council Tabs */}
      <div className="grid grid-cols-4 border-b border-[#e5d5bc] bg-[#f7efe0]">
        {ADVISOR_ORDER.map((id) => {
          const item = ADVISORS[id];
          const active = selectedAdvisor === id;
          const isLead = activeEvent?.leadAdvisor === id;
          return (
            <button
              key={id}
              type="button"
              id={`advisor-tab-${id}`}
              onClick={() => onSelectAdvisor(id)}
              className={`relative flex flex-col items-center gap-1 px-1.5 py-2 text-center transition ${
                active
                  ? 'bg-[#fffdf8] text-[#332318]'
                  : 'text-[#6e523a] hover:bg-[#efe4d0]'
              }`}
            >
              <div className="relative">
                <AdvisorPortrait advisorId={id} size={32} />
                {isLead && (
                  <span
                    className={`absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border border-[#fffdf8] ${item.accentDot}`}
                    title="Penasihat utama peristiwa terbaru"
                  />
                )}
              </div>
              <span className="truncate text-[10px] font-bold leading-tight">
                {item.shortName}
              </span>
              {active && (
                <span
                  className={`absolute right-2 bottom-0 left-2 h-0.5 rounded-full ${item.accentDot}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Active Advisor Dialogue */}
      <div className="flex items-start gap-3 p-3.5">
        <AdvisorPortrait advisorId={selectedAdvisor} size={64} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="text-sm font-extrabold text-[#332318]">
              {meta.name}
            </h2>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
            >
              {meta.domain}
            </span>
            {isLeadForEvent && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-300">
                Penasihat Utama
              </span>
            )}
          </div>

          <div className="relative mt-2 rounded-xl border border-[#e7d8c1] bg-[#faf4e8] px-3 py-2.5">
            <MessageSquareQuote className="float-left mr-1.5 mt-0.5 h-3.5 w-3.5 text-[#a1805a]" />
            <p className="text-xs leading-relaxed text-[#3d2b1d] sm:text-[13px]">
              {speech}
            </p>
          </div>

          {activeEvent && (
            <p className="mt-1.5 text-[10px] text-[#7c6148]">
              Menanggapi: <span className="font-semibold">{activeEvent.campaignTitle}</span>. Ketuk penasihat lain untuk sudut pandang berbeda.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
