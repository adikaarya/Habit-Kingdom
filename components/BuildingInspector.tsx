'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Hammer,
  Lock,
  MapPin,
  Move,
  RotateCcw,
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
  formatSlotLabel,
  getMonumentSpriteKey,
  getSpriteKeyForStage,
  getSpritePublicPath,
} from '@/lib/sideview-map';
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

  const targetId = target
    ? target.kind === 'monument'
      ? `m:${target.monument.id}`
      : `c:${target.campaign.id}`
    : null;

  const currentStage = target
    ? target.kind === 'monument'
      ? 10
      : target.campaign.visual_stage ??
        computeVisualStage(target.campaign.progress_days, target.campaign.target_days)
    : 1;

  const [previewStage, setPreviewStage] = useState<number>(currentStage);

  useEffect(() => {
    setPreviewStage(currentStage);
    setConfirmDelete(false);
  }, [targetId, currentStage]);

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
  const dailyTarget = isMonument ? 1 : Math.max(1, target.campaign.daily_target || 1);
  const frequencyType = isMonument ? 'daily' : target.campaign.frequency_type || 'daily';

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
    : getProgressUnitLabel(frequencyType, dailyTarget);

  const calcStageInfo = (stageNum: number) => {
    const reqPoints =
      stageNum === 1
        ? 0
        : stageNum === 10
          ? targetPts
          : Math.floor(((stageNum - 1) / 10) * targetPts) + 1;
    const reqDay =
      frequencyType === 'daily'
        ? Math.max(1, Math.ceil(reqPoints / dailyTarget))
        : Math.max(1, reqPoints);
    const isCompleted = isMonument || stageNum < currentStage;
    const isCurrent = !isMonument && stageNum === currentStage;
    const isLocked = !isMonument && stageNum > currentStage;
    return { reqPoints, reqDay, isCompleted, isCurrent, isLocked };
  };

  const previewInfo = calcStageInfo(previewStage);
  const previewSpriteKey =
    isMonument && previewStage === 10
      ? getMonumentSpriteKey(target.monument)
      : getSpriteKeyForStage(archetype, `${loreName} ${habitText}`, previewStage);
  const previewDesc = stages[previewStage - 1] ?? fallbackStages[previewStage - 1];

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
        className="wood-card max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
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
                  <MapPin className="h-2.5 w-2.5" />
                  {formatSlotLabel(gridX)}
                </span>
              )}
            </div>
            <h2 className="mt-1 truncate text-base font-extrabold text-[#231b2e]">
              {loreName}
            </h2>
            <p className="text-xs font-medium text-[#6e523a]">{habitText}</p>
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

        {/* LARGE STAGE SHOWCASE BOX (~160x160px!) */}
        <div
          id="inspector-stage-showcase"
          className={`relative mt-3 overflow-hidden rounded-2xl border-2 p-3 text-center transition ${
            previewStage >= 10
              ? 'border-amber-500 bg-gradient-to-b from-[#fff3bf] via-[#fffaf0] to-[#dff0cf]'
              : previewStage >= 7
                ? 'border-amber-400 bg-gradient-to-b from-[#fef3c7] via-[#f7f4e4] to-[#cfe8b8]'
                : 'border-[#d4bc98] bg-gradient-to-b from-[#9ad7e8] via-[#d9f0e4] to-[#2d6f96]'
          }`}
        >
          {/* Decorative panoramic ground & river strip */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-b from-[#62aa5a] via-[#5e4434] to-[#1f5477] opacity-25"
          />
          {/* Top pill inside showcase */}
          <div className="relative z-10 mb-1.5 flex items-center justify-between gap-2">
            <span
              id="showcase-status-badge"
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${
                previewInfo.isLocked
                  ? 'border-indigo-300 bg-indigo-50/95 text-indigo-900'
                  : previewInfo.isCurrent
                    ? 'border-amber-500 bg-amber-100 text-amber-950'
                    : 'border-emerald-400 bg-emerald-50 text-emerald-950'
              }`}
            >
              {previewInfo.isLocked ? (
                <>
                  <Lock className="h-3 w-3" />
                  Preview Target · Buka di{' '}
                  {frequencyType === 'daily'
                    ? `Hari ke-${previewInfo.reqDay}`
                    : `Sesi ${previewInfo.reqPoints}`}
                </>
              ) : previewInfo.isCurrent ? (
                <>
                  <Sparkles className="h-3 w-3 text-amber-600" />
                  Wujud Aktif · Stage {previewStage}/10
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  Tercapai · Stage {previewStage}/10
                </>
              )}
            </span>

            {previewStage !== currentStage && (
              <button
                type="button"
                onClick={() => setPreviewStage(currentStage)}
                className="inline-flex items-center gap-1 rounded-full border border-[#d4bc98] bg-[#fffdf8]/90 px-2 py-0.5 text-[9px] font-bold text-[#5c3e26] hover:bg-[#fffaf0]"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                Stage Aktif
              </button>
            )}
          </div>

          {/* 160x160 Crisp Pixel Art Showcase + Prev/Next Controls */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <button
              type="button"
              id="showcase-prev-btn"
              disabled={previewStage <= 1}
              onClick={() => setPreviewStage((s) => Math.max(1, s - 1))}
              aria-label="Preview stage sebelumnya"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#231b2e]/30 bg-[#fffdf8]/90 text-[#231b2e] shadow-sm hover:bg-amber-50 disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="relative flex h-40 w-40 items-end justify-center pb-1 sm:h-44 sm:w-44">
              {previewStage >= 7 && (
                <div
                  className="pointer-events-none absolute inset-1 rounded-full opacity-75 blur-md"
                  style={{
                    background:
                      previewStage === 10
                        ? 'radial-gradient(circle, rgba(255,232,125,0.92) 0%, rgba(255,190,85,0) 72%)'
                        : 'radial-gradient(circle, rgba(255,224,102,0.58) 0%, rgba(255,190,85,0) 70%)',
                  }}
                />
              )}
              <img
                id="showcase-main-img"
                src={getSpritePublicPath(previewSpriteKey)}
                alt={`${loreName} Stage ${previewStage}`}
                className="pixelated relative z-10 h-40 w-40 object-contain object-bottom drop-shadow-[0_6px_8px_rgba(35,27,46,0.3)]"
              />
            </div>

            <button
              type="button"
              id="showcase-next-btn"
              disabled={previewStage >= 10}
              onClick={() => setPreviewStage((s) => Math.min(10, s + 1))}
              aria-label="Preview stage berikutnya"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#231b2e]/30 bg-[#fffdf8]/90 text-[#231b2e] shadow-sm hover:bg-amber-50 disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <p
            id="showcase-desc"
            className="mt-1.5 rounded-xl border border-[#231b2e]/10 bg-[#fffdf8]/90 px-3 py-1.5 text-[11px] font-semibold leading-snug text-[#332318]"
          >
            {previewDesc}
          </p>
          <p className="mt-1 text-[10px] font-medium text-[#5c3e26]">
            {previewStage === 10
              ? `Target akhir: 100% (${targetPts} ${unitLabel}) · Monumen Abadi bersinar emas`
              : previewInfo.reqPoints === 0
                ? 'Wujud awal saat bangunan baru didirikan'
                : `Terbuka mulai ${previewInfo.reqPoints} ${unitLabel} (${frequencyType === 'daily' ? `estimasi Hari ke-${previewInfo.reqDay}` : 'akumulasi sesi'})`}
          </p>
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
              : `Dimulai ${formatShortIndonesianDate(getCampaignStartDate(target.campaign, timezone))} · Klik tahap mana saja di bawah untuk melihat preview besar.`}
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

        {/* Clickable 10-Stage Evolution Step-by-Step List */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-[#231b2e]">
              Evolusi Bangunan (Stage 1 - 10)
            </h3>
            <span className="text-[10px] font-semibold text-[#7c5f43]">
              Klik stage untuk preview besar
            </span>
          </div>

          <div className="space-y-1.5">
            {stages.map((desc, idx) => {
              const stageNum = idx + 1;
              const info = calcStageInfo(stageNum);
              const isSelected = previewStage === stageNum;
              const tierKey = getSpriteKeyForStage(
                archetype,
                `${loreName} ${habitText}`,
                stageNum
              );

              return (
                <button
                  key={stageNum}
                  type="button"
                  id={`inspector-stage-${stageNum}`}
                  onClick={() => {
                    setPreviewStage(stageNum);
                    const modal = document.getElementById('building-inspector-modal');
                    if (modal && modal.scrollTop > 120) {
                      modal.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition ${
                    isSelected
                      ? 'border-2 border-[#231b2e] bg-amber-100/90 shadow-sm'
                      : stageNum === 10
                        ? info.isCompleted
                          ? 'border-amber-500 bg-gradient-to-r from-amber-100 to-amber-50 hover:bg-amber-100'
                          : 'border-amber-300 bg-amber-50/70 hover:bg-amber-100/60'
                        : info.isCurrent
                          ? 'border-amber-500 bg-[#fffaf0] hover:bg-amber-50'
                          : info.isCompleted
                            ? 'border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50'
                            : 'border-[#e3d3bc] bg-[#f7efe0]/70 hover:border-indigo-300 hover:bg-indigo-50/50'
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-[#fffdf8] p-0.5 ${
                      info.isLocked && !isSelected
                        ? 'border-[#d6c2a5] opacity-85'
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
                            : info.isCurrent
                              ? 'bg-amber-500 text-white'
                              : info.isCompleted
                                ? 'bg-emerald-200 text-emerald-950'
                                : 'bg-[#e5d5bc] text-[#6e523a]'
                        }`}
                      >
                        Stage {stageNum}
                      </span>
                      {info.isCurrent && (
                        <span className="text-[9px] font-bold text-amber-800">
                          Aktif
                        </span>
                      )}
                      {info.isLocked && (
                        <span className="text-[9px] font-semibold text-indigo-800">
                          {stageNum === 10
                            ? `Target 100%`
                            : frequencyType === 'daily'
                              ? `Hari ke-${info.reqDay}`
                              : `Sesi ${info.reqPoints}`}
                        </span>
                      )}
                      {isSelected && (
                        <span className="rounded bg-[#231b2e] px-1.5 py-0.5 text-[8px] font-bold text-[#fff1b8]">
                          Ditampilkan
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-0.5 text-[11px] leading-snug ${
                        info.isLocked && !isSelected ? 'text-[#6e523a]' : 'text-[#231b2e]'
                      }`}
                    >
                      {desc}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {info.isCompleted ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : info.isCurrent ? (
                      <Sparkles className="h-4 w-4 text-amber-500" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-indigo-400" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
