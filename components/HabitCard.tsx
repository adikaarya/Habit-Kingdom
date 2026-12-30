'use client';

import {
  BookOpen,
  Calendar,
  Check,
  CloudFog,
  Flower2,
  Ghost,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeEstimatedEndDate,
  computeVisualStage,
  formatShortIndonesianDate,
  getCampaignStartDate,
  getFrequencyBadgeLabel,
  getProgressUnitLabel,
  getRunningDayNumber,
} from '@/lib/dates';
import { ADVISORS, ARCHETYPE_META } from '@/lib/types';
import type { Campaign, DailyLog } from '@/lib/types';

interface HabitCardProps {
  campaign: Campaign;
  today: string;
  timezone?: string;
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
  today,
  timezone = 'Asia/Jakarta',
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
    Math.round((campaign.progress_days / Math.max(1, campaign.target_days)) * 100)
  );

  const visualStage =
    campaign.visual_stage ??
    computeVisualStage(campaign.progress_days, campaign.target_days);
  const stageDesc =
    Array.isArray(campaign.evolution_stages) &&
    campaign.evolution_stages[visualStage - 1]
      ? campaign.evolution_stages[visualStage - 1]
      : null;

  const startDate = getCampaignStartDate(campaign, timezone);
  const runningDay = getRunningDayNumber(startDate, today);
  const estimatedEndDate = computeEstimatedEndDate(campaign, timezone);
  const freqLabel = getFrequencyBadgeLabel(campaign);
  const unitLabel = getProgressUnitLabel(campaign.frequency_type || 'daily');

  const todayStatus = campaign.today_status ?? todayLog?.status ?? null;
  const cycleDoneCount = campaign.cycle_done_count ?? 0;
  const isLocked = Boolean(todayStatus !== null || campaign.cycle_completed);

  let lockedBannerText: string | null = null;
  let lockedBannerTone =
    'border-emerald-300 bg-emerald-50 text-emerald-950';

  if (todayStatus === 'done') {
    lockedBannerText = `Selesai pada ${formatShortIndonesianDate(today)}`;
    lockedBannerTone = 'border-emerald-300 bg-emerald-50 text-emerald-950';
  } else if (todayStatus === 'miss') {
    lockedBannerText = `Terlewat pada ${formatShortIndonesianDate(today)}`;
    lockedBannerTone = 'border-rose-300 bg-rose-50 text-rose-950';
  } else if (todayStatus === 'truce') {
    lockedBannerText = `Dilindungi Gencatan (${formatShortIndonesianDate(today)})`;
    lockedBannerTone = 'border-sky-300 bg-sky-50 text-sky-950';
  } else if (
    campaign.frequency_type === 'every_n_days' &&
    campaign.cycle_completed
  ) {
    lockedBannerText = `Siklus aman · Jadwal berikut: ${formatShortIndonesianDate(campaign.next_due_date || today)}`;
    lockedBannerTone = 'border-emerald-300 bg-emerald-50 text-emerald-950';
  } else if (campaign.frequency_type === 'weekly' && campaign.cycle_completed) {
    lockedBannerText = `Kuota minggu ini tuntas (${cycleDoneCount}/${campaign.weekly_target}) · Reset Senin`;
    lockedBannerTone = 'border-emerald-300 bg-emerald-50 text-emerald-950';
  }

  return (
    <article
      className={`wood-card rounded-2xl p-3.5 transition ${
        todayStatus === 'done'
          ? 'ring-2 ring-emerald-500/40'
          : todayStatus === 'truce'
            ? 'ring-2 ring-sky-400/50'
            : campaign.cycle_completed
              ? 'ring-1 ring-emerald-400/40'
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
            <span className="inline-flex items-center rounded-full border border-[#d6c2a5] bg-[#f7efe0] px-2 py-0.5 text-[10px] font-bold text-[#5c3e26]">
              {freqLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400 bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-950">
              <Sparkles className="h-2.5 w-2.5 text-amber-700" />
              Stage {visualStage}/10
            </span>
          </div>

          <h3 className="mt-1.5 text-sm font-extrabold leading-snug text-[#332318]">
            {campaign.habit_text}
          </h3>
          <p className="mt-0.5 text-[11px] font-medium text-[#75583e]">
            {campaign.lore_name}
          </p>

          {/* Timeline Metadata */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold text-[#6e523a]">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3 text-[#9b744b]" />
              Mulai: {formatShortIndonesianDate(startDate)}
            </span>
            <span>·</span>
            <span className="font-bold text-[#4a321f]">
              Hari ke-{runningDay}
            </span>
            <span>·</span>
            <span>Target: {formatShortIndonesianDate(estimatedEndDate)}</span>
          </div>

          {/* Non-daily Cycle Pill */}
          {campaign.frequency_type === 'weekly' && (
            <p className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-900">
              Minggu ini: {cycleDoneCount}/{campaign.weekly_target} sesi
            </p>
          )}
          {campaign.frequency_type === 'every_n_days' &&
            campaign.cycle_start_date &&
            campaign.cycle_end_date && (
              <p className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-900">
                Siklus: {formatShortIndonesianDate(campaign.cycle_start_date)} -{' '}
                {formatShortIndonesianDate(campaign.cycle_end_date)}
              </p>
            )}

          {campaign.counter_bad_habit && (
            <p className="mt-1.5 ml-1 inline-flex items-center gap-1 rounded-md bg-[#f5eada] px-2 py-0.5 text-[10px] font-semibold text-[#6b4d32]">
              Melawan:{' '}
              <span className="font-bold">{campaign.counter_bad_habit}</span>
            </p>
          )}

          {stageDesc && (
            <p className="mt-1.5 rounded-lg border border-[#e6d7bf] bg-[#faf4e8] px-2.5 py-1.5 text-[10px] leading-snug text-[#5a3e28]">
              <span className="font-extrabold text-amber-900">
                Stage {visualStage}:
              </span>{' '}
              {stageDesc}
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
            {campaign.progress_days}/{campaign.target_days}{' '}
            {unitLabel.toUpperCase()} ({pct}%)
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#d6c2a5] bg-[#efe3cf]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              pct >= 80
                ? 'bg-amber-500'
                : todayStatus === 'done'
                  ? 'bg-emerald-600'
                  : 'bg-[#3c7a57]'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Permanent Lock Status Banner */}
      {isLocked && lockedBannerText && (
        <div
          className={`mt-2.5 flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${lockedBannerTone}`}
        >
          <Lock className="h-3 w-3 shrink-0" />
          <span>{lockedBannerText}</span>
        </div>
      )}

      {/* Action Buttons (STRICTLY LOCKED when today_status !== null || cycle_completed) */}
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <button
          type="button"
          id={`checkin-done-${campaign.id}`}
          disabled={busy || isLocked}
          onClick={() => onCheckIn(campaign, 'done')}
          className={`wood-button flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-55 ${
            todayStatus === 'done'
              ? 'border border-emerald-700 bg-emerald-700 text-white'
              : 'border border-emerald-700/80 bg-[#2d6a4f] text-white hover:bg-[#245740]'
          }`}
        >
          {isLocked ? (
            <Lock className="h-3.5 w-3.5" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
          {todayStatus === 'done'
            ? 'Sudah Selesai'
            : campaign.cycle_completed
              ? 'Siklus Aman'
              : 'Selesai (+1)'}
        </button>

        <button
          type="button"
          id={`checkin-miss-${campaign.id}`}
          disabled={busy || isLocked}
          onClick={() => onCheckIn(campaign, 'miss')}
          className={`wood-button flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-55 ${
            isTruceActive
              ? 'border border-sky-400 bg-sky-50 text-sky-900 hover:bg-sky-100'
              : todayStatus === 'miss'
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
              {todayStatus === 'miss' ? 'Tercatat (-1)' : 'Terlewat (-1)'}
            </>
          )}
        </button>
      </div>
    </article>
  );
}
