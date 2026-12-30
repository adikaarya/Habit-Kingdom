'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Hammer,
  Lock,
  MapPin,
  Move,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeVisualStage,
  formatShortIndonesianDate,
  getCampaignStartDate,
  getFrequencyBadgeLabel,
  getProgressUnitLabel,
} from '@/lib/dates';
import { buildDefaultEvolutionStages } from '@/lib/fallback-interpret';
import {
  getCampaignSpriteKey,
  getMonumentSpriteKey,
  getSpriteKeyForStage,
  getSpritePublicPath,
} from '@/lib/iso-map';
import { ADVISORS, ARCHETYPE_META } from '@/lib/types';
import type { Campaign, Monument } from '@/lib/types';

export type InspectorTarget =
  | { kind: 'campaign'; campaign: Campaign }
  | { kind: 'monument'; monument: Monument };

interface BuildingInspectorProps {
  target: InspectorTarget | null;
  timezone?: string;
  busy?: boolean;
  onClose: () => void;
  onStartMoveCampaign: (campaign: Campaign) => void;
  onDeleteCampaign: (campaign: Campaign) => void;
  onStartMoveMonument: (monument: Monument) => void;
  onBulldozeMonument: (monument: Monument) => void;
}

export default function BuildingInspector({
  target,
  timezone = 'Asia/Jakarta',
  busy = false,
  onClose,
  onStartMoveCampaign,
  onDeleteCampaign,
  onStartMoveMonument,
  onBulldozeMonument,
}: BuildingInspectorProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!target) return null;

  const isMonument = target.kind === 'monument';
  const loreName = isMonument ? target.monument.lore_name : target.campaign.lore_name;
  const habitText = isMonument ? target.monument.habit_text : target.campaign.habit_text;
  const archetype = isMonument
    ? target.monument.archetype ?? 'garden'
    : target.campaign.archetype;
  const gridX = isMonument ? target.monument.grid_x : target.campaign.grid_x;
  const gridY = isMonument ? target.monument.grid_y : target.campaign.grid_y;
  const targetPts = isMonument ? target.monument.target_days : target.campaign.target_days;
  const progressPts = isMonument ? target.monument.target_days : target.campaign.progress_days;
  const pct = Math.min(100, Math.round((progressPts / Math.max(1, targetPts)) * 100));
  const currentStage = isMonument
    ? 10
    : target.campaign.visual_stage ?? computeVisualStage(progressPts, targetPts);

  const mainSpriteKey = isMonument
    ? getMonumentSpriteKey(target.monument)
    : getCampaignSpriteKey(target.campaign);

  const rawStages = isMonument
    ? target.monument.evolution_stages
    : target.campaign.evolution_stages;
  const fallbackStages = buildDefaultEvolutionStages(archetype, loreName);
  const stages = Array.from({ length: 10 }, (_, idx) =>
    rawStages && rawStages[idx] ? rawStages[idx] : fallbackStages[idx]
  );

  const archMeta = ARCHETYPE_META[archetype];
  const unitLabel = isMonument
    ? 'poin'
    : getProgressUnitLabel(
        target.campaign.frequency_type,
        target.campaign.daily_target || 1
      );

  const handleClose = () => {
    setConfirmDelete(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#231b2e]/65 p-3 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={`Inspeksi Bangunan ${loreName}`}
      onClick={handleClose}
    >
      <div
        id="building-inspector-modal"
        className="wood-card max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-2xl p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#d4bc98] bg-[#faf4e8] p-1">
              <img
                src={getSpritePublicPath(mainSpriteKey)}
                alt={loreName}
                className="pixelated h-14 w-14 object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${archMeta.accentClass}`}
                >
                  {archMeta.shortLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-extrabold ${
                    isMonument
                      ? 'border-amber-500 bg-amber-100 text-amber-950'
                      : 'border-amber-300 bg-amber-50 text-amber-900'
                  }`}
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  Stage {currentStage}/10
                </span>
                {typeof gridX === 'number' && typeof gridY === 'number' && (
                  <span className="inline-flex items-center gap-0.5 rounded-full border border-[#d6c2a5] bg-[#f7efe0] px-2 py-0.5 text-[9px] font-bold text-[#5c3e26]">
                    <MapPin className="h-2.5 w-2.5" />({gridX}, {gridY})
                  </span>
                )}
              </div>
              <h2 className="mt-1 truncate text-base font-extrabold text-[#231b2e]">
                {loreName}
              </h2>
              <p className="text-xs font-medium text-[#6e523a]">{habitText}</p>
            </div>
          </div>

          <button
            type="button"
            id="close-inspector-btn"
            onClick={handleClose}
            aria-label="Tutup inspector"
            className="rounded-lg p-1.5 text-[#7c5f43] hover:bg-[#efe3cf]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Meta & Progress */}
        <div className="mt-3 rounded-xl border border-[#e3d3bc] bg-[#faf4e8] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-[#4e3522]">
              {isMonument
                ? 'Monumen Abadi (Tuntas 100%)'
                : `${getFrequencyBadgeLabel(target.campaign)} · ${ADVISORS[target.campaign.lead_advisor].shortName}`}
            </span>
            <span className="font-pixel text-[10px] text-[#332318]">
              {progressPts}/{targetPts} {unitLabel.toUpperCase()} ({pct}%)
            </span>
          </div>
          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full border border-[#d6c2a5] bg-[#efe3cf]">
            <div
              className={`h-full rounded-full transition-all ${
                isMonument || pct >= 80 ? 'bg-amber-500' : 'bg-[#2d6a4f]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-1.5 text-[10px] font-medium text-[#6e523a]">
            {isMonument
              ? `Tuntas pada ${formatShortIndonesianDate(target.monument.completed_date)}. Achievement tetap abadi meski di-Bulldoze.`
              : `Dimulai ${formatShortIndonesianDate(getCampaignStartDate(target.campaign, timezone))} · Ketuk tombol di bawah untuk mengatur tata kota.`}
          </p>
        </div>

        {/* City-Builder Actions */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            id="inspector-move-btn"
            disabled={busy}
            onClick={() => {
              handleClose();
              if (isMonument) onStartMoveMonument(target.monument);
              else onStartMoveCampaign(target.campaign);
            }}
            className="wood-button flex items-center justify-center gap-1.5 rounded-xl border border-emerald-800 bg-[#2d6a4f] px-3 py-2 text-xs font-bold text-white hover:bg-[#245740] disabled:opacity-60"
          >
            <Move className="h-3.5 w-3.5" />
            Pindahkan
          </button>

          {isMonument ? (
            <button
              type="button"
              id="inspector-bulldoze-monument-btn"
              disabled={busy}
              onClick={() => {
                handleClose();
                onBulldozeMonument(target.monument);
              }}
              className="wood-button flex items-center justify-center gap-1.5 rounded-xl border border-amber-700 bg-amber-100 px-3 py-2 text-xs font-bold text-amber-950 hover:bg-amber-200 disabled:opacity-60"
            >
              <Hammer className="h-3.5 w-3.5" />
              Bulldoze
            </button>
          ) : !confirmDelete ? (
            <button
              type="button"
              id="inspector-bulldoze-habit-btn"
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
              className="wood-button flex items-center justify-center gap-1.5 rounded-xl border border-rose-400 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Bulldoze & Hapus
            </button>
          ) : (
            <button
              type="button"
              id="inspector-confirm-delete-btn"
              disabled={busy}
              onClick={() => {
                const c = target.campaign;
                handleClose();
                onDeleteCampaign(c);
              }}
              className="wood-button flex items-center justify-center gap-1.5 rounded-xl border border-rose-700 bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Yakin Runtuhkan?
            </button>
          )}
        </div>

        {/* 10-Stage Evolution Step-by-Step Preview */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-[#231b2e]">
              Evolusi Bangunan (Stage 1 - 10)
            </h3>
            <span className="text-[10px] font-semibold text-[#7c5f43]">
              Preview tiap 10% progres
            </span>
          </div>

          <ol className="space-y-1.5">
            {stages.map((desc, idx) => {
              const stageNum = idx + 1;
              const isCompleted = isMonument || stageNum < currentStage;
              const isCurrent = !isMonument && stageNum === currentStage;
              const isLocked = !isMonument && stageNum > currentStage;
              const reqPoints =
                stageNum === 1
                  ? 0
                  : stageNum === 10
                    ? targetPts
                    : Math.floor(((stageNum - 1) / 10) * targetPts) + 1;
              const tierKey = getSpriteKeyForStage(
                archetype,
                `${loreName} ${habitText}`,
                stageNum
              );

              return (
                <li
                  key={stageNum}
                  className={`flex items-center gap-2.5 rounded-xl border p-2 transition ${
                    stageNum === 10
                      ? isMonument
                        ? 'border-amber-500 bg-gradient-to-r from-amber-100 to-amber-50'
                        : 'border-amber-300 bg-amber-50/60'
                      : isCurrent
                        ? 'border-amber-500 bg-[#fffaf0] ring-1 ring-amber-400/60'
                        : isCompleted
                          ? 'border-emerald-200 bg-emerald-50/60'
                          : 'border-[#e3d3bc] bg-[#f7efe0]/60'
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-[#fffdf8] p-0.5 ${
                      isLocked
                        ? 'border-[#d6c2a5] grayscale opacity-65'
                        : stageNum === 10
                          ? 'border-amber-400'
                          : 'border-[#d4bc98]'
                    }`}
                  >
                    <img
                      src={getSpritePublicPath(tierKey)}
                      alt={`Stage ${stageNum}`}
                      className="pixelated h-8 w-8 object-contain"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold ${
                          stageNum === 10
                            ? 'bg-amber-300 text-amber-950'
                            : isCurrent
                              ? 'bg-amber-500 text-white'
                              : isCompleted
                                ? 'bg-emerald-200 text-emerald-950'
                                : 'bg-[#e5d5bc] text-[#6e523a]'
                        }`}
                      >
                        Stage {stageNum}
                      </span>
                      {isCurrent && (
                        <span className="text-[9px] font-bold text-amber-800">
                          Aktif Sekarang
                        </span>
                      )}
                      {isLocked && (
                        <span className="text-[9px] font-semibold text-[#7c6148]">
                          {stageNum === 10
                            ? `100% · ${targetPts} ${unitLabel}`
                            : `Mulai ${reqPoints} ${unitLabel}`}
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-0.5 text-[11px] leading-snug ${
                        isLocked ? 'text-[#7c6148]' : 'text-[#332318]'
                      }`}
                    >
                      {desc}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {isCompleted ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : isCurrent ? (
                      <Sparkles className="h-4 w-4 text-amber-500" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-[#a08568]" />
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
