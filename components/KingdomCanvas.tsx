'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Shield, Sparkles, Sun, Sunrise, Sunset, Moon, Clock, Volume2, VolumeX } from 'lucide-react';
import { getLocalHour, getPhaseFromHour, getPhaseLabel } from '@/lib/dates';
import { ARCHETYPE_META } from '@/lib/types';
import type {
  Campaign,
  DailyLog,
  DayPhase,
  DayPhaseMode,
  Monument,
  VisualFeedbackEvent,
} from '@/lib/types';

const VIRTUAL_W = 320;
const VIRTUAL_H = 180;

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

interface Villager {
  x: number;
  y: number;
  minX: number;
  maxX: number;
  speed: number;
  dir: 1 | -1;
  shirt: string;
  sarong: string;
  hair: string;
  hat?: string;
  phaseOffset: number;
}

const PHASE_PALETTES: Record<
  DayPhase,
  {
    skyTop: string;
    skyMid: string;
    skyBottom: string;
    mtFar: string;
    mtNear: string;
    grassTop: string;
    grassBase: string;
    grassShade: string;
    road: string;
    roadEdge: string;
    river: string;
    riverLight: string;
    tint: string;
    windowLit: boolean;
    showStars: boolean;
    showFireflies: boolean;
    cloudColor: string;
  }
> = {
  morning: {
    skyTop: '#64a5d6',
    skyMid: '#a7d1e8',
    skyBottom: '#f7d8b5',
    mtFar: '#7d9ab0',
    mtNear: '#5e8868',
    grassTop: '#7cb555',
    grassBase: '#639a44',
    grassShade: '#4a7a36',
    road: '#d4b383',
    roadEdge: '#a88356',
    river: '#4c99c2',
    riverLight: '#8bd0eb',
    tint: 'rgba(255, 224, 178, 0.08)',
    windowLit: false,
    showStars: false,
    showFireflies: false,
    cloudColor: '#fff4e6',
  },
  day: {
    skyTop: '#3e92d4',
    skyMid: '#7bc1ec',
    skyBottom: '#c9ecf9',
    mtFar: '#6b94ad',
    mtNear: '#4d8259',
    grassTop: '#72b046',
    grassBase: '#57963a',
    grassShade: '#41732c',
    road: '#d8b787',
    roadEdge: '#aa8558',
    river: '#3d8ec4',
    riverLight: '#87d2f2',
    tint: 'rgba(255, 255, 255, 0)',
    windowLit: false,
    showStars: false,
    showFireflies: false,
    cloudColor: '#ffffff',
  },
  dusk: {
    skyTop: '#3f3d73',
    skyMid: '#b55f66',
    skyBottom: '#f2a460',
    mtFar: '#594b6b',
    mtNear: '#49594b',
    grassTop: '#5f8740',
    grassBase: '#496b34',
    grassShade: '#354f26',
    road: '#ba926a',
    roadEdge: '#856042',
    river: '#476891',
    riverLight: '#f0b27a',
    tint: 'rgba(235, 130, 72, 0.14)',
    windowLit: true,
    showStars: true,
    showFireflies: true,
    cloudColor: '#f7c59f',
  },
  night: {
    skyTop: '#131830',
    skyMid: '#1f2847',
    skyBottom: '#2f3d61',
    mtFar: '#1e2740',
    mtNear: '#20332f',
    grassTop: '#2e4e35',
    grassBase: '#233d29',
    grassShade: '#192c1e',
    road: '#6b5a4b',
    roadEdge: '#4a3d33',
    river: '#1d3c5c',
    riverLight: '#4e7ca3',
    tint: 'rgba(18, 28, 60, 0.24)',
    windowLit: true,
    showStars: true,
    showFireflies: true,
    cloudColor: '#3e4e73',
  },
};

function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  variant: 'round' | 'palm' | 'bush',
  isNight: boolean
) {
  if (variant === 'bush') {
    rect(ctx, x - 4, y - 3, 8, 4, isNight ? '#1c422a' : '#2f6d31');
    rect(ctx, x - 3, y - 4, 6, 2, isNight ? '#285937' : '#4a8f3d');
    return;
  }
  if (variant === 'palm') {
    rect(ctx, x - 1, y - 14, 2, 14, '#6e492e');
    rect(ctx, x, y - 10, 1, 2, '#573822');
    rect(ctx, x, y - 5, 1, 2, '#573822');
    const leaf = isNight ? '#214d31' : '#3a8436';
    const leafHi = isNight ? '#2f6942' : '#5cae48';
    rect(ctx, x - 7, y - 15, 6, 2, leaf);
    rect(ctx, x + 1, y - 15, 6, 2, leaf);
    rect(ctx, x - 5, y - 17, 10, 2, leafHi);
    rect(ctx, x - 8, y - 13, 3, 2, leaf);
    rect(ctx, x + 5, y - 13, 3, 2, leaf);
    return;
  }
  // Round tropical tree
  rect(ctx, x - 1, y - 8, 3, 8, '#6b4528');
  rect(ctx, x - 6, y - 15, 13, 8, isNight ? '#1c4329' : '#2c6a32');
  rect(ctx, x - 5, y - 18, 11, 5, isNight ? '#265836' : '#418c3c');
  rect(ctx, x - 3, y - 19, 6, 2, isNight ? '#357348' : '#63b34f');
}

