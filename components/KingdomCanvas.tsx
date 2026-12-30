'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Moon,
  Shield,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  computeVisualStage,
  getLocalHour,
  getPhaseFromHour,
  getPhaseLabel,
} from '@/lib/dates';
import {
  buildStaticBaseMap,
  drawCastleSprite,
  drawCentralFountain,
  drawChibiVillager,
  drawChimneySmokeAndLeaves,
  drawGardenSurauSprite,
  drawGuildBarracksSprite,
  drawHangingLanterns,
  drawKabutWaktu,
  drawMarketStall,
  drawMonumentSprite,
  drawScholarTowerSprite,
  drawSleepwalkerThreat,
  drawVolumetricCloud,
  PALETTE,
  PHASE_CONFIGS,
  px,
  VIRTUAL_H,
  VIRTUAL_W,
  type ChibiVillager,
} from '@/lib/kingdom-sprites';
import { ARCHETYPE_META, PLOT_ANCHORS } from '@/lib/types';
import type {
  Campaign,
  DailyLog,
  DayPhase,
  DayPhaseMode,
  Monument,
  VisualFeedbackEvent,
} from '@/lib/types';

interface KingdomCanvasProps {
  campaigns: Campaign[];
  todayLogs: DailyLog[];
  monuments: Monument[];
  castleLevel: number;
  isTruceActive: boolean;
  timezone: string;
  phaseMode: DayPhaseMode;
  onPhaseModeChange: (mode: DayPhaseMode) => void;
  muted: boolean;
  onToggleMute: () => void;
  activeEvent: VisualFeedbackEvent | null;
}

