'use client';

import {
  Check,
  CloudFog,
  Flower2,
  Ghost,
  Shield,
  Swords,
  Trash2,
  BookOpen,
  X,
} from 'lucide-react';
import { ADVISORS, ARCHETYPE_META } from '@/lib/types';
import type { Campaign, DailyLog } from '@/lib/types';

interface HabitCardProps {
  campaign: Campaign;
  todayLog?: DailyLog;
  isTruceActive: boolean;
  busy?: boolean;
  onCheckIn: (campaign: Campaign, status: 'done' | 'miss') => void;
  onArchive: (campaign: Campaign) => void;
}

function ArchetypeIcon({ archetype }: { archetype: Campaign['archetype'] }) {
  switch (archetype) {
    case 'threat':
      return <Ghost className="h-3.5 w-3.5" />;
    case 'fog':
      return <CloudFog className="h-3.5 w-3.5" />;
    case 'tower':
      return <BookOpen className="h-3.5 w-3.5" />;
    case 'garden':
      return <Flower2 className="h-3.5 w-3.5" />;
    case 'guild':
      return <Swords className="h-3.5 w-3.5" />;
  }
}

export default function HabitCard({
  campaign,
  todayLog,
  isTruceActive,
  busy = false,
  onCheckIn,
  onArchive,
}: HabitCardProps) {
  const arch = ARCHETYPE_META[campaign.archetype];
  const advisor = ADVISORS[campaign.lead_advisor];
  const pct = Math.min(
    100,
    Math.round((campaign.progress_days / campaign.target_days) * 100)
  );
  const status = todayLog?.status;

  return (
    <article
      className={`wood-card rounded-2xl p-3.5 transition ${
        status === 'done'
          ? 'ring-2 ring-emerald-500/40'
          : status === 'truce'
            ? 'ring-2 ring-sky-400/50'
            : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${arch.accentClass}`}
            >
              <ArchetypeIcon archetype={campaign.archetype} />
              {arch.shortLabel}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${advisor.badgeBg} ${advisor.badgeText}`}
            >
              {advisor.shortName}
            </span>
            {status === 'done' && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900 border border-emerald-300">
                <Check className="h-3 w-3" /> Selesai
              </span>
            )}
            {status === 'miss' && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-900 border border-rose-300">
                <X className="h-3 w-3" /> -1 Hari
              </span>
            )}
            {status === 'truce' && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-900 border border-sky-300">
                <Shield className="h-3 w-3" /> Terlindungi
              </span>
            )}
          </div>

          <h3 className="mt-1.5 text-sm font-extrabold leading-snug text-[#332318]">
            {campaign.habit_text}
          </h3>
          <p className="mt-0.5 text-[11px] font-medium text-[#75583e]">
            {campaign.lore_name}
          </p>
          {campaign.counter_bad_habit && (
            <p className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#f5eada] px-2 py-0.5 text-[10px] font-semibold text-[#6b4d32]">
              Melawan: <span className="font-bold">{campaign.counter_bad_habit}</span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onArchive(campaign)}
          disabled={busy}
          title="Arsipkan kampanye"
          aria-label={`Arsipkan ${campaign.habit_text}`}
          className="rounded-lg p-1.5 text-[#a08568] transition hover:bg-[#f2e7d5] hover:text-rose-700 disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Progress Bar */}
      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[11px]">
          <span className="font-semibold text-[#5e442e]">
            Progres Kampanye
          </span>
          <span className="font-pixel text-[10px] leading-normal text-[#452e1d]">
            {campaign.progress_days}/{campaign.target_days} HARI ({pct}%)
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#d6c2a5] bg-[#efe3cf]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              pct >= 80
                ? 'bg-amber-500'
                : status === 'done'
                  ? 'bg-emerald-600'
                  : 'bg-[#3c7a57]'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          id={`checkin-done-${campaign.id}`}
          disabled={busy}
          onClick={() => onCheckIn(campaign, 'done')}
          className={`wood-button flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition disabled:opacity-60 ${
            status === 'done'
              ? 'border border-emerald-700 bg-emerald-700 text-white'
              : 'border border-emerald-700/80 bg-[#2d6a4f] text-white hover:bg-[#245740]'
          }`}
        >
          <Check className="h-3.5 w-3.5" />
          {status === 'done' ? 'Sudah Selesai' : 'Selesai (+1)'}
        </button>

        <button
          type="button"
          id={`checkin-miss-${campaign.id}`}
          disabled={busy}
          onClick={() => onCheckIn(campaign, 'miss')}
          className={`wood-button flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition disabled:opacity-60 ${
            isTruceActive
              ? 'border border-sky-400 bg-sky-50 text-sky-900 hover:bg-sky-100'
              : status === 'miss'
                ? 'border border-rose-500 bg-rose-100 text-rose-900'
                : 'border border-[#cfb695] bg-[#f7efe0] text-[#5e402a] hover:bg-[#efe0c6]'
          }`}
        >
          {isTruceActive ? (
            <>
              <Shield className="h-3.5 w-3.5" />
              Lindungi (0)
            </>
          ) : (
            <>
              <X className="h-3.5 w-3.5" />
              {status === 'miss' ? 'Terlewat (-1)' : 'Terlewat (-1)'}
            </>
          )}
        </button>
      </div>
    </article>
  );
}