function drawMonument(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number
) {
  // Golden stone pedestal + glowing Nusantara obelisk monument
  rect(ctx, x - 5, y - 2, 10, 3, '#7b6345');
  rect(ctx, x - 4, y - 4, 8, 2, '#a38962');
  rect(ctx, x - 2, y - 11, 4, 7, '#e2b74a');
  rect(ctx, x - 1, y - 13, 2, 2, '#f9e07f');
  rect(ctx, x, y - 14, 1, 1, '#fff6cc');
  rect(ctx, x - 1, y - 9, 1, 4, '#fff0ad');
  if (Math.sin(t * 3 + x) > 0.35) {
    rect(ctx, x + 3, y - 13, 1, 1, '#fff9d6');
    rect(ctx, x - 4, y - 10, 1, 1, '#fff9d6');
  }
}

function drawCastle(
  ctx: CanvasRenderingContext2D,
  level: number,
  windowLit: boolean,
  isNight: boolean,
  t: number
) {
  const cx = 160;
  const baseY = 98;
  const wallColor = level >= 4 ? '#dfd0b8' : '#ccb99d';
  const wallShade = level >= 4 ? '#b6a388' : '#a18c70';
  const roofDark = '#7c2f24';
  const roofMain = '#a84231';
  const roofHi = '#cf6042';
  const gold = '#e5b949';
  const winColor = windowLit ? '#ffd666' : '#3d3028';

  // Stone foundation platform
  rect(ctx, cx - 38, baseY - 2, 76, 6, '#756654');
  rect(ctx, cx - 36, baseY - 4, 72, 3, '#96846d');

  // Side walls (grow wider at Lv 2+)
  const wallW = level >= 3 ? 64 : 52;
  rect(ctx, cx - wallW / 2, baseY - 20, wallW, 17, wallColor);
  rect(ctx, cx - wallW / 2, baseY - 20, 4, 17, wallShade);
  rect(ctx, cx + wallW / 2 - 4, baseY - 20, 4, 17, wallShade);
  // Battlements
  for (let bx = cx - wallW / 2; bx < cx + wallW / 2; bx += 6) {
    rect(ctx, bx, baseY - 23, 4, 3, wallColor);
  }

  // Main arched gate doorway
  rect(ctx, cx - 7, baseY - 14, 14, 11, '#3b281c');
  rect(ctx, cx - 5, baseY - 16, 10, 2, '#3b281c');
  rect(ctx, cx - 1, baseY - 13, 1, 10, '#2a1b12');
  // Gate roof trim
  rect(ctx, cx - 9, baseY - 18, 18, 2, gold);

  // Side windows
  rect(ctx, cx - 19, baseY - 13, 4, 5, winColor);
  rect(ctx, cx + 15, baseY - 13, 4, 5, winColor);
  if (windowLit) {
    ctx.fillStyle = 'rgba(255, 210, 100, 0.22)';
    ctx.fillRect(cx - 21, baseY - 15, 8, 9);
    ctx.fillRect(cx + 13, baseY - 15, 8, 9);
  }

  // Tier 1 keep (always visible)
  rect(ctx, cx - 18, baseY - 38, 36, 19, wallColor);
  rect(ctx, cx - 18, baseY - 38, 3, 19, wallShade);
  rect(ctx, cx + 15, baseY - 38, 3, 19, wallShade);
  rect(ctx, cx - 10, baseY - 32, 4, 6, winColor);
  rect(ctx, cx + 6, baseY - 32, 4, 6, winColor);
  rect(ctx, cx - 2, baseY - 33, 4, 7, winColor);

  // Joglo-inspired tiered roof #1
  rect(ctx, cx - 23, baseY - 42, 46, 4, roofDark);
  rect(ctx, cx - 20, baseY - 46, 40, 4, roofMain);
  rect(ctx, cx - 15, baseY - 50, 30, 4, roofHi);

  // Lv 2+: Side watch turrets
  if (level >= 2) {
    for (const sx of [cx - 32, cx + 24]) {
      rect(ctx, sx, baseY - 34, 8, 14, wallColor);
      rect(ctx, sx + 2, baseY - 29, 4, 4, winColor);
      rect(ctx, sx - 2, baseY - 37, 12, 3, roofDark);
      rect(ctx, sx, baseY - 40, 8, 3, roofMain);
      rect(ctx, sx + 2, baseY - 43, 4, 3, gold);
    }
  }

  // Lv 3+: Second upper keep tier
  let spireBaseY = baseY - 50;
  if (level >= 3) {
    rect(ctx, cx - 12, baseY - 62, 24, 13, wallColor);
    rect(ctx, cx - 6, baseY - 58, 3, 5, winColor);
    rect(ctx, cx + 3, baseY - 58, 3, 5, winColor);
    rect(ctx, cx - 16, baseY - 65, 32, 3, roofDark);
    rect(ctx, cx - 13, baseY - 68, 26, 3, roofMain);
    rect(ctx, cx - 8, baseY - 71, 16, 3, roofHi);
    spireBaseY = baseY - 71;
  }

  // Lv 4+: Golden roof crown trim & fluttering side banners
  if (level >= 4) {
    rect(ctx, cx - 22, baseY - 43, 44, 1, gold);
    const wave = Math.sin(t * 5) > 0 ? 0 : 1;
    for (const bx of [cx - 28, cx + 27]) {
      rect(ctx, bx, baseY - 52, 1, 14, '#5a3a22');
      rect(ctx, bx + 1, baseY - 51 + wave, 6, 3, '#c9332b');
      rect(ctx, bx + 1, baseY - 50 + wave, 4, 1, gold);
    }
  }

  // Central golden spire & royal banner
  rect(ctx, cx - 2, spireBaseY - 5, 4, 5, gold);
  rect(ctx, cx, spireBaseY - 14, 1, 10, '#6e4e2a');
  const flagWave = Math.sin(t * 5.2) > 0 ? 0 : 1;
  rect(ctx, cx + 1, spireBaseY - 14, 8, 4, '#c9332b');
  rect(ctx, cx + 7, spireBaseY - 13 + flagWave, 4, 3, '#a8231c');
  rect(ctx, cx + 2, spireBaseY - 13, 4, 2, gold);

  // Lv 5: Subtle radiant golden aura behind spire
  if (level >= 5) {
    ctx.fillStyle = isNight
      ? 'rgba(255, 224, 120, 0.16)'
      : 'rgba(255, 235, 150, 0.18)';
    ctx.beginPath();
    ctx.arc(cx, spireBaseY - 8, 12 + Math.sin(t * 2) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Torches flanking main gate
  const flicker = Math.sin(t * 11) > 0 ? 0 : 1;
  for (const tx of [cx - 12, cx + 11]) {
    rect(ctx, tx, baseY - 11, 2, 7, '#5a3b22');
    rect(ctx, tx - 1, baseY - 13 - flicker, 4, 3, '#ff9824');
    rect(ctx, tx, baseY - 14, 2, 2, '#fff08a');
    if (windowLit) {
      ctx.fillStyle = 'rgba(255, 175, 65, 0.22)';
      ctx.beginPath();
      ctx.arc(tx + 1, baseY - 12, 9 + flicker, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawScholarTower(
  ctx: CanvasRenderingContext2D,
  progressRatio: number,
  windowLit: boolean,
  hasActive: boolean,
  t: number
) {
  const x = 64;
  const baseY = 104;
  const extraFloors = hasActive ? Math.floor(progressRatio * 3) : 0;
  const height = 20 + extraFloors * 9;

  // Base platform
  rect(ctx, x - 12, baseY - 2, 24, 4, '#6e604f');
  // Tower shaft
  rect(ctx, x - 8, baseY - height, 16, height, hasActive ? '#cfd7dc' : '#b7c0c7');
  rect(ctx, x - 8, baseY - height, 3, height, '#9aa6b0');
  rect(ctx, x + 5, baseY - height, 3, height, '#9aa6b0');
  // Arched door
  rect(ctx, x - 3, baseY - 8, 6, 8, '#4a3322');

  // Windows per floor
  const winColor = windowLit || hasActive ? '#7be3f6' : '#3d4f5c';
  for (let i = 0; i <= extraFloors; i++) {
    const wy = baseY - 16 - i * 9;
    if (wy > baseY - height + 2) {
      rect(ctx, x - 2, wy, 4, 5, winColor);
    }
  }
  // Conical Nusantara observatory roof
  const topY = baseY - height;
  rect(ctx, x - 11, topY - 3, 22, 3, '#1f5e6e');
  rect(ctx, x - 8, topY - 7, 16, 4, '#2a7f8e');
  rect(ctx, x - 5, topY - 11, 10, 4, '#3fa3b0');
  rect(ctx, x - 1, topY - 15, 2, 4, '#f0c857');
  if (hasActive && Math.sin(t * 2.5) > 0) {
    rect(ctx, x - 1, topY - 17, 2, 2, '#b8f7ff');
  }
}

function drawGardenSurau(
  ctx: CanvasRenderingContext2D,
  progressRatio: number,
  windowLit: boolean,
  isNight: boolean,
  t: number
) {
  const x = 250;
  const baseY = 104;
  // Lush grass patch
  rect(ctx, x - 24, baseY - 8, 48, 12, isNight ? '#244d31' : '#58a346');
  // Cozy wooden surau cottage
  rect(ctx, x - 14, baseY - 17, 28, 12, '#8b603b');
  rect(ctx, x - 12, baseY - 15, 24, 9, '#b58455');
  rect(ctx, x - 3, baseY - 13, 6, 7, '#4a311e');
  rect(ctx, x - 10, baseY - 13, 4, 4, windowLit ? '#ffe17d' : '#3a4a3f');
  rect(ctx, x + 6, baseY - 13, 4, 4, windowLit ? '#ffe17d' : '#3a4a3f');
  // Tiered green-brown roof
  rect(ctx, x - 17, baseY - 21, 34, 4, '#28593c');
  rect(ctx, x - 12, baseY - 25, 24, 4, '#36754e');
  rect(ctx, x - 6, baseY - 28, 12, 3, '#468f61');
  rect(ctx, x - 1, baseY - 31, 2, 3, '#e8c254');

  // Blooming flowers grow with progress
  const flowerCount = 4 + Math.round(progressRatio * 8);
  const colors = ['#f9f3d9', '#f79cb4', '#ffd166', '#98e2c6'];
  for (let i = 0; i < flowerCount; i++) {
    const fx = x - 21 + ((i * 11) % 42);
    const fy = baseY - 4 + (i % 3) * 3;
    const sway = Math.sin(t * 2 + i) > 0.5 ? 1 : 0;
    rect(ctx, fx, fy, 2, 2, colors[i % colors.length]);
    rect(ctx, fx + sway, fy + 1, 1, 1, '#2d6a4f');
  }
}

function drawGuildBarracks(
  ctx: CanvasRenderingContext2D,
  progressRatio: number,
  hasActive: boolean,
  t: number
) {
  const x = 66;
  const baseY = 140;
  // Timber barracks
  rect(ctx, x - 16, baseY - 15, 32, 13, '#7d5336');
  rect(ctx, x - 14, baseY - 13, 28, 11, '#a17049');
  rect(ctx, x - 4, baseY - 10, 8, 8, '#3d2719');
  rect(ctx, x - 19, baseY - 18, 38, 4, '#7a2520');
  rect(ctx, x - 15, baseY - 21, 30, 3, '#9e332b');
  // Red waving banner grows brighter with active progress
  const poleX = x + 17;
  const flagLen = 6 + Math.round(progressRatio * 4);
  const wave = Math.sin(t * 4.5) > 0 ? 0 : 1;
  rect(ctx, poleX, baseY - 30, 2, 28, '#54351f');
  rect(ctx, poleX + 2, baseY - 29 + wave, flagLen, 5, hasActive ? '#c9332b' : '#8d433e');
  rect(ctx, poleX + 3, baseY - 27 + wave, flagLen - 3, 1, '#f0c857');
  // Training dummy
  rect(ctx, x - 24, baseY - 10, 2, 9, '#614128');
  rect(ctx, x - 26, baseY - 8, 6, 2, '#614128');
  rect(ctx, x - 25, baseY - 12, 4, 4, '#c7a274');
}

function drawSleepwalkerGhosts(
  ctx: CanvasRenderingContext2D,
  progressRatio: number,
  t: number
) {
  const ghostCount = progressRatio >= 0.7 ? 1 : progressRatio >= 0.35 ? 2 : 3;
  const basePositions = [
    { x: 142, y: 152 },
    { x: 178, y: 155 },
    { x: 160, y: 161 },
  ];

  for (let i = 0; i < ghostCount; i++) {
    const p = basePositions[i];
    const gx = Math.round(p.x + Math.sin(t * 1.4 + i * 2) * 5);
    const gy = Math.round(p.y + Math.cos(t * 2.1 + i * 1.5) * 2.5);
    ctx.save();
    ctx.globalAlpha = Math.max(0.35, 0.9 - progressRatio * 0.45);
    // Cute cozy pixel sleepwalker ghost
    rect(ctx, gx - 4, gy - 9, 8, 8, '#7c53a8');
    rect(ctx, gx - 3, gy - 11, 6, 2, '#9970c4');
    rect(ctx, gx - 4, gy - 1, 2, 2, '#64408a');
    rect(ctx, gx - 1, gy - 1, 2, 2, '#64408a');
    rect(ctx, gx + 2, gy - 1, 2, 2, '#64408a');
    // Sleepy glowing eyes
    rect(ctx, gx - 2, gy - 7, 2, 1, '#f3e8ff');
    rect(ctx, gx + 1, gy - 7, 2, 1, '#f3e8ff');
    ctx.restore();
  }
}

function drawVioletMist(
  ctx: CanvasRenderingContext2D,
  progressRatio: number,
  t: number
) {
  const alpha = Math.max(0.12, 0.55 - progressRatio * 0.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 4; i++) {
    const mx = 236 + ((i * 17 + Math.sin(t * 0.7 + i) * 10) % 58);
    const my = 114 + (i % 2) * 9 + Math.cos(t * 0.9 + i) * 2;
    rect(ctx, mx - 12, my - 3, 24, 6, '#9c7eb8');
    rect(ctx, mx - 8, my - 5, 16, 3, '#c4a8de');
  }
  ctx.restore();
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

    const avgRatio = (list: Campaign[]) => {
      if (list.length === 0) return 0;
      const sum = list.reduce(
        (acc, c) => acc + Math.min(1, c.progress_days / c.target_days),
        0
      );
      return sum / list.length;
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

    return {
      hasThreat: threats.length > 0,
      threatRatio: avgRatio(threats),
      hasFog: fogs.length > 0,
      fogRatio: avgRatio(fogs),
      hasTower: towers.length > 0,
      towerRatio: avgRatio(towers),
      gardenRatio: avgRatio(gardens),
      hasGuild: guilds.length > 0,
      guildRatio: avgRatio(guilds),
      unresolvedThreats,
      hasMissToday: missIds.size > 0 && !isTruceActive,
      monumentsCount: monuments.length,
    };
  }, [campaigns, todayLogs, monuments.length, isTruceActive]);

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

    const villagers: Villager[] = [
      { x: 112, y: 122, minX: 90, maxX: 152, speed: 12, dir: 1, shirt: '#d96b43', sarong: '#4f3a2a', hair: '#2a1c14', phaseOffset: 0 },
      { x: 146, y: 128, minX: 118, maxX: 196, speed: 10, dir: -1, shirt: '#3c8d7a', sarong: '#6c4932', hair: '#2a1c14', hat: '#e8d5a8', phaseOffset: 1.2 },
      { x: 190, y: 122, minX: 158, maxX: 224, speed: 11, dir: 1, shirt: '#d9a441', sarong: '#3b4a5e', hair: '#2a1c14', phaseOffset: 2.3 },
      { x: 228, y: 108, minX: 210, maxX: 268, speed: 9, dir: -1, shirt: '#5b8a4b', sarong: '#614330', hair: '#2a1c14', hat: '#f4f4f4', phaseOffset: 3.1 },
      { x: 76, y: 146, minX: 52, maxX: 128, speed: 13, dir: 1, shirt: '#b83c35', sarong: '#3a2d24', hair: '#2a1c14', phaseOffset: 4.0 },
      { x: 162, y: 116, minX: 132, maxX: 188, speed: 8.5, dir: -1, shirt: '#4979a8', sarong: '#5a3d29', hair: '#2a1c14', phaseOffset: 5.1 },
      { x: 260, y: 126, minX: 226, maxX: 292, speed: 9.5, dir: 1, shirt: '#9c5a7a', sarong: '#3d312a', hair: '#2a1c14', hat: '#e8d5a8', phaseOffset: 0.7 },
    ];

    const stars = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 47 + 13) % VIRTUAL_W,
      y: (i * 23 + 7) % 58,
      phase: i * 1.3,
    }));

    const fireflies = Array.from({ length: 12 }, (_, i) => ({
      x: 24 + ((i * 29) % 276),
      y: 96 + ((i * 17) % 62),
      phase: i * 0.9,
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
      const { currentPhase: phase, castleLevel: lvl, isTruceActive: truce, stateSnapshot: snap, activeEvent: ev } = dataRef.current;
      const pal = PHASE_PALETTES[phase];
      const isNight = phase === 'night';

      octx.imageSmoothingEnabled = false;

      // 1. Sky gradient
      const skyGrad = octx.createLinearGradient(0, 0, 0, 86);
      skyGrad.addColorStop(0, pal.skyTop);
      skyGrad.addColorStop(0.6, pal.skyMid);
      skyGrad.addColorStop(1, pal.skyBottom);
      octx.fillStyle = skyGrad;
      octx.fillRect(0, 0, VIRTUAL_W, 92);

      // 2. Stars (dusk/night)
      if (pal.showStars) {
        for (const s of stars) {
          const twinkle = Math.sin(t * 2.2 + s.phase);
          if (twinkle > -0.2) {
            rect(octx, s.x, s.y, twinkle > 0.65 ? 2 : 1, twinkle > 0.65 ? 2 : 1, isNight ? '#fff8d4' : '#ffe6bd');
          }
        }
      }

      // 3. Sun or Moon
      if (phase === 'night') {
        rect(octx, 260, 20, 12, 12, '#f9f2d4');
        rect(ctxOr(octx), 264, 18, 10, 10, pal.skyTop); // crescent cutout
      } else if (phase === 'dusk') {
        rect(octx, 252, 46, 16, 16, '#ffd27d');
        rect(octx, 254, 48, 12, 12, '#fff0b8');
      } else if (phase === 'morning') {
        rect(octx, 44, 34, 14, 14, '#ffe194');
        rect(octx, 46, 36, 10, 10, '#fff7d4');
      } else {
        rect(octx, 246, 18, 14, 14, '#ffe37c');
        rect(octx, 248, 20, 10, 10, '#fffbe0');
      }

      // 4. Drifting pixel clouds
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 92 + t * (3.5 + i * 0.7)) % (VIRTUAL_W + 44)) - 22;
        const cy = 22 + (i % 2) * 14;
        rect(octx, cx, cy, 20, 5, pal.cloudColor);
        rect(ctxOr(octx), cx + 4, cy - 3, 12, 3, pal.cloudColor);
      }

      // 5. Layered Nusantara mountains
      for (let x = 0; x < VIRTUAL_W; x += 2) {
        const h1 = Math.round(14 + Math.sin(x * 0.032) * 9 + Math.cos(x * 0.075) * 4);
        rect(octx, x, 84 - h1, 2, h1 + 10, pal.mtFar);
        const h2 = Math.round(9 + Math.sin(x * 0.045 + 1.4) * 6 + Math.cos(x * 0.09) * 3);
        rect(octx, x, 92 - h2, 2, h2 + 12, pal.mtNear);
      }

      // 6. Rolling meadow ground
      rect(octx, 0, 88, VIRTUAL_W, 12, pal.grassTop);
      rect(octx, 0, 98, VIRTUAL_W, 82, pal.grassBase);
      // Subtle grass tuft texture
      for (let i = 0; i < 36; i++) {
        const gx = (i * 37 + 11) % VIRTUAL_W;
        const gy = 104 + ((i * 29) % 70);
        rect(octx, gx, gy, 3, 1, pal.grassShade);
        rect(octx, gx + 1, gy - 1, 1, 1, pal.grassTop);
      }

      // 7. River running diagonally on right side + wooden bridge
      rect(octx, 214, 126, 106, 16, pal.river);
      rect(octx, 204, 134, 24, 18, pal.river);
      rect(octx, 198, 146, 20, 34, pal.river);
      // River ripples
      for (let i = 0; i < 7; i++) {
        const rx = 216 + ((i * 15 + Math.floor(t * 9)) % 92);
        const ry = 130 + (i % 3) * 4;
        rect(octx, rx, ry, 5, 1, pal.riverLight);
      }

      // 8. Cobblestone road network & southern gate
      rect(octx, 146, 98, 28, 82, pal.road);
      rect(octx, 144, 98, 2, 82, pal.roadEdge);
      rect(octx, 174, 98, 2, 82, pal.roadEdge);
      // Cross path to tower, barracks & garden
      rect(octx, 56, 118, 210, 11, pal.road);
      rect(octx, 56, 116, 210, 2, pal.roadEdge);
      rect(octx, 56, 129, 210, 2, pal.roadEdge);
      // Wooden bridge planks over river
      rect(octx, 214, 117, 26, 14, '#8c5d36');
      for (let px = 216; px < 239; px += 4) {
        rect(octx, px, 117, 1, 14, '#5a3a20');
      }
      // Stone courtyard plaza in front of castle
      rect(octx, 120, 96, 80, 16, '#c7b293');
      rect(octx, 120, 96, 80, 2, '#9e8869');

      // 9. Background trees
      drawTree(octx, 22, 102, 'palm', isNight);
      drawTree(octx, 36, 110, 'round', isNight);
      drawTree(octx, 94, 104, 'round', isNight);
      drawTree(octx, 206, 102, 'palm', isNight);
      drawTree(octx, 294, 104, 'palm', isNight);
      drawTree(octx, 284, 114, 'round', isNight);
      drawTree(octx, 28, 146, 'bush', isNight);
      drawTree(octx, 110, 154, 'bush', isNight);
      drawTree(octx, 296, 162, 'bush', isNight);

      // 10. Archetype zones
      drawScholarTower(octx, snap.towerRatio, pal.windowLit, snap.hasTower, t);
      drawGardenSurau(octx, snap.gardenRatio, pal.windowLit, isNight, t);
      drawCastle(octx, lvl, pal.windowLit, isNight, t);
      drawGuildBarracks(octx, snap.guildRatio, snap.hasGuild, t);

      // 11. Golden Courtyard Monuments (spawned for completed campaigns)
      const monumentSlots = [
        { x: 128, y: 109 },
        { x: 192, y: 109 },
        { x: 112, y: 111 },
        { x: 208, y: 111 },
        { x: 140, y: 112 },
        { x: 180, y: 112 },
      ];
      for (let i = 0; i < Math.min(snap.monumentsCount, monumentSlots.length); i++) {
        const slot = monumentSlots[i];
        drawMonument(octx, slot.x, slot.y, t);
      }

      // 12. Southern gate stone pillars
      rect(octx, 138, 140, 8, 16, '#8f7d67');
      rect(octx, 174, 140, 8, 16, '#8f7d67');
      rect(octx, 137, 138, 10, 3, '#b5a188');
      rect(octx, 173, 138, 10, 3, '#b5a188');

      // 13. Reactive Pixel Villagers
      const eventAge = ev ? (Date.now() - ev.timestamp) / 1000 : 99;
      const celebrating = ev && (ev.kind === 'done' || ev.kind === 'monument') && eventAge < 3.5;
      const worried = ev && ev.kind === 'miss' && eventAge < 3.5;

      for (const v of villagers) {
        const slowFactor = snap.unresolvedThreats ? 0.55 : 1;
        const speedMult = worried ? 0.25 : celebrating ? 1.35 : slowFactor;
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
          : Math.abs(Math.sin(t * 4.5 + v.phaseOffset)) * 1.2;
        const vx = Math.round(v.x);
        const vy = Math.round(v.y - hop);

        // Shadow
        rect(octx, vx - 2, v.y + 1, 5, 1, 'rgba(30,20,10,0.28)');
        // Legs / sarong
        rect(octx, vx - 2, vy - 3, 4, 4, v.sarong);
        // Body
        rect(octx, vx - 2, vy - 7, 4, 4, v.shirt);
        // Head
        rect(octx, vx - 2, vy - 11, 4, 4, '#d9a47c');
        rect(octx, vx - 2, vy - 12, 4, 2, v.hat || v.hair);
        // Eyes
        rect(octx, v.dir === 1 ? vx + 1 : vx - 1, vy - 9, 1, 1, '#261710');

        // Villager reaction icons
        if (celebrating && Math.sin(t * 6 + v.phaseOffset) > -0.1) {
          rect(octx, vx - 1, vy - 16, 1, 1, '#ff5c77');
          rect(octx, vx + 1, vy - 16, 1, 1, '#ff5c77');
          rect(octx, vx, vy - 15, 1, 1, '#ff5c77');
        } else if (worried) {
          rect(octx, vx, vy - 16, 1, 3, '#f59e0b');
          rect(octx, vx, vy - 12, 1, 1, '#f59e0b');
        } else if (snap.unresolvedThreats && Math.sin(t * 1.8 + v.phaseOffset) > 0.65) {
          // Subtle drowsy pixel dot above villager
          rect(octx, vx + 2, vy - 15, 2, 1, '#d8b4fe');
          rect(octx, vx + 4, vy - 17, 2, 1, '#c084fc');
        }
      }

      // 14. Active Threat Ghosts & Violet Mist
      if (snap.hasThreat) {
        drawSleepwalkerGhosts(octx, snap.threatRatio, t);
      }
      if (snap.hasFog) {
        drawVioletMist(octx, snap.fogRatio, t);
      }

      // 15. Blue Protective Truce Shield over southern gate
      if (truce) {
        const pulse = 0.22 + Math.sin(t * 3.2) * 0.06;
        octx.save();
        octx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
        octx.beginPath();
        octx.arc(160, 150, 32, Math.PI, 0, false);
        octx.lineTo(192, 164);
        octx.lineTo(128, 164);
        octx.closePath();
        octx.fill();

        octx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
        octx.lineWidth = 1.5;
        octx.beginPath();
        octx.arc(160, 150, 32, Math.PI, 0, false);
        octx.stroke();

        // Sparkle pixels along shield arc
        for (let i = 0; i < 5; i++) {
          const ang = Math.PI + ((i + 0.5) / 5) * Math.PI + Math.sin(t + i) * 0.08;
          const sx = Math.round(160 + Math.cos(ang) * 32);
          const sy = Math.round(150 + Math.sin(ang) * 32);
          rect(octx, sx, sy, 2, 2, '#e0f2fe');
        }
        octx.restore();
      }

      // 16. Fireflies (dusk/night)
      if (pal.showFireflies) {
        for (const f of fireflies) {
          const fx = Math.round(f.x + Math.sin(t * 1.1 + f.phase) * 6);
          const fy = Math.round(f.y + Math.cos(t * 1.5 + f.phase) * 4);
          if (Math.sin(t * 3.5 + f.phase) > 0.1) {
            rect(octx, fx, fy, 1, 1, '#fff380');
          }
        }
      }

      // 17. Atmospheric phase tint
      if (pal.tint !== 'rgba(255, 255, 255, 0)') {
        octx.fillStyle = pal.tint;
        octx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);
      }

      // 18. Unmistakable Feedback: Spotlight Ring + Vertical Light Beam + Floating Callout
      if (ev && eventAge < 3.6) {
        const targetCenter =
          ev.archetype === 'castle'
            ? { x: 160, y: 102 }
            : ARCHETYPE_META[ev.archetype].zoneCenter;

        const fade = Math.max(0, 1 - eventAge / 3.6);
        const beamColor =
          ev.kind === 'done' || ev.kind === 'monument'
            ? `rgba(253, 224, 71, ${fade * 0.48})`
            : ev.kind === 'truce'
              ? `rgba(56, 189, 248, ${fade * 0.52})`
              : `rgba(192, 132, 252, ${fade * 0.45})`;

        // Vertical light beam
        octx.save();
        octx.fillStyle = beamColor;
        octx.fillRect(
          Math.round(targetCenter.x - 10),
          0,
          20,
          Math.round(targetCenter.y + 8)
        );

        // Animated spotlight ring
        const ringR = 8 + ((eventAge * 26) % 24);
        octx.strokeStyle =
          ev.kind === 'done' || ev.kind === 'monument'
            ? `rgba(254, 240, 138, ${fade})`
            : ev.kind === 'truce'
              ? `rgba(186, 230, 253, ${fade})`
              : `rgba(216, 180, 254, ${fade})`;
        octx.lineWidth = 1.5;
        octx.beginPath();
        octx.ellipse(targetCenter.x, targetCenter.y + 2, ringR, ringR * 0.45, 0, 0, Math.PI * 2);
        octx.stroke();

        // Floating crisp callout text directly on canvas
        const floatY = Math.max(18, targetCenter.y - 26 - eventAge * 9);
        octx.font = 'bold 9px monospace';
        octx.textAlign = 'center';
        octx.globalAlpha = Math.min(1, fade * 1.4);
        octx.fillStyle = 'rgba(28, 19, 12, 0.85)';
        octx.fillText(ev.calloutText, targetCenter.x + 1, floatY + 1);
        octx.fillStyle =
          ev.kind === 'done' || ev.kind === 'monument'
            ? '#fef08a'
            : ev.kind === 'truce'
              ? '#bae6fd'
              : '#f5d0fe';
        octx.fillText(ev.calloutText, targetCenter.x, floatY);
        octx.restore();
      }

      // 19. Blit 320x180 offscreen canvas with proportional bottom-anchored cover-fit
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
    const hideTimer = window.setTimeout(() => setVisibleToastId(null), 5200);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [activeEvent]);

  const showToast = Boolean(activeEvent && visibleToastId === activeEvent.id);

  return (
    <div className="wood-card overflow-hidden rounded-2xl">
      {/* Compact top control bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5d5bc] bg-[#f7efe0] px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="font-pixel rounded-md bg-[#5c3a21] px-2 py-0.5 text-[10px] tracking-wide text-amber-100">
            LV.{castleLevel}
          </span>
          <span className="flex items-center gap-1 text-xs font-semibold text-[#4a321f]">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            {monuments.length} Monumen
          </span>
          {isTruceActive && (
            <span className="flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800 border border-sky-300">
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
                    ? 'bg-[#5c3a21] text-amber-100 shadow-sm'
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
            title={muted ? 'Nyalakan efek suara 8-bit' : 'Bisukan efek suara 8-bit'}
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

      {/* Living pixel art viewport */}
      <div className="relative h-[195px] w-full overflow-hidden bg-[#2b2a3b] sm:h-[235px] lg:h-[340px]">
        <canvas
          ref={visibleCanvasRef}
          className="pixelated block h-full w-full"
          aria-label="Peta hidup Kerajaan Habit pixel art"
        />

        {/* Subtle current time badge */}
        <div className="pointer-events-none absolute top-2 left-2 rounded-md bg-[#2c1d12]/70 px-2 py-0.5 text-[10px] font-semibold text-amber-100 backdrop-blur-[2px]">
          {getPhaseLabel(currentPhase)}
          {phaseMode === 'auto' ? ' (Otomatis)' : ''}
        </div>

        {/* 2-line visual change toast banner */}
        {showToast && activeEvent && (
          <div
            key={activeEvent.id}
            className={`animate-toast absolute right-2 bottom-2 left-2 rounded-xl border px-3 py-2 text-xs shadow-lg backdrop-blur-sm ${
              activeEvent.kind === 'done' || activeEvent.kind === 'monument'
                ? 'border-amber-400/80 bg-[#2b1f14]/90 text-amber-50'
                : activeEvent.kind === 'truce'
                  ? 'border-sky-300/80 bg-[#0f2942]/90 text-sky-50'
                  : 'border-violet-300/80 bg-[#2b1e38]/90 text-violet-50'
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

// Helper kept local to avoid cluttering draw calls
function ctxOr(ctx: CanvasRenderingContext2D) {
  return ctx;
}