export default function KingdomCanvas({
  campaigns,
  todayLogs,
  monuments,
  castleLevel,
  isTruceActive,
  timezone,
  phaseMode,
  onPhaseModeChange,
  muted,
  onToggleMute,
  activeEvent,
}: KingdomCanvasProps) {
  const visibleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const baseMapCacheRef = useRef<Partial<Record<DayPhase, HTMLCanvasElement>>>(
    {}
  );
  const [autoPhase, setAutoPhase] = useState<DayPhase>('day');

  useEffect(() => {
    const updateClock = () => {
      const hour = getLocalHour(timezone);
      setAutoPhase(getPhaseFromHour(hour));
    };
    updateClock();
    const id = window.setInterval(updateClock, 60_000);
    return () => window.clearInterval(id);
  }, [timezone]);

  const currentPhase: DayPhase = phaseMode === 'auto' ? autoPhase : phaseMode;

  const stateSnapshot = useMemo(() => {
    const active = campaigns.filter((c) => c.status === 'active');
    const byType = (type: Campaign['archetype']) =>
      active.filter((c) => c.archetype === type);

    const avgStage = (list: Campaign[]) => {
      if (list.length === 0) return 1;
      const total = list.reduce(
        (acc, c) =>
          acc + (c.visual_stage ?? computeVisualStage(c.progress_days, c.target_days)),
        0
      );
      return Math.min(10, Math.max(1, Math.round(total / list.length)));
    };

    const doneIds = new Set(
      todayLogs.filter((l) => l.status === 'done').map((l) => l.campaign_id)
    );
    const missIds = new Set(
      todayLogs.filter((l) => l.status === 'miss').map((l) => l.campaign_id)
    );

    const threats = byType('threat');
    const fogs = byType('fog');
    const towers = byType('tower');
    const gardens = byType('garden');
    const guilds = byType('guild');

    const unresolvedThreats =
      threats.some((c) => !doneIds.has(c.id)) ||
      fogs.some((c) => !doneIds.has(c.id));

    const visibleMonuments = monuments.filter(
      (m) =>
        m.is_visible_on_map &&
        m.slot_id &&
        m.slot_id in PLOT_ANCHORS
    );

    return {
      hasThreat: threats.length > 0,
      threatStage: avgStage(threats),
      hasFog: fogs.length > 0,
      fogStage: avgStage(fogs),
      hasTower: towers.length > 0,
      towerStage: avgStage(towers),
      hasGarden: gardens.length > 0,
      gardenStage: avgStage(gardens),
      hasGuild: guilds.length > 0,
      guildStage: avgStage(guilds),
      unresolvedThreats,
      hasMissToday: missIds.size > 0 && !isTruceActive,
      completedTodayCount: doneIds.size,
      visibleMonuments,
    };
  }, [campaigns, todayLogs, monuments, isTruceActive]);

  const dataRef = useRef({
    currentPhase,
    castleLevel,
    isTruceActive,
    stateSnapshot,
    activeEvent,
  });

  useEffect(() => {
    dataRef.current = {
      currentPhase,
      castleLevel,
      isTruceActive,
      stateSnapshot,
      activeEvent,
    };
  }, [currentPhase, castleLevel, isTruceActive, stateSnapshot, activeEvent]);

  useEffect(() => {
    const visible = visibleCanvasRef.current;
    if (!visible) return;
    if (!offscreenRef.current) {
      offscreenRef.current = document.createElement('canvas');
      offscreenRef.current.width = VIRTUAL_W;
      offscreenRef.current.height = VIRTUAL_H;
    }
    const off = offscreenRef.current;
    const octx = off.getContext('2d');
    const vctx = visible.getContext('2d');
    if (!octx || !vctx) return;

    // 10 outlined Chibi villagers patrolling plaza, stalls, bridge & Stage 6+ zones
    const villagers: ChibiVillager[] = [
      { x: 132, y: 196, minX: 118, maxX: 204, speed: 15, dir: 1, shirt: PALETTE.terracotta, sarong: '#50383a', hair: PALETTE.ink, phaseOffset: 0 },
      { x: 182, y: 205, minX: 134, maxX: 242, speed: 13, dir: -1, shirt: PALETTE.emeraldHi, sarong: '#4f3a36', hair: PALETTE.ink, hat: PALETTE.plaster, phaseOffset: 1.1 },
      { x: 240, y: 222, minX: 208, maxX: 272, speed: 12, dir: 1, shirt: PALETTE.amberGlow, sarong: '#3b4a5e', hair: PALETTE.ink, phaseOffset: 2.0 },
      { x: 294, y: 202, minX: 256, maxX: 356, speed: 14, dir: -1, shirt: '#4f8ea8', sarong: '#5c3c33', hair: PALETTE.ink, hat: '#f5ead6', phaseOffset: 2.9 },
      { x: 156, y: 162, minX: 126, maxX: 194, speed: 11, dir: 1, shirt: PALETTE.crimson, sarong: '#3f2f3c', hair: PALETTE.ink, phaseOffset: 3.7 },
      { x: 266, y: 162, minX: 246, maxX: 318, speed: 12, dir: -1, shirt: '#7c65a8', sarong: '#423640', hair: PALETTE.ink, phaseOffset: 4.5 },
      { x: 326, y: 186, minX: 290, maxX: 356, speed: 11, dir: 1, shirt: '#4e8a6b', sarong: '#4f3530', hair: PALETTE.ink, hat: PALETTE.plaster, phaseOffset: 5.2 },
      { x: 88, y: 184, minX: 64, maxX: 124, speed: 10, dir: 1, shirt: '#d48255', sarong: '#3b4559', hair: PALETTE.ink, phaseOffset: 0.6 },
      { x: 344, y: 156, minX: 300, maxX: 358, speed: 10.5, dir: -1, shirt: '#2f6f5e', sarong: '#4f3b32', hair: PALETTE.ink, phaseOffset: 1.9 },
      { x: 218, y: 192, minX: 164, maxX: 274, speed: 12.5, dir: 1, shirt: '#c95c74', sarong: '#3b3347', hair: PALETTE.ink, phaseOffset: 3.3 },
    ];

    const stars = Array.from({ length: 44 }, (_, i) => ({
      x: (i * 59 + 17) % VIRTUAL_W,
      y: (i * 29 + 9) % 86,
      phase: i * 1.17,
    }));

    const fireflies = Array.from({ length: 18 }, (_, i) => ({
      x: 24 + ((i * 37) % 432),
      y: 128 + ((i * 23) % 90),
      phase: i * 0.85,
    }));

    let rafId = 0;
    let lastTime = performance.now();

    const resize = () => {
      const parent = visible.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = parent.clientWidth;
      const ch = parent.clientHeight;
      if (cw === 0 || ch === 0) return;
      visible.width = Math.round(cw * dpr);
      visible.height = Math.round(ch * dpr);
      visible.style.width = `${cw}px`;
      visible.style.height = `${ch}px`;
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (visible.parentElement) ro.observe(visible.parentElement);

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now / 1000;
      const {
        currentPhase: phase,
        castleLevel: lvl,
        isTruceActive: truce,
        stateSnapshot: snap,
        activeEvent: ev,
      } = dataRef.current;
      const cfg = PHASE_CONFIGS[phase];
      const isNight = phase === 'night';

      octx.imageSmoothingEnabled = false;

      // LAYER 0 & 1 & 3: Cached Static 480x270 Market Plaza Base Map per phase
      if (!baseMapCacheRef.current[phase]) {
        baseMapCacheRef.current[phase] = buildStaticBaseMap(phase);
      }
      octx.drawImage(baseMapCacheRef.current[phase]!, 0, 0);

      // Stars & Moon / Sun (drawn over upper sky cleanly)
      if (cfg.showStars) {
        for (const s of stars) {
          const tw = Math.sin(t * 2.1 + s.phase);
          if (tw > -0.15) {
            px(
              octx,
              s.x,
              s.y,
              tw > 0.65 ? 2 : 1,
              tw > 0.65 ? 2 : 1,
              isNight ? PALETTE.lanternCore : '#fde6bd'
            );
          }
        }
      }

      if (phase === 'night') {
        octx.fillStyle = PALETTE.lanternCore;
        octx.fillRect(392, 22, 16, 16);
        octx.fillStyle = cfg.stops[0];
        octx.fillRect(397, 19, 14, 14);
      } else if (phase === 'dusk') {
        px(octx, 372, 54, 24, 24, PALETTE.amberGlow);
        px(octx, 376, 58, 16, 16, PALETTE.lanternCore);
      } else if (phase === 'morning') {
        px(octx, 64, 34, 20, 20, PALETTE.amberGlow);
        px(octx, 67, 37, 14, 14, PALETTE.lanternCore);
      } else {
        px(octx, 368, 22, 20, 20, PALETTE.amberGlow);
        px(octx, 371, 25, 14, 14, PALETTE.lanternCore);
      }

      // Drifting volumetric pixel clouds
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 138 + t * (4 + i * 0.9)) % (VIRTUAL_W + 90)) - 72;
        const cy = 22 + (i % 2) * 20;
        drawVolumetricCloud(octx, cx, cy, i % 2 === 0 ? 2 : 1, cfg);
      }

      // Tiny flapping distant birds in daytime
      if (cfg.showBirds) {
        for (let i = 0; i < 3; i++) {
          const bx = ((i * 140 + t * (12 + i * 2)) % (VIRTUAL_W + 30)) - 15;
          const by = 48 + (i % 2) * 14 + Math.sin(t * 2 + i) * 2;
          const wing = Math.sin(t * 7 + i) > 0 ? 0 : 1;
          px(octx, bx, by + wing, 2, 1, PALETTE.ink);
          px(ctxRef(octx), bx + 2, by + 1 - wing, 1, 1, PALETTE.ink);
          px(octx, bx + 3, by + wing, 2, 1, PALETTE.ink);
        }
      }

      // River ripples shimmering across foreground river
      for (let i = 0; i < 14; i++) {
        const rx = (i * 39 + Math.floor(t * 14)) % VIRTUAL_W;
        const ry = 230 + (i % 4) * 9;
        if (rx > 196 && rx < 280 && ry < 248) continue;
        px(octx, rx, ry, 10, 1, cfg.riverLight);
      }

      // LAYER 2: Modular Buildings stamped bottom-center at fixed d1_* anchors
      drawCastleSprite(
        octx,
        PLOT_ANCHORS.d1_castle_hill.x,
        PLOT_ANCHORS.d1_castle_hill.y,
        lvl,
        cfg.windowLit,
        t
      );
      drawScholarTowerSprite(
        octx,
        PLOT_ANCHORS.d1_tower_hill.x,
        PLOT_ANCHORS.d1_tower_hill.y,
        snap.towerStage,
        snap.hasTower,
        cfg.windowLit,
        t
      );
      drawGuildBarracksSprite(
        octx,
        PLOT_ANCHORS.d1_guild_north.x,
        PLOT_ANCHORS.d1_guild_north.y,
        snap.guildStage,
        snap.hasGuild,
        cfg.windowLit,
        t
      );
      drawGardenSurauSprite(
        octx,
        PLOT_ANCHORS.d1_garden_west.x,
        PLOT_ANCHORS.d1_garden_west.y,
        snap.gardenStage,
        snap.hasGarden,
        cfg.windowLit,
        t
      );

      // Market stalls flanking the plaza (stay lively as habits complete)
      const openStalls = snap.unresolvedThreats
        ? Math.min(2, 1 + snap.completedTodayCount)
        : 4;
      drawMarketStall(octx, 122, 180, PALETTE.terracotta, openStalls >= 1);
      drawMarketStall(octx, 326, 180, PALETTE.emerald, openStalls >= 2);
      drawMarketStall(octx, 134, 212, PALETTE.tealRoof, openStalls >= 3);
      drawMarketStall(octx, 314, 212, PALETTE.crimson, openStalls >= 4);

      // Central Plaza Fountain
      drawCentralFountain(octx, 240, 190, t);

      // Exclusive Non-Overlapping Stage 10 Monuments (only visible_on_map with valid d1_monument_* slot)
      for (const mon of snap.visibleMonuments) {
        const slotKey = mon.slot_id as keyof typeof PLOT_ANCHORS;
        const anchor = PLOT_ANCHORS[slotKey];
        if (!anchor) continue;
        drawMonumentSprite(octx, anchor.x, anchor.y, t, cfg.lanternStrength);
      }

      // LAYER 4: 10 Outlined Chibi Villagers (10x14 virtual px)
      const eventAge = ev ? (Date.now() - ev.timestamp) / 1000 : 99;
      const celebrating =
        Boolean(ev) &&
        (ev!.kind === 'done' || ev!.kind === 'monument') &&
        eventAge < 3.6;
      const worried = Boolean(ev) && ev!.kind === 'miss' && eventAge < 3.6;

      for (const v of villagers) {
        const slowFactor = snap.unresolvedThreats ? 0.65 : 1;
        const speedMult = worried ? 0.3 : celebrating ? 1.35 : slowFactor;
        v.x += v.dir * v.speed * speedMult * dt;
        if (v.x > v.maxX) {
          v.x = v.maxX;
          v.dir = -1;
        } else if (v.x < v.minX) {
          v.x = v.minX;
          v.dir = 1;
        }

        const hop = celebrating
          ? Math.abs(Math.sin(t * 10 + v.phaseOffset)) * 5
          : Math.abs(Math.sin(t * 4.5 + v.phaseOffset)) * 1.4;
        drawChibiVillager(
          octx,
          v,
          v.y - hop,
          celebrating,
          worried,
          snap.unresolvedThreats,
          t
        );
      }

      // Active Threat Sleepwalkers & Kabut Waktu at d1_threat_gate
      if (snap.hasThreat) {
        drawSleepwalkerThreat(
          octx,
          PLOT_ANCHORS.d1_threat_gate.x,
          PLOT_ANCHORS.d1_threat_gate.y,
          snap.threatStage,
          t
        );
      }
      if (snap.hasFog) {
        drawKabutWaktu(
          octx,
          PLOT_ANCHORS.d1_threat_gate.x,
          PLOT_ANCHORS.d1_threat_gate.y,
          snap.fogStage,
          t
        );
      }

      // Blue protective Truce Shield dome over southern gate
      if (truce) {
        const gx = PLOT_ANCHORS.d1_threat_gate.x;
        const gy = PLOT_ANCHORS.d1_threat_gate.y - 6;
        const pulse = 0.24 + Math.sin(t * 3.2) * 0.06;
        octx.save();
        octx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
        octx.beginPath();
        octx.arc(gx, gy, 36, Math.PI, 0, false);
        octx.lineTo(gx + 36, gy + 16);
        octx.lineTo(gx - 36, gy + 16);
        octx.closePath();
        octx.fill();

        octx.strokeStyle = 'rgba(186, 230, 253, 0.9)';
        octx.lineWidth = 2;
        octx.beginPath();
        octx.arc(gx, gy, 36, Math.PI, 0, false);
        octx.stroke();

        for (let i = 0; i < 5; i++) {
          const ang =
            Math.PI + ((i + 0.5) / 5) * Math.PI + Math.sin(t + i) * 0.08;
          px(
            octx,
            gx + Math.cos(ang) * 36,
            gy + Math.sin(ang) * 36,
            2,
            2,
            '#e0f2fe'
          );
        }
        octx.restore();
      }

      // LAYER 5a: Ambient Dusk/Night tint overlay applied BEFORE amber glows
      if (cfg.ambientOverlay !== 'rgba(0, 0, 0, 0)') {
        octx.fillStyle = cfg.ambientOverlay;
        octx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);
      }

      // LAYER 5b: Hanging String Lanterns + Warm Amber Blooms
      drawHangingLanterns(octx, cfg.lanternStrength, t);

      // Chimney smoke & drifting leaves
      drawChimneySmokeAndLeaves(octx, t);

      // Fireflies at Dusk / Night
      if (cfg.showFireflies) {
        for (const f of fireflies) {
          const fx = Math.round(f.x + Math.sin(t * 1.1 + f.phase) * 7);
          const fy = Math.round(f.y + Math.cos(t * 1.5 + f.phase) * 5);
          if (Math.sin(t * 3.5 + f.phase) > 0.05) {
            px(octx, fx, fy, 2, 2, PALETTE.lanternCore);
          }
        }
      }

      // Spotlight Ring + Vertical Golden Beam + Stage-Up Callout
      if (ev && eventAge < 4.0) {
        const targetCenter =
          ev.archetype === 'castle'
            ? { x: 240, y: 170 }
            : ARCHETYPE_META[ev.archetype].zoneCenter;

        const fade = Math.max(0, 1 - eventAge / 4.0);
        const isGolden =
          ev.kind === 'done' || ev.kind === 'monument' || Boolean(ev.stageUp);
        const beamWidth = ev.stageUp || ev.kind === 'monument' ? 38 : 26;
        const beamColor = isGolden
          ? `rgba(255, 224, 110, ${fade * (ev.stageUp ? 0.56 : 0.42)})`
          : ev.kind === 'truce'
            ? `rgba(56, 189, 248, ${fade * 0.48})`
            : `rgba(157, 107, 255, ${fade * 0.44})`;

        octx.save();
        octx.fillStyle = beamColor;
        octx.fillRect(
          Math.round(targetCenter.x - beamWidth / 2),
          0,
          beamWidth,
          Math.round(targetCenter.y + 16)
        );

        // Animated spotlight ring
        const ringR = 10 + ((eventAge * 34) % 30);
        octx.strokeStyle = isGolden
          ? `rgba(255, 241, 184, ${fade})`
          : ev.kind === 'truce'
            ? `rgba(186, 230, 253, ${fade})`
            : `rgba(233, 213, 255, ${fade})`;
        octx.lineWidth = 2;
        octx.beginPath();
        octx.ellipse(
          targetCenter.x,
          targetCenter.y + 4,
          ringR,
          ringR * 0.42,
          0,
          0,
          Math.PI * 2
        );
        octx.stroke();

        // Crisp floating callout label
        const floatY = Math.max(24, targetCenter.y - 34 - eventAge * 10);
        octx.font = 'bold 11px monospace';
        octx.textAlign = 'center';
        octx.globalAlpha = Math.min(1, fade * 1.45);
        octx.fillStyle = PALETTE.ink;
        octx.fillText(ev.calloutText, targetCenter.x + 1, floatY + 1);
        octx.fillStyle = isGolden
          ? PALETTE.lanternCore
          : ev.kind === 'truce'
            ? '#bae6fd'
            : PALETTE.violetCore;
        octx.fillText(ev.calloutText, targetCenter.x, floatY);
        octx.restore();
      }

      // Blit 480x270 offscreen canvas with crisp nearest-neighbor scaling
      const vw = visible.width;
      const vh = visible.height;
      vctx.clearRect(0, 0, vw, vh);
      vctx.imageSmoothingEnabled = false;
      const scale = Math.max(vw / VIRTUAL_W, vh / VIRTUAL_H);
      const dw = Math.ceil(VIRTUAL_W * scale);
      const dh = Math.ceil(VIRTUAL_H * scale);
      const dx = Math.floor((vw - dw) / 2);
      const dy = Math.floor(vh - dh);
      vctx.drawImage(off, 0, 0, VIRTUAL_W, VIRTUAL_H, dx, dy, dw, dh);

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const [visibleToastId, setVisibleToastId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeEvent) return;
    const showTimer = window.setTimeout(
      () => setVisibleToastId(activeEvent.id),
      0
    );
    const hideTimer = window.setTimeout(() => setVisibleToastId(null), 5800);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [activeEvent]);

  const showToast = Boolean(activeEvent && visibleToastId === activeEvent.id);
  const visibleMonumentsCount = stateSnapshot.visibleMonuments.length;

  return (
    <div className="wood-card overflow-hidden rounded-2xl">
      {/* Compact top control bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5d5bc] bg-[#f7efe0] px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="font-pixel rounded-md bg-[#231b2e] px-2 py-0.5 text-[10px] tracking-wide text-[#fff1b8]">
            LV.{castleLevel}
          </span>
          <span className="flex items-center gap-1 text-xs font-semibold text-[#4a321f]">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            {visibleMonumentsCount}/{monuments.length} Monumen
          </span>
          {isTruceActive && (
            <span className="flex items-center gap-1 rounded-full border border-sky-300 bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800">
              <Shield className="h-3 w-3" />
              Gencatan
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {(
            [
              { id: 'auto', label: 'Auto', Icon: Clock },
              { id: 'morning', label: 'Pagi', Icon: Sunrise },
              { id: 'day', label: 'Siang', Icon: Sun },
              { id: 'dusk', label: 'Senja', Icon: Sunset },
              { id: 'night', label: 'Malam', Icon: Moon },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = phaseMode === id;
            return (
              <button
                key={id}
                type="button"
                id={`phase-${id}`}
                onClick={() => onPhaseModeChange(id)}
                title={`Suasana ${label}`}
                className={`flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-semibold transition ${
                  active
                    ? 'bg-[#231b2e] text-[#fff1b8] shadow-sm'
                    : 'bg-[#ebe0cd] text-[#5c402a] hover:bg-[#e1d1b8]'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
          <button
            type="button"
            id="toggle-sfx-mute"
            onClick={onToggleMute}
            aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
            title={
              muted ? 'Nyalakan efek suara 8-bit' : 'Bisukan efek suara 8-bit'
            }
            className="ml-1 flex h-6 w-6 items-center justify-center rounded-md bg-[#ebe0cd] text-[#5c402a] hover:bg-[#e1d1b8]"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Living 16-bit Market Plaza viewport */}
      <div className="relative h-[200px] w-full overflow-hidden bg-[#1c1a33] sm:h-[250px] lg:h-[360px]">
        <canvas
          ref={visibleCanvasRef}
          className="pixelated block h-full w-full"
          aria-label="Peta hidup Kerajaan Habit Cozy 16-bit Market Plaza"
        />

        {/* Subtle current time badge */}
        <div className="pointer-events-none absolute top-2 left-2 rounded-md border border-[#fff1b8]/25 bg-[#231b2e]/75 px-2 py-0.5 text-[10px] font-semibold text-[#fff1b8] backdrop-blur-[2px]">
          {getPhaseLabel(currentPhase)}
          {phaseMode === 'auto' ? ' (Otomatis)' : ''}
        </div>

        {/* 2-line visual change & evolution stage-up toast banner */}
        {showToast && activeEvent && (
          <div
            key={activeEvent.id}
            className={`animate-toast absolute right-2 bottom-2 left-2 rounded-xl border px-3 py-2 text-xs shadow-lg backdrop-blur-sm ${
              activeEvent.stageUp
                ? 'border-[#ffbe55] bg-[#231b2e]/95 text-[#fff1b8]'
                : activeEvent.kind === 'done' || activeEvent.kind === 'monument'
                  ? 'border-amber-400/80 bg-[#231b2e]/90 text-amber-50'
                  : activeEvent.kind === 'truce'
                    ? 'border-sky-300/80 bg-[#182c4a]/92 text-sky-50'
                    : 'border-violet-300/80 bg-[#2b1e38]/92 text-violet-50'
            }`}
          >
            <p className="font-bold leading-tight">{activeEvent.statusLine}</p>
            <p className="mt-0.5 line-clamp-1 text-[11px] opacity-90">
              {activeEvent.visualLine}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function ctxRef(ctx: CanvasRenderingContext2D) {
  return ctx;
}
