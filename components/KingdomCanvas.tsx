'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  computeVisualStage,
  getLocalHour,
  getPhaseFromHour,
  getPhaseLabel,
} from '@/lib/dates';
import {
  ALL_BUILD_SLOTS,
  ALL_SIDEVIEW_SPRITE_KEYS,
  buildHorizontalDoors,
  BUILDING_VISIT_BUBBLES,
  formatSlotLabel,
  FORT_OFFSET,
  getCampaignSpriteKey,
  getMonumentSpriteKey,
  getSpritePublicPath,
  GROUND_Y,
  isTileAvailable,
  isValidBuildSlot,
  SAD_BUBBLES,
  slotToWorldX,
  VILLAGER_PROFILES,
  WORLD_LEFT,
  WORLD_RIGHT,
  worldXToNearestBuildSlot,
  type BuildingDoorInfo,
  type GridCoord,
  type VillagerProfile,
} from '@/lib/sideview-map';
import type {
  Campaign,
  DailyLog,
  DayPhase,
  DayPhaseMode,
  Monument,
  VisualFeedbackEvent,
} from '@/lib/types';

export type MapMode =
  | { kind: 'inspect' }
  | { kind: 'place'; label: string }
  | { kind: 'move-campaign'; id: string; label: string }
  | { kind: 'move-monument'; id: string; label: string }
  | { kind: 'rebuild-monument'; id: string; label: string };

export interface InspectedSelection {
  kind: 'campaign' | 'monument';
  id: string;
}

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
  mapMode: MapMode;
  inspectedSelection?: InspectedSelection | null;
  onCancelMapMode: () => void;
  onAutoPickTile: () => void;
  onPickGridTile: (gx: number, gy: number) => void;
  onSelectBuilding: (sel: InspectedSelection) => void;
}

type VillagerLifeState =
  | 'entering'
  | 'roaming'
  | 'idle'
  | 'walking_to_door'
  | 'visiting'
  | 'exiting';

interface VillagerEntity {
  id: number;
  profile: VillagerProfile;
  state: VillagerLifeState;
  x: number;
  targetX: number;
  facing: 1 | -1;
  speed: number;
  walkFrameAccum: number;
  idleTimer: number;
  bubbleText: string | null;
  bubbleTimer: number;
  bubbleMaxDuration: number;
  roamTimeLeft: number;
  visitTimer: number;
  visitDoor: BuildingDoorInfo | null;
  lastVisitedId: string | null;
  visitCooldown: number;
  exitSide: 1 | -1;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'dust' | 'sparkle' | 'ember';
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
  hue: 'firefly' | 'petal' | 'leaf';
}

interface FloatingCallout {
  text: string;
  wx: number;
  wy: number;
  life: number;
  maxLife: number;
  color: string;
}

interface HitBox {
  kind: 'campaign' | 'monument';
  id: string;
  wx0: number;
  wx1: number;
  wy0: number;
  wy1: number;
  label: string;
  anchorWx: number;
  topWy: number;
}

interface LightSource {
  wx: number;
  wy: number;
  radius: number;
  color: string;
  intensity: number;
  flicker?: number;
}

interface BubbleRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface SideViewPalette {
  skyBands: string[];
  mtFar: string;
  mtFarHi: string;
  mtMid: string;
  hazeColor: string;
  forestBack: string;
  forestFront: string;
  grassTop: string;
  grassLip: string;
  grassTuft: string;
  roadTop: string;
  roadStoneA: string;
  roadStoneB: string;
  earthBase: string;
  earthStone: string;
  earthDark: string;
  waterTop: string;
  waterDeep: string;
  waterTint: string;
  foamColor: string;
  glintColor: string;
  cloudHi: string;
  cloudMid: string;
  cloudShade: string;
  celestial: 'sun' | 'moon';
  celestialColor: string;
  celestialHalo: string;
  starAlpha: number;
  lightFactor: number;
  showFireflies: boolean;
  ambientWash: string | null;
}

const PHASE_PALETTES: Record<DayPhase, SideViewPalette> = {
  morning: {
    skyBands: ['#3c8fb8', '#68bcd2', '#a8dce0', '#f6e1b8', '#fdecc8'],
    mtFar: '#6b94ad',
    mtFarHi: '#8bb4c4',
    mtMid: '#527e82',
    hazeColor: 'rgba(255, 232, 186, 0.24)',
    forestBack: '#366656',
    forestFront: '#285242',
    grassTop: '#6ab064',
    grassLip: '#4c8e50',
    grassTuft: '#84c96d',
    roadTop: '#c9b69a',
    roadStoneA: '#dfd0b8',
    roadStoneB: '#b49e83',
    earthBase: '#6b4d3e',
    earthStone: '#86786e',
    earthDark: '#4a352e',
    waterTop: '#2f6f96',
    waterDeep: '#1d4463',
    waterTint: 'rgba(26, 62, 92, 0.42)',
    foamColor: 'rgba(214, 245, 248, 0.52)',
    glintColor: '#fff2c2',
    cloudHi: '#fff6e0',
    cloudMid: '#ebd8be',
    cloudShade: '#9ecad6',
    celestial: 'sun',
    celestialColor: '#fff4c4',
    celestialHalo: 'rgba(255, 224, 150, 0.34)',
    starAlpha: 0,
    lightFactor: 0.45,
    showFireflies: false,
    ambientWash: 'rgba(255, 224, 168, 0.06)',
  },
  day: {
    skyBands: ['#1d84b5', '#3eaad0', '#79cde0', '#b7e7ea', '#e8f5e9'],
    mtFar: '#598fae',
    mtFarHi: '#78aec4',
    mtMid: '#437988',
    hazeColor: 'rgba(220, 246, 245, 0.18)',
    forestBack: '#2d6552',
    forestFront: '#214d3d',
    grassTop: '#62aa5a',
    grassLip: '#438546',
    grassTuft: '#82c868',
    roadTop: '#cbb79b',
    roadStoneA: '#e2d2b9',
    roadStoneB: '#b39e84',
    earthBase: '#664839',
    earthStone: '#8c7e74',
    earthDark: '#47322b',
    waterTop: '#256c94',
    waterDeep: '#174363',
    waterTint: 'rgba(18, 56, 86, 0.38)',
    foamColor: 'rgba(205, 242, 250, 0.50)',
    glintColor: '#e9fbff',
    cloudHi: '#fffdf7',
    cloudMid: '#e4eef0',
    cloudShade: '#98c7d8',
    celestial: 'sun',
    celestialColor: '#fff9d6',
    celestialHalo: 'rgba(255, 246, 196, 0.28)',
    starAlpha: 0,
    lightFactor: 0.28,
    showFireflies: false,
    ambientWash: null,
  },
  dusk: {
    skyBands: ['#3c3663', '#6d4e7d', '#b86878', '#e6946b', '#f8cb92'],
    mtFar: '#5d4773',
    mtFarHi: '#8a6085',
    mtMid: '#433859',
    hazeColor: 'rgba(244, 169, 124, 0.22)',
    forestBack: '#2f3d44',
    forestFront: '#202d33',
    grassTop: '#567a4e',
    grassLip: '#3d5a3f',
    grassTuft: '#759c5b',
    roadTop: '#b3967c',
    roadStoneA: '#c9ad93',
    roadStoneB: '#8e7463',
    earthBase: '#523834',
    earthStone: '#6b5a59',
    earthDark: '#362528',
    waterTop: '#3e3d66',
    waterDeep: '#1f2342',
    waterTint: 'rgba(42, 32, 68, 0.44)',
    foamColor: 'rgba(246, 196, 152, 0.40)',
    glintColor: '#ffd494',
    cloudHi: '#ffe2ba',
    cloudMid: '#e9a585',
    cloudShade: '#7a5882',
    celestial: 'sun',
    celestialColor: '#ffd38a',
    celestialHalo: 'rgba(255, 168, 96, 0.38)',
    starAlpha: 0.45,
    lightFactor: 0.92,
    showFireflies: true,
    ambientWash: 'rgba(66, 36, 92, 0.14)',
  },
  night: {
    skyBands: ['#121329', '#1b1d3d', '#282652', '#3a3264', '#4d3f75'],
    mtFar: '#222142',
    mtFarHi: '#34315e',
    mtMid: '#191b33',
    hazeColor: 'rgba(72, 64, 118, 0.18)',
    forestBack: '#182b30',
    forestFront: '#111f24',
    grassTop: '#2a5042',
    grassLip: '#1e3a32',
    grassTuft: '#3c6e58',
    roadTop: '#7d6e68',
    roadStoneA: '#948379',
    roadStoneB: '#5f5455',
    earthBase: '#33252d',
    earthStone: '#4a404f',
    earthDark: '#201822',
    waterTop: '#161e3b',
    waterDeep: '#0d1329',
    waterTint: 'rgba(14, 18, 42, 0.48)',
    foamColor: 'rgba(130, 156, 206, 0.30)',
    glintColor: '#b8d4ff',
    cloudHi: '#5a5282',
    cloudMid: '#3a3560',
    cloudShade: '#23203d',
    celestial: 'moon',
    celestialColor: '#fff6d6',
    celestialHalo: 'rgba(190, 214, 255, 0.24)',
    starAlpha: 1.0,
    lightFactor: 1.25,
    showFireflies: true,
    ambientWash: 'rgba(18, 16, 48, 0.24)',
  },
};

const ZOOM_MIN = 0.75;
const ZOOM_MAX = 2.0;

// Deterministic sky stars
const STARS = Array.from({ length: 68 }, (_, i) => ({
  x: ((i * 97 + 23) % 1000) / 1000,
  y: ((i * 61 + 11) % 1000) / 1000 * 0.52,
  size: i % 5 === 0 ? 2 : 1,
  speed: 1.5 + (i % 7) * 0.55,
  phase: i * 1.13,
}));

// Deterministic clouds
const CLOUDS = Array.from({ length: 9 }, (_, i) => ({
  baseX: i * 240 - 200,
  yRatio: 0.14 + (i % 3) * 0.11 + (i % 2) * 0.03,
  scale: (i % 3 === 0 ? 1.5 : 1.0) as number,
  speed: 4.5 + (i % 4) * 2.2,
}));

// Deterministic scenic background trees placed outside & between building slots
const SCENIC_TREES = [
  { wx: -1308, key: 'decor/banyan_tree', w: 94, h: 98 },
  { wx: -1255, key: 'decor/palm_tree', w: 72, h: 86 },
  { wx: -1086, key: 'decor/palm_tree', w: 74, h: 88 },
  { wx: -918, key: 'decor/flower_bush', w: 42, h: 36 },
  { wx: -782, key: 'decor/banyan_tree', w: 86, h: 90 },
  { wx: -504, key: 'decor/palm_tree', w: 72, h: 86 },
  { wx: -266, key: 'decor/flower_bush', w: 40, h: 34 },
  { wx: -118, key: 'decor/palm_tree', w: 74, h: 88 },
  { wx: 118, key: 'decor/palm_tree', w: 74, h: 88 },
  { wx: 266, key: 'decor/flower_bush', w: 40, h: 34 },
  { wx: 504, key: 'decor/palm_tree', w: 72, h: 86 },
  { wx: 782, key: 'decor/banyan_tree', w: 86, h: 90 },
  { wx: 918, key: 'decor/flower_bush', w: 42, h: 36 },
  { wx: 1086, key: 'decor/palm_tree', w: 74, h: 88 },
  { wx: 1255, key: 'decor/palm_tree', w: 72, h: 86 },
  { wx: 1308, key: 'decor/banyan_tree', w: 94, h: 98 },
];

// Roadside lanterns & royal banner posts flanking the kingdom avenue
const LANTERN_POSITIONS = [
  -1052, -854, -646, -406, -138, 138, 406, 646, 854, 1052,
];

const BANNER_POSITIONS = [-950, -542, -166, 166, 542, 950];

const WALK_FRAME_W = 38;
const WALK_FRAME_H = 48;
const WALK_FRAME_ORDER = [1, 2, 3, 0] as const;
const BUBBLE_DURATION = 3.5;
const BUBBLE_FADE_IN = 0.25;
const BUBBLE_FADE_OUT = 0.65;

let nextVillagerId = 1;

function pickCozySpeed(profileIdx: number): number {
  return Number((16 + ((profileIdx * 1.9 + Math.random() * 2.2) % 8)).toFixed(2));
}

function spawnVillager(
  atGate: boolean,
  profileIdx: number
): VillagerEntity {
  const profile = VILLAGER_PROFILES[profileIdx % VILLAGER_PROFILES.length];
  if (atGate) {
    const enterLeft = profileIdx % 2 === 0;
    const spawnX = enterLeft ? -FORT_OFFSET - 115 : FORT_OFFSET + 115;
    const insideX = enterLeft ? -FORT_OFFSET + 160 : FORT_OFFSET - 160;
    return {
      id: nextVillagerId++,
      profile,
      state: 'entering',
      x: spawnX,
      targetX: insideX,
      facing: enterLeft ? 1 : -1,
      speed: pickCozySpeed(profileIdx),
      walkFrameAccum: (profileIdx * 0.7) % 4,
      idleTimer: 0,
      bubbleText: null,
      bubbleTimer: 0,
      bubbleMaxDuration: BUBBLE_DURATION,
      roamTimeLeft: 32 + Math.random() * 28,
      visitTimer: 0,
      visitDoor: null,
      lastVisitedId: null,
      visitCooldown: 4 + Math.random() * 6,
      exitSide: enterLeft ? 1 : -1,
    };
  }

  const startX = -460 + (profileIdx * 104) % 920;
  const goRight = profileIdx % 2 === 0;
  const targetX = Math.max(-980, Math.min(980, startX + (goRight ? 210 : -210)));

  return {
    id: nextVillagerId++,
    profile,
    state: profileIdx % 4 === 2 ? 'idle' : 'roaming',
    x: startX,
    targetX,
    facing: goRight ? 1 : -1,
    speed: pickCozySpeed(profileIdx),
    walkFrameAccum: (profileIdx * 0.9) % 4,
    idleTimer: profileIdx % 4 === 2 ? 2.0 + Math.random() * 2.5 : 0,
    bubbleText: null,
    bubbleTimer: 0,
    bubbleMaxDuration: BUBBLE_DURATION,
    roamTimeLeft: 28 + Math.random() * 34,
    visitTimer: 0,
    visitDoor: null,
    lastVisitedId: null,
    visitCooldown: 3 + Math.random() * 6,
    exitSide: profileIdx % 2 === 0 ? 1 : -1,
  };
}

function getBuildingDrawSize(spriteKey: string): { w: number; h: number } {
  if (spriteKey === 'buildings/keraton') return { w: 198, h: 148 };
  if (spriteKey === 'buildings/tower_t3') return { w: 108, h: 128 };
  if (spriteKey === 'buildings/tower_t2') return { w: 104, h: 110 };
  if (spriteKey === 'buildings/tower_t1') return { w: 98, h: 94 };
  if (spriteKey === 'buildings/barracks_t3') return { w: 122, h: 112 };
  if (spriteKey === 'buildings/barracks_t2') return { w: 110, h: 104 };
  if (spriteKey === 'buildings/barracks_t1') return { w: 106, h: 92 };
  if (spriteKey === 'buildings/surau_t3') return { w: 116, h: 112 };
  if (spriteKey === 'buildings/spring_t3') return { w: 116, h: 112 };
  if (spriteKey === 'buildings/treasury_t3') return { w: 116, h: 110 };
  if (spriteKey === 'buildings/treasury_t2') return { w: 114, h: 100 };
  if (spriteKey === 'buildings/surau_t2') return { w: 112, h: 104 };
  if (spriteKey === 'buildings/spring_t2') return { w: 112, h: 100 };
  return { w: 102, h: 92 };
}

function drawPixelCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  pal: SideViewPalette
) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  const s = scale;
  ctx.fillStyle = pal.cloudShade;
  ctx.fillRect(cx + 4 * s, cy + 7 * s, 54 * s, 4 * s);
  ctx.fillStyle = pal.cloudMid;
  ctx.fillRect(cx, cy + 3 * s, 60 * s, 5 * s);
  ctx.fillRect(cx + 8 * s, cy - 3 * s, 40 * s, 7 * s);
  ctx.fillRect(cx + 18 * s, cy - 8 * s, 22 * s, 6 * s);
  ctx.fillStyle = pal.cloudHi;
  ctx.fillRect(cx + 3 * s, cy + 2 * s, 32 * s, 2 * s);
  ctx.fillRect(cx + 10 * s, cy - 3 * s, 28 * s, 3 * s);
  ctx.fillRect(cx + 20 * s, cy - 7 * s, 14 * s, 2 * s);
}

function drawHoverLabelPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  sx: number,
  topSy: number,
  canvasW: number
) {
  ctx.save();
  ctx.font = 'bold 11px "Plus Jakarta Sans", system-ui, sans-serif';
  const tw = Math.ceil(ctx.measureText(text).width);
  const pw = tw + 18;
  const ph = 22;
  const bx = Math.round(Math.max(6, Math.min(canvasW - pw - 6, sx - pw / 2)));
  const by = Math.round(Math.max(8, topSy - ph - 8));

  ctx.fillStyle = 'rgba(35, 27, 46, 0.34)';
  ctx.fillRect(bx + 1, by + 2, pw, ph);

  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(bx, by, pw, ph);
  ctx.strokeStyle = '#231b2e';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx + 0.5, by + 0.5, pw - 1, ph - 1);

  ctx.fillStyle = '#231b2e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + pw / 2, by + ph / 2 + 0.5);
  ctx.restore();
}

function drawWavingBanner(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  t: number,
  height = 46,
  color = '#c9403b',
  trim = '#f6d575'
) {
  const px = Math.round(x);
  const py = Math.round(groundY);
  // Pole
  ctx.fillStyle = '#231b2e';
  ctx.fillRect(px - 2, py - height - 2, 4, height + 2);
  ctx.fillStyle = '#6e473b';
  ctx.fillRect(px - 1, py - height, 2, height);
  // Finial
  ctx.fillStyle = trim;
  ctx.fillRect(px - 2, py - height - 4, 4, 3);
  // Animated horizontal pennant wave
  const w1 = Math.sin(t * 4.5 + x * 0.05) * 1.6;
  const w2 = Math.sin(t * 4.5 + x * 0.05 + 1.1) * 2.4;
  ctx.fillStyle = '#231b2e';
  ctx.fillRect(px + 1, py - height + 1 + w1, 14, 9);
  ctx.fillRect(px + 13, py - height + 2 + w2, 8, 7);
  ctx.fillStyle = color;
  ctx.fillRect(px + 1, py - height + 2 + w1, 13, 7);
  ctx.fillRect(px + 13, py - height + 3 + w2, 7, 5);
  ctx.fillStyle = trim;
  ctx.fillRect(px + 3, py - height + 4 + w1, 8, 2);
}

function drawAnimatedCampfire(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  t: number
) {
  const cx = Math.round(x);
  const by = Math.round(groundY);
  // Stone ring
  ctx.fillStyle = '#231b2e';
  ctx.fillRect(cx - 11, by - 4, 22, 5);
  ctx.fillStyle = '#8b7d73';
  ctx.fillRect(cx - 10, by - 3, 20, 3);
  // Crossed logs
  ctx.fillStyle = '#5c3829';
  ctx.fillRect(cx - 8, by - 6, 16, 3);
  ctx.fillStyle = '#40261d';
  ctx.fillRect(cx - 6, by - 7, 12, 2);
  // Flickering pixel flames
  const f1 = Math.round(Math.sin(t * 11) * 2);
  const f2 = Math.round(Math.cos(t * 15) * 1.5);
  ctx.fillStyle = '#e86a2a';
  ctx.fillRect(cx - 6, by - 14 - Math.abs(f1), 12, 9 + Math.abs(f1));
  ctx.fillRect(cx - 4, by - 18 - Math.abs(f2), 8, 6);
  ctx.fillStyle = '#ffbe55';
  ctx.fillRect(cx - 4, by - 13 - Math.abs(f2), 8, 7);
  ctx.fillRect(cx - 2, by - 16 - Math.abs(f1), 4, 4);
  ctx.fillStyle = '#fff5c8';
  ctx.fillRect(cx - 2, by - 10, 4, 4);
}

function drawTorchPost(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  t: number,
  phaseSeed: number
) {
  const tx = Math.round(x);
  const by = Math.round(groundY);
  ctx.fillStyle = '#231b2e';
  ctx.fillRect(tx - 2, by - 22, 4, 22);
  ctx.fillStyle = '#6e473b';
  ctx.fillRect(tx - 1, by - 21, 2, 21);
  // Iron cup
  ctx.fillStyle = '#3b3347';
  ctx.fillRect(tx - 3, by - 24, 6, 3);
  // Flame
  const f = Math.round(Math.sin(t * 12 + phaseSeed) * 1.5);
  ctx.fillStyle = '#ea6a28';
  ctx.fillRect(tx - 3, by - 29 - Math.abs(f), 6, 5 + Math.abs(f));
  ctx.fillStyle = '#ffbe55';
  ctx.fillRect(tx - 2, by - 28 - Math.abs(f), 4, 4);
  ctx.fillStyle = '#fff6cc';
  ctx.fillRect(tx - 1, by - 26, 2, 2);
}

function drawGlowingStake(
  ctx: CanvasRenderingContext2D,
  wx: number,
  groundY: number,
  t: number,
  slotLabel: string,
  hovered: boolean
) {
  const cx = Math.round(wx);
  const by = Math.round(groundY);
  const pulse = 0.5 + 0.5 * Math.sin(t * 4.2 + wx * 0.02);

  // Soft green glowing ground zone
  ctx.save();
  ctx.fillStyle = hovered
    ? `rgba(74, 222, 128, ${0.42 + pulse * 0.16})`
    : `rgba(52, 211, 153, ${0.2 + pulse * 0.14})`;
  ctx.fillRect(cx - 48, by - 12, 96, 12);
  ctx.strokeStyle = hovered ? '#bbf7d0' : '#4ade80';
  ctx.lineWidth = hovered ? 2 : 1.5;
  ctx.strokeRect(cx - 48, by - 12, 96, 12);

  // Wooden stake posts (left + right + center marker)
  for (const dx of [-34, 34]) {
    ctx.fillStyle = '#231b2e';
    ctx.fillRect(cx + dx - 3, by - 28, 6, 28);
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(cx + dx - 2, by - 27, 4, 27);
    // Glowing green lantern gem on stake
    ctx.fillStyle = hovered ? '#dcfce7' : '#86efac';
    ctx.fillRect(cx + dx - 3, by - 32, 6, 5);
  }
  // Rope connecting stakes
  ctx.fillStyle = '#d4b483';
  ctx.fillRect(cx - 32, by - 18, 64, 2);

  // Floating signifier arrow
  const floatY = Math.round(Math.sin(t * 3.8 + wx * 0.03) * 4);
  ctx.fillStyle = '#231b2e';
  ctx.beginPath();
  ctx.moveTo(cx, by - 40 + floatY);
  ctx.lineTo(cx - 8, by - 50 + floatY);
  ctx.lineTo(cx + 8, by - 50 + floatY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = hovered ? '#bbf7d0' : '#4ade80';
  ctx.beginPath();
  ctx.moveTo(cx, by - 42 + floatY);
  ctx.lineTo(cx - 6, by - 49 + floatY);
  ctx.lineTo(cx + 6, by - 49 + floatY);
  ctx.closePath();
  ctx.fill();

  // Slot pill
  ctx.font = 'bold 9px "Plus Jakarta Sans", system-ui, sans-serif';
  const tw = ctx.measureText(slotLabel).width;
  const pw = tw + 10;
  ctx.fillStyle = hovered ? '#14532d' : 'rgba(20, 83, 45, 0.88)';
  ctx.fillRect(cx - pw / 2, by - 66 + floatY, pw, 14);
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - pw / 2, by - 66 + floatY, pw, 14);
  ctx.fillStyle = '#f0fdf4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(slotLabel, cx, by - 59 + floatY);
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
  mapMode,
  inspectedSelection = null,
  onCancelMapMode,
  onAutoPickTile,
  onPickGridTile,
  onSelectBuilding,
}: KingdomCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const aboveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const spritesRef = useRef<Record<string, HTMLImageElement>>({});
  const villagersRef = useRef<VillagerEntity[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const motesRef = useRef<AmbientMote[]>([]);
  const calloutsRef = useRef<FloatingCallout[]>([]);
  const hitBoxesRef = useRef<HitBox[]>([]);
  const sadUntilRef = useRef<number>(0);
  const lastEventIdRef = useRef<string | null>(null);
  const gateSpawnCooldownRef = useRef<number>(4);
  const globalBubbleCooldownRef = useRef<number>(8);
  const specialBubbleUntilRef = useRef<number>(0);

  // Smooth horizontal camera state (frame-rate independent exponential smoothing)
  const cameraRef = useRef<{
    camX: number;
    targetCamX: number;
    zoom: number;
    targetZoom: number;
  }>({
    camX: 0,
    targetCamX: 0,
    zoom: 1.0,
    targetZoom: 1.0,
  });

  const [zoomDisplay, setZoomDisplay] = useState(1.0);
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);
  const [hoveredBuilding, setHoveredBuilding] =
    useState<InspectedSelection | null>(null);
  const [spritesLoaded, setSpritesLoaded] = useState(0);
  const [autoPhase, setAutoPhase] = useState<DayPhase>('day');

  // Building doors for villager visit AI (Palace + active campaigns + visible monuments)
  const buildingDoors = useMemo(
    () => buildHorizontalDoors(campaigns, monuments),
    [campaigns, monuments]
  );

  // Dynamic villager population scaling with kingdom growth
  const targetVillagerCount = useMemo(() => {
    const activeCount = campaigns.filter((c) => c.status === 'active').length;
    const visMonCount = monuments.filter((m) => m.is_visible_on_map).length;
    return Math.min(18, Math.max(10, 8 + activeCount * 2 + visMonCount));
  }, [campaigns, monuments]);

  // Initialize villager crowd + ambient atmospheric motes
  useEffect(() => {
    if (villagersRef.current.length === 0) {
      villagersRef.current = Array.from({ length: 10 }, (_, idx) =>
        spawnVillager(idx >= 8, idx)
      );
    }
    if (motesRef.current.length === 0) {
      motesRef.current = Array.from({ length: 34 }, (_, i) => ({
        x: WORLD_LEFT + ((i * 179) % (WORLD_RIGHT - WORLD_LEFT)),
        y: GROUND_Y - 12 - (i % 7) * 28,
        vx: 4 + (i % 5) * 2.5,
        vy: -2 + (i % 3) * 2,
        phase: i * 0.9,
        size: i % 3 === 0 ? 3 : 2,
        hue: i % 3 === 0 ? 'petal' : i % 2 === 0 ? 'firefly' : 'leaf',
      }));
    }
  }, []);

  const propsRef = useRef({
    campaigns,
    todayLogs,
    monuments,
    castleLevel,
    isTruceActive,
    mapMode,
    hoveredSlot,
    hoveredBuilding,
    inspectedSelection,
    currentPhase: 'day' as DayPhase,
    buildingDoors,
    targetVillagerCount,
  });

  useEffect(() => {
    const updateClock = () =>
      setAutoPhase(getPhaseFromHour(getLocalHour(timezone)));
    updateClock();
    const id = window.setInterval(updateClock, 60_000);
    return () => window.clearInterval(id);
  }, [timezone]);

  const currentPhase: DayPhase = phaseMode === 'auto' ? autoPhase : phaseMode;

  useEffect(() => {
    propsRef.current = {
      campaigns,
      todayLogs,
      monuments,
      castleLevel,
      isTruceActive,
      mapMode,
      hoveredSlot,
      hoveredBuilding,
      inspectedSelection,
      currentPhase,
      buildingDoors,
      targetVillagerCount,
    };
  }, [
    campaigns,
    todayLogs,
    monuments,
    castleLevel,
    isTruceActive,
    mapMode,
    hoveredSlot,
    hoveredBuilding,
    inspectedSelection,
    currentPhase,
    buildingDoors,
    targetVillagerCount,
  ]);

  useEffect(() => {
    const isDesktop = window.innerWidth >= 1024;
    const z = isDesktop ? 1.05 : 0.92;
    cameraRef.current.zoom = z;
    cameraRef.current.targetZoom = z;
    setZoomDisplay(z);
  }, []);

  // Preload ALL 2D front-facing transparent PNG sprites
  useEffect(() => {
    let cancelled = false;
    ALL_SIDEVIEW_SPRITE_KEYS.forEach((key) => {
      if (spritesRef.current[key]) return;
      const img = new Image();
      img.decoding = 'sync';
      img.onload = () => {
        if (cancelled) return;
        spritesRef.current[key] = img;
        setSpritesLoaded((n) => n + 1);
      };
      img.src = getSpritePublicPath(key);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const getScale = useCallback((height: number, zoom: number) => {
    return (height / 360) * zoom;
  }, []);

  const clampCamX = useCallback(
    (camX: number, zoom: number) => {
      const container = containerRef.current;
      const width = container?.clientWidth || 640;
      const height = container?.clientHeight || 360;
      const scale = getScale(height, zoom);
      const halfViewW = width / 2 / scale;
      const minX = WORLD_LEFT + halfViewW;
      const maxX = WORLD_RIGHT - halfViewW;
      if (minX >= maxX) return 0;
      return Math.max(minX, Math.min(maxX, camX));
    },
    [getScale]
  );

  const setZoom = useCallback(
    (nextZoom: number) => {
      const clamped = Math.max(
        ZOOM_MIN,
        Math.min(ZOOM_MAX, Number(nextZoom.toFixed(2)))
      );
      cameraRef.current.targetZoom = clamped;
      cameraRef.current.targetCamX = clampCamX(
        cameraRef.current.targetCamX,
        clamped
      );
      setZoomDisplay(clamped);
    },
    [clampCamX]
  );

  const resetCamera = useCallback(() => {
    const z = window.innerWidth >= 1024 ? 1.05 : 0.92;
    cameraRef.current.targetZoom = z;
    cameraRef.current.targetCamX = 0;
    setZoomDisplay(z);
  }, []);

  // Gameplay event particles, callouts, and empathetic sad villagers
  useEffect(() => {
    if (!activeEvent || activeEvent.id === lastEventIdRef.current) return;
    lastEventIdRef.current = activeEvent.id;

    const slot = activeEvent.gridCoords?.gx;
    const wx = typeof slot === 'number' ? slotToWorldX(slot) : 0;
    const wy = GROUND_Y - 12;

    if (activeEvent.kind === 'bulldoze') {
      sadUntilRef.current = Date.now() + 8500;
      const dustColors = ['#d6c2a5', '#b99d7c', '#9c8369', '#e5d5bc', '#7c6650'];
      for (let i = 0; i < 32; i++) {
        const ang = (Math.PI * 2 * i) / 32 + Math.random() * 0.25;
        const speed = 30 + Math.random() * 78;
        particlesRef.current.push({
          x: wx + (Math.random() - 0.5) * 44,
          y: wy - Math.random() * 24,
          vx: Math.cos(ang) * speed,
          vy: -28 - Math.abs(Math.sin(ang)) * speed * 0.85,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.65,
          size: 5 + Math.floor(Math.random() * 6),
          color: dustColors[i % dustColors.length],
          kind: 'dust',
        });
      }
      calloutsRef.current.push({
        text: 'DIRUNTUHKAN...',
        wx,
        wy: GROUND_Y - 76,
        life: 0,
        maxLife: 2.3,
        color: '#fda4af',
      });
      // Nearby villagers react immediately with sad empathetic chat bubbles!
      specialBubbleUntilRef.current = Date.now() + 6500;
      const sorted = [...villagersRef.current].sort(
        (a, b) => Math.abs(a.x - wx) - Math.abs(b.x - wx)
      );
      sorted.slice(0, 2).forEach((v, idx) => {
        const dur = 5.2 + idx * 0.6;
        v.bubbleText = SAD_BUBBLES[idx % SAD_BUBBLES.length];
        v.bubbleTimer = dur;
        v.bubbleMaxDuration = dur;
      });
      globalBubbleCooldownRef.current = 16 + Math.random() * 6;
      // Gently pan toward the affected building if off-center
      cameraRef.current.targetCamX = clampCamX(wx, cameraRef.current.targetZoom);
    } else if (activeEvent.kind === 'done' || activeEvent.kind === 'monument') {
      const spColors = ['#fff1b8', '#ffbe55', '#fde047', '#ffffff', '#6ee7b7'];
      const count = activeEvent.kind === 'monument' ? 36 : 18;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        const speed = 28 + Math.random() * 64;
        particlesRef.current.push({
          x: wx + (Math.random() - 0.5) * 36,
          y: GROUND_Y - 40,
          vx: Math.cos(ang) * speed,
          vy: -26 - Math.abs(Math.sin(ang)) * speed * 0.85,
          life: 0,
          maxLife: 0.7 + Math.random() * 0.55,
          size: 3 + Math.floor(Math.random() * 3),
          color: spColors[i % spColors.length],
          kind: 'sparkle',
        });
      }
      calloutsRef.current.push({
        text: activeEvent.calloutText || '+1 POIN!',
        wx,
        wy: GROUND_Y - 82,
        life: 0,
        maxLife: 2.0,
        color: '#fef08a',
      });
      // Special check-in moment: nearest visible villager celebrates briefly
      const nearest = [...villagersRef.current]
        .filter((v) => v.state !== 'visiting')
        .sort((a, b) => Math.abs(a.x - wx) - Math.abs(b.x - wx))[0];
      if (nearest) {
        specialBubbleUntilRef.current = Date.now() + 4200;
        nearest.bubbleText =
          activeEvent.kind === 'monument'
            ? 'MasyaAllah, Monumen!'
            : nearest.profile.speeches[0];
        nearest.bubbleTimer = BUBBLE_DURATION;
        nearest.bubbleMaxDuration = BUBBLE_DURATION;
        globalBubbleCooldownRef.current = 14 + Math.random() * 8;
      }
    } else if (activeEvent.kind === 'create') {
      const dustColors = ['#fde68a', '#e5d5bc', '#ffffff', '#86efac'];
      for (let i = 0; i < 20; i++) {
        particlesRef.current.push({
          x: wx + (Math.random() - 0.5) * 44,
          y: GROUND_Y - 8,
          vx: (Math.random() - 0.5) * 76,
          vy: -22 - Math.random() * 58,
          life: 0,
          maxLife: 0.7 + Math.random() * 0.4,
          size: 4 + Math.floor(Math.random() * 3),
          color: dustColors[i % dustColors.length],
          kind: 'dust',
        });
      }
      calloutsRef.current.push({
        text: 'DIBANGUN!',
        wx,
        wy: GROUND_Y - 78,
        life: 0,
        maxLife: 1.9,
        color: '#bbf7d0',
      });
      const nearest = [...villagersRef.current]
        .filter((v) => v.state !== 'visiting')
        .sort((a, b) => Math.abs(a.x - wx) - Math.abs(b.x - wx))[0];
      if (nearest) {
        specialBubbleUntilRef.current = Date.now() + 4000;
        nearest.bubbleText = 'Wah, bangunan baru!';
        nearest.bubbleTimer = BUBBLE_DURATION;
        nearest.bubbleMaxDuration = BUBBLE_DURATION;
        globalBubbleCooldownRef.current = 14 + Math.random() * 8;
      }
      cameraRef.current.targetCamX = clampCamX(wx, cameraRef.current.targetZoom);
    }
  }, [activeEvent, clampCamX]);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return { wx: 0, wy: 0 };
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const waterLineY = Math.round(rect.height * 0.7);
      const scale = getScale(rect.height, cameraRef.current.zoom);
      const wx = (sx - rect.width / 2) / scale + cameraRef.current.camX;
      const wy = (sy - waterLineY) / scale;
      return { wx, wy };
    },
    [getScale]
  );

  const hitTestBuilding = useCallback(
    (wx: number, wy: number): InspectedSelection | null => {
      for (const hb of hitBoxesRef.current) {
        if (wx >= hb.wx0 && wx <= hb.wx1 && wy >= hb.wy0 && wy <= hb.wy1) {
          return { kind: hb.kind, id: hb.id };
        }
      }
      return null;
    },
    []
  );

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map()
  );
  const dragStateRef = useRef<{
    startX: number;
    startCamX: number;
    moved: boolean;
    pinchDist: number | null;
    pinchZoom: number;
  }>({
    startX: 0,
    startCamX: 0,
    moved: false,
    pinchDist: null,
    pinchZoom: 1,
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 1) {
      dragStateRef.current = {
        startX: e.clientX,
        startCamX: cameraRef.current.targetCamX,
        moved: false,
        pinchDist: null,
        pinchZoom: cameraRef.current.targetZoom,
      };
    } else if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      dragStateRef.current.pinchDist = Math.hypot(
        pts[1].x - pts[0].x,
        pts[1].y - pts[0].y
      );
      dragStateRef.current.pinchZoom = cameraRef.current.targetZoom;
      dragStateRef.current.moved = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { wx, wy } = clientToWorld(e.clientX, e.clientY);
    if (propsRef.current.mapMode.kind !== 'inspect') {
      const slot = worldXToNearestBuildSlot(wx, 68);
      setHoveredSlot((prev) => (prev === slot ? prev : slot));
      setHoveredBuilding(null);
    } else {
      setHoveredSlot(null);
      const hit = hitTestBuilding(wx, wy);
      setHoveredBuilding((prev) => {
        if (!prev && !hit) return prev;
        if (prev && hit && prev.kind === hit.kind && prev.id === hit.id)
          return prev;
        return hit;
      });
    }

    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (
      activePointersRef.current.size === 2 &&
      dragStateRef.current.pinchDist
    ) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ratio = dist / dragStateRef.current.pinchDist;
      const nextZoom = Math.max(
        ZOOM_MIN,
        Math.min(ZOOM_MAX, dragStateRef.current.pinchZoom * ratio)
      );
      cameraRef.current.targetZoom = nextZoom;
      cameraRef.current.zoom = nextZoom;
      cameraRef.current.targetCamX = clampCamX(
        cameraRef.current.targetCamX,
        nextZoom
      );
      cameraRef.current.camX = cameraRef.current.targetCamX;
      setZoomDisplay(Number(nextZoom.toFixed(2)));
      return;
    }

    if (activePointersRef.current.size === 1) {
      const dx = e.clientX - dragStateRef.current.startX;
      if (Math.abs(dx) >= 6) {
        dragStateRef.current.moved = true;
      }
      if (dragStateRef.current.moved) {
        const container = containerRef.current;
        const height = container?.clientHeight || 360;
        const scale = getScale(height, cameraRef.current.zoom);
        const nextX = clampCamX(
          dragStateRef.current.startCamX - dx / scale,
          cameraRef.current.zoom
        );
        cameraRef.current.targetCamX = nextX;
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasSingle = activePointersRef.current.size === 1;
    const wasTap = wasSingle && !dragStateRef.current.moved;
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      dragStateRef.current.pinchDist = null;
    }
    if (!wasTap) return;

    const { wx, wy } = clientToWorld(e.clientX, e.clientY);
    const mode = propsRef.current.mapMode;

    if (mode.kind !== 'inspect') {
      const slot = worldXToNearestBuildSlot(wx, 68);
      if (slot !== null) {
        onPickGridTile(slot, 0);
      }
      return;
    }

    const hit = hitTestBuilding(wx, wy);
    if (hit) {
      onSelectBuilding(hit);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Support trackpad horizontal pan + vertical wheel zoom
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 2) {
        const height = containerRef.current?.clientHeight || 360;
        const scale = getScale(height, cameraRef.current.zoom);
        cameraRef.current.targetCamX = clampCamX(
          cameraRef.current.targetCamX + e.deltaX / scale,
          cameraRef.current.targetZoom
        );
        return;
      }
      const delta = e.deltaY < 0 ? 0.14 : -0.14;
      const next = Math.max(
        ZOOM_MIN,
        Math.min(ZOOM_MAX, Number((cameraRef.current.targetZoom + delta).toFixed(2)))
      );
      cameraRef.current.targetZoom = next;
      cameraRef.current.targetCamX = clampCamX(
        cameraRef.current.targetCamX,
        next
      );
      setZoomDisplay(next);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [clampCamX, getScale]);

  // Main 60fps requestAnimationFrame 2D Side-View Panoramic Engine
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      const t = now / 1000;
      lastTime = now;

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = container.clientWidth || 640;
      const height = container.clientHeight || 360;
      const waterLineY = Math.round(height * 0.7);
      const waterH = height - waterLineY;

      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      // Reusable offscreen buffer for upper scene (used for real-time water mirror reflection!)
      if (!aboveCanvasRef.current) {
        aboveCanvasRef.current = document.createElement('canvas');
      }
      const aboveCanvas = aboveCanvasRef.current;
      const aboveH = Math.round(waterLineY * dpr);
      if (aboveCanvas.width !== targetW || aboveCanvas.height !== aboveH) {
        aboveCanvas.width = targetW;
        aboveCanvas.height = aboveH;
      }

      const ctx = canvas.getContext('2d');
      const actx = aboveCanvas.getContext('2d');
      if (!ctx || !actx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const {
        campaigns: camps,
        monuments: mons,
        castleLevel: cLevel,
        isTruceActive: truceOn,
        mapMode: mode,
        hoveredSlot: hovSlot,
        hoveredBuilding: hovBld,
        inspectedSelection: selBld,
        currentPhase: phase,
        buildingDoors: doors,
        targetVillagerCount: desiredPop,
      } = propsRef.current;

      const pal = PHASE_PALETTES[phase];
      const inBuildMode = mode.kind !== 'inspect';
      const excludeId =
        mode.kind === 'move-campaign' ||
        mode.kind === 'move-monument' ||
        mode.kind === 'rebuild-monument'
          ? mode.id
          : undefined;

      // Frame-rate independent smooth camera & zoom
      const smooth = 1 - Math.exp(-12 * dt);
      const cam = cameraRef.current;
      cam.zoom += (cam.targetZoom - cam.zoom) * smooth;
      const clampedTarget = clampCamX(cam.targetCamX, cam.zoom);
      cam.targetCamX = clampedTarget;
      cam.camX += (clampedTarget - cam.camX) * smooth;
      cam.camX = clampCamX(cam.camX, cam.zoom);

      const scale = getScale(height, cam.zoom);
      const worldToScreenX = (wx: number) => width / 2 + (wx - cam.camX) * scale;
      const worldToScreenY = (wy: number) => waterLineY + wy * scale;

      // ================================================================
      // PASS 1: UPPER SCENE (4-Layer Parallax) -> aboveCanvas
      // ================================================================
      actx.save();
      actx.setTransform(dpr, 0, 0, dpr, 0, 0);
      actx.imageSmoothingEnabled = false;

      // --- LAYER 1: SKY, STARS, SUN/MOON, CLOUDS (parallax ~0.05x) ---
      const bandCount = pal.skyBands.length;
      const bandH = waterLineY / bandCount;
      for (let i = 0; i < bandCount; i++) {
        actx.fillStyle = pal.skyBands[i];
        const y0 = Math.floor(i * bandH);
        const h0 = Math.ceil(bandH) + 2;
        actx.fillRect(0, y0, width, h0);
        // Subtle pixel dither transition between sky bands
        if (i < bandCount - 1) {
          actx.fillStyle = pal.skyBands[i + 1];
          const dy = Math.floor((i + 1) * bandH) - 3;
          for (let x = 0; x < width; x += 6) {
            actx.fillRect(x, dy, 3, 2);
            actx.fillRect(x + 3, dy + 2, 3, 1);
          }
        }
      }

      // Twinkling stars (dusk & night)
      if (pal.starAlpha > 0) {
        for (const s of STARS) {
          const sx = ((s.x * width - cam.camX * 0.03) % width + width) % width;
          const sy = s.y * waterLineY;
          const twinkle = 0.45 + 0.55 * Math.sin(t * s.speed + s.phase);
          actx.globalAlpha = pal.starAlpha * twinkle;
          actx.fillStyle = '#fff9de';
          actx.fillRect(Math.round(sx), Math.round(sy), s.size, s.size);
        }
        actx.globalAlpha = 1;
      }

      // Sun / Moon
      const celX =
        width * (phase === 'morning' ? 0.24 : phase === 'dusk' ? 0.78 : 0.72) -
        cam.camX * 0.02;
      const celY =
        waterLineY *
        (phase === 'morning' ? 0.42 : phase === 'dusk' ? 0.5 : 0.24);
      const celR = phase === 'night' ? 18 : 22;
      const haloGrad = actx.createRadialGradient(
        celX,
        celY,
        celR * 0.5,
        celX,
        celY,
        celR * 4.2
      );
      haloGrad.addColorStop(0, pal.celestialHalo);
      haloGrad.addColorStop(1, 'rgba(255,255,255,0)');
      actx.fillStyle = haloGrad;
      actx.beginPath();
      actx.arc(celX, celY, celR * 4.2, 0, Math.PI * 2);
      actx.fill();

      actx.fillStyle = pal.celestialColor;
      actx.beginPath();
      actx.arc(Math.round(celX), Math.round(celY), celR, 0, Math.PI * 2);
      actx.fill();
      if (pal.celestial === 'moon') {
        actx.fillStyle = pal.skyBands[1];
        actx.beginPath();
        actx.arc(
          Math.round(celX + 7),
          Math.round(celY - 5),
          celR - 3,
          0,
          Math.PI * 2
        );
        actx.fill();
      }

      // Drifting pixel clouds (parallax 0.08x)
      const cloudSpan = 2160;
      for (const cl of CLOUDS) {
        const rawX =
          cl.baseX + t * cl.speed - cam.camX * 0.08 + width * 0.5;
        const cx = ((rawX % cloudSpan) + cloudSpan) % cloudSpan - 200;
        const cy = cl.yRatio * waterLineY;
        if (cx > -180 && cx < width + 180) {
          drawPixelCloud(actx, cx, cy, cl.scale, pal);
        }
      }

      // --- LAYER 2: DISTANT NUSANTARA VOLCANOES & CANDI SILHOUETTES (parallax 0.2x) ---
      const mtShift = -cam.camX * 0.2;
      const horizonY = waterLineY - 22 * Math.min(1.25, scale);

      // Far volcanic mountain ridge
      actx.fillStyle = pal.mtFar;
      actx.beginPath();
      actx.moveTo(0, waterLineY);
      for (let sx = 0; sx <= width + 16; sx += 14) {
        const sampleX = sx - mtShift;
        const ridge =
          Math.sin(sampleX * 0.0042) * 34 +
          Math.sin(sampleX * 0.011 + 1.4) * 18 +
          Math.cos(sampleX * 0.0021) * 26;
        // Occasional iconic Nusantara volcano peak
        const volc = Math.pow(
          Math.max(0, Math.sin(sampleX * 0.0028 + 0.7)),
          5
        ) * 56;
        actx.lineTo(sx, Math.round(horizonY - 36 - ridge - volc));
      }
      actx.lineTo(width, waterLineY);
      actx.closePath();
      actx.fill();

      // Distant Candi Temple silhouettes (Borobudur / Prambanan vibes!)
      const candiPositions = [-520, -140, 290, 680];
      actx.fillStyle = pal.mtMid;
      for (const cp of candiPositions) {
        const cx = Math.round(width / 2 + cp + mtShift * 1.15);
        const baseCy = Math.round(horizonY - 12);
        if (cx < -100 || cx > width + 100) continue;
        // Stepped stupa pyramid
        actx.fillRect(cx - 26, baseCy - 10, 52, 16);
        actx.fillRect(cx - 20, baseCy - 18, 40, 9);
        actx.fillRect(cx - 13, baseCy - 26, 26, 9);
        actx.fillRect(cx - 5, baseCy - 36, 10, 11);
        actx.fillRect(cx - 2, baseCy - 44, 4, 9);
        // Side slender spires
        actx.fillRect(cx - 34, baseCy - 22, 6, 26);
        actx.fillRect(cx + 28, baseCy - 22, 6, 26);
      }

      // Midground rolling foothills
      actx.fillStyle = pal.mtMid;
      actx.beginPath();
      actx.moveTo(0, waterLineY);
      for (let sx = 0; sx <= width + 14; sx += 12) {
        const sampleX = sx + mtShift * -1.25;
        const h =
          Math.sin(sampleX * 0.007 + 2.1) * 20 +
          Math.cos(sampleX * 0.017) * 9;
        actx.lineTo(sx, Math.round(horizonY - 14 - h));
      }
      actx.lineTo(width, waterLineY);
      actx.closePath();
      actx.fill();

      // Atmospheric valley mist haze
      const hazeGrad = actx.createLinearGradient(0, horizonY - 58, 0, waterLineY);
      hazeGrad.addColorStop(0, 'rgba(255,255,255,0)');
      hazeGrad.addColorStop(1, pal.hazeColor);
      actx.fillStyle = hazeGrad;
      actx.fillRect(0, horizonY - 58, width, 64);

      // --- LAYER 3: MIDGROUND TROPICAL FOREST (parallax 0.5x) ---
      const forestShift = -cam.camX * 0.5;
      const drawForestBand = (
        color: string,
        freq: number,
        amp: number,
        baseOffset: number,
        parallaxMul: number
      ) => {
        actx.fillStyle = color;
        actx.beginPath();
        actx.moveTo(0, waterLineY);
        for (let sx = 0; sx <= width + 12; sx += 10) {
          const sampleX = sx - forestShift * parallaxMul;
          const canopy =
            Math.abs(Math.sin(sampleX * freq)) * amp +
            Math.sin(sampleX * freq * 2.7 + 0.5) * (amp * 0.35);
          actx.lineTo(sx, Math.round(waterLineY - baseOffset - canopy));
        }
        actx.lineTo(width, waterLineY);
        actx.closePath();
        actx.fill();
      };
      drawForestBand(pal.forestBack, 0.022, 24, 34 * Math.min(1.2, scale), 0.85);
      drawForestBand(pal.forestFront, 0.036, 18, 22 * Math.min(1.2, scale), 1.0);

      // Distant silhouette coconut palms swaying gently
      actx.fillStyle = pal.forestFront;
      for (let i = -10; i <= 10; i++) {
        const px = Math.round(
          width / 2 + i * 165 + forestShift
        );
        if (px < -60 || px > width + 60) continue;
        const trunkH = 54 + (Math.abs(i * 19) % 24);
        const sway = Math.sin(t * 1.1 + i * 0.9) * 2.5;
        const basePy = waterLineY - 24;
        actx.fillRect(px - 2, basePy - trunkH, 4, trunkH);
        // Fronds
        actx.fillRect(px - 18 + sway, basePy - trunkH - 3, 36, 4);
        actx.fillRect(px - 14 + sway, basePy - trunkH - 8, 28, 5);
        actx.fillRect(px - 20 + sway, basePy - trunkH + 1, 10, 4);
        actx.fillRect(px + 10 + sway, basePy - trunkH + 1, 10, 4);
      }

      // --- LAYER 4: WORLD SPACE (parallax 1.0x) ---
      actx.save();
      actx.translate(width / 2, waterLineY);
      actx.scale(scale, scale);
      actx.translate(-cam.camX, 0);

      const visLeft = cam.camX - width / 2 / scale - 220;
      const visRight = cam.camX + width / 2 / scale + 220;

      // 4a. Background trees & flowering bushes sitting behind the road
      for (const tree of SCENIC_TREES) {
        if (tree.wx < visLeft || tree.wx > visRight) continue;
        const img = spritesRef.current[tree.key];
        if (img) {
          actx.drawImage(
            img,
            Math.round(tree.wx - tree.w / 2),
            Math.round(GROUND_Y - tree.h + 4),
            tree.w,
            tree.h
          );
        }
      }

      // 4b. Embankment, Stone Masonry Wall & Flat Cobblestone Road
      const embLeft = WORLD_LEFT - 200;
      const embW = WORLD_RIGHT - WORLD_LEFT + 400;

      // Earth embankment body (y: GROUND_Y..0)
      actx.fillStyle = pal.earthBase;
      actx.fillRect(embLeft, GROUND_Y, embW, Math.abs(GROUND_Y) + 2);

      // Textured masonry stone wall strip facing the river
      const startStoneX = Math.floor(Math.max(embLeft, visLeft) / 28) * 28;
      const endStoneX = Math.ceil(Math.min(WORLD_RIGHT + 200, visRight) / 28) * 28;
      for (let x = startStoneX; x < endStoneX; x += 28) {
        actx.fillStyle = (Math.abs(x) / 28) % 2 === 0 ? pal.earthStone : pal.earthDark;
        actx.fillRect(x + 1, GROUND_Y + 9, 25, 9);
        actx.fillStyle = (Math.abs(x) / 28) % 2 === 0 ? pal.earthDark : pal.earthStone;
        actx.fillRect(x - 12, GROUND_Y + 19, 25, 9);
      }

      // Bottom stone waterline lip
      actx.fillStyle = '#231b2e';
      actx.fillRect(embLeft, -2, embW, 2);

      // Cobblestone road strip along GROUND_Y
      actx.fillStyle = pal.roadTop;
      actx.fillRect(embLeft, GROUND_Y - 1, embW, 7);
      for (let x = startStoneX; x < endStoneX; x += 16) {
        actx.fillStyle = (Math.abs(x) / 16) % 2 === 0 ? pal.roadStoneA : pal.roadStoneB;
        actx.fillRect(x + 1, GROUND_Y, 13, 3);
      }

      // Lush grass verge overhanging the embankment front
      actx.fillStyle = pal.grassTop;
      actx.fillRect(embLeft, GROUND_Y + 5, embW, 4);
      actx.fillStyle = pal.grassLip;
      for (let x = startStoneX; x < endStoneX; x += 12) {
        const drop = (Math.abs(x * 7) % 3) + 2;
        actx.fillRect(x, GROUND_Y + 8, 6, drop);
      }
      // Subtle grass tufts along empty spaces
      actx.fillStyle = pal.grassTuft;
      for (const s of ALL_BUILD_SLOTS) {
        const sx = slotToWorldX(s);
        if (sx < visLeft || sx > visRight) continue;
        actx.fillRect(sx - 28, GROUND_Y + 4, 2, 2);
        actx.fillRect(sx - 26, GROUND_Y + 3, 2, 3);
        actx.fillRect(sx + 22, GROUND_Y + 4, 2, 2);
        actx.fillRect(sx + 24, GROUND_Y + 3, 2, 3);
      }

      // Collect dynamic light sources for additive glow pass + water streaks
      const lights: LightSource[] = [];

      // 4c. Roadside Banners & Lanterns
      for (const bx of BANNER_POSITIONS) {
        if (bx < visLeft || bx > visRight) continue;
        drawWavingBanner(actx, bx, GROUND_Y, t, 48, '#c9403b', '#f6d575');
      }
      for (const lx of LANTERN_POSITIONS) {
        if (lx < visLeft || lx > visRight) continue;
        const lImg = spritesRef.current['decor/lantern'];
        if (lImg) {
          actx.drawImage(lImg, Math.round(lx - 13), Math.round(GROUND_Y - 40), 26, 40);
          lights.push({
            wx: lx + 3,
            wy: GROUND_Y - 27,
            radius: 56,
            color: '#ffbe55',
            intensity: 0.42,
            flicker: lx * 0.03,
          });
        } else {
          drawTorchPost(actx, lx, GROUND_Y, t, lx);
          lights.push({
            wx: lx,
            wy: GROUND_Y - 27,
            radius: 50,
            color: '#ffbe55',
            intensity: 0.4,
            flicker: lx * 0.03,
          });
        }
      }

      // 4d. Fortress Walls + Candi Bentar Gates (-8 West & +8 East)
      const fortImg = spritesRef.current['decor/fort_gate'];
      for (const side of [-1, 1] as const) {
        const fx = side * FORT_OFFSET;
        if (fx < visLeft - 140 || fx > visRight + 140) continue;
        if (fortImg) {
          actx.save();
          if (side === 1) {
            actx.translate(fx, 0);
            actx.scale(-1, 1);
            actx.drawImage(fortImg, -88, GROUND_Y - 156, 176, 160);
          } else {
            actx.drawImage(fortImg, fx - 88, GROUND_Y - 156, 176, 160);
          }
          actx.restore();
        }
        // Flickering gate torches flanking the split Candi Bentar archway
        const gateCenterWx = fx + (side === -1 ? 30 : -30);
        drawTorchPost(actx, gateCenterWx - 22, GROUND_Y, t, side * 3);
        drawTorchPost(actx, gateCenterWx + 22, GROUND_Y, t, side * 7);
        lights.push({
          wx: gateCenterWx,
          wy: GROUND_Y - 46,
          radius: 92,
          color: '#ffae42',
          intensity: 0.58,
          flicker: side * 1.4,
        });
      }

      // 4e. Central Istana Pendopo (slot 0) + Royal Campfire
      const keratonImg = spritesRef.current['buildings/keraton'];
      if (0 >= visLeft - 140 && 0 <= visRight + 140) {
        if (keratonImg) {
          actx.drawImage(keratonImg, -112, GROUND_Y - 160, 224, 164);
        }
        // Extra royal banners scaling with Keraton level
        if (cLevel >= 2) {
          drawWavingBanner(actx, -104, GROUND_Y, t, 54, '#c9403b', '#ffe57f');
          drawWavingBanner(actx, 104, GROUND_Y, t, 54, '#c9403b', '#ffe57f');
        }
        // Royal Campfire centered right in front of the Pendopo steps!
        drawAnimatedCampfire(actx, 0, GROUND_Y + 2, t);
        lights.push({
          wx: 0,
          wy: GROUND_Y - 14,
          radius: 118,
          color: '#ffae42',
          intensity: 0.72,
          flicker: 0.7,
        });
        lights.push({
          wx: -76,
          wy: GROUND_Y - 62,
          radius: 52,
          color: '#ffcf6b',
          intensity: 0.36,
          flicker: 2.1,
        });
        lights.push({
          wx: 76,
          wy: GROUND_Y - 62,
          radius: 52,
          color: '#ffcf6b',
          intensity: 0.36,
          flicker: 3.4,
        });
      }

      // 4f. Placement / Move / Rebuild glowing green construction stakes!
      if (inBuildMode) {
        for (const s of ALL_BUILD_SLOTS) {
          const sx = slotToWorldX(s);
          if (sx < visLeft || sx > visRight) continue;
          const avail = isTileAvailable(s, 0, camps, mons, excludeId);
          if (avail) {
            drawGlowingStake(
              actx,
              sx,
              GROUND_Y,
              t,
              formatSlotLabel(s),
              hovSlot === s
            );
          }
        }
      }

      // 4g. Active Habit Buildings & Stage 10 Monuments (+ HitBoxes)
      const nextHitBoxes: HitBox[] = [];

      for (const camp of camps) {
        if (camp.status !== 'active') continue;
        if (!isValidBuildSlot(camp.grid_x, camp.grid_y)) continue;
        const bx = slotToWorldX(camp.grid_x!);
        const spriteKey = getCampaignSpriteKey(camp);
        const { w, h } = getBuildingDrawSize(spriteKey);
        const stage =
          camp.visual_stage ??
          computeVisualStage(camp.progress_days, camp.target_days);
        const isHighlighted =
          (hovBld?.kind === 'campaign' && hovBld.id === camp.id) ||
          (selBld?.kind === 'campaign' && selBld.id === camp.id);

        nextHitBoxes.push({
          kind: 'campaign',
          id: camp.id,
          wx0: bx - w / 2,
          wx1: bx + w / 2,
          wy0: GROUND_Y - h,
          wy1: GROUND_Y + 4,
          label: `${camp.lore_name} · Stage ${stage}`,
          anchorWx: bx,
          topWy: GROUND_Y - h,
        });

        if (bx < visLeft || bx > visRight) continue;

        // Soft ground contact shadow
        actx.fillStyle = 'rgba(35, 27, 46, 0.28)';
        actx.fillRect(Math.round(bx - w * 0.42), GROUND_Y - 1, Math.round(w * 0.84), 4);

        const img = spritesRef.current[spriteKey];
        if (img) {
          actx.save();
          if (isHighlighted) {
            actx.shadowColor = '#fde047';
            actx.shadowBlur = 10;
          }
          actx.drawImage(
            img,
            Math.round(bx - w / 2),
            Math.round(GROUND_Y - h + 2),
            w,
            h
          );
          actx.restore();
        }

        // Warm doorway/lantern light per building
        lights.push({
          wx: bx,
          wy: GROUND_Y - h * 0.36,
          radius: stage >= 7 ? 96 : 64,
          color: stage >= 7 ? '#ffd666' : '#ffbe55',
          intensity: stage >= 7 ? 0.56 : 0.34,
          flicker: bx * 0.02,
        });

        // Subtle golden sparkles on near-complete Stage 7-9 buildings
        if (stage >= 7) {
          for (let i = 0; i < 2; i++) {
            const ang = t * 1.8 + i * 3.1 + camp.grid_x!;
            const spx = bx + Math.cos(ang) * (w * 0.42);
            const spy = GROUND_Y - h * 0.58 + Math.sin(ang * 1.3) * 18;
            actx.fillStyle = '#fff5b8';
            actx.fillRect(Math.round(spx), Math.round(spy), 3, 3);
          }
        }
      }

      for (const mon of mons) {
        if (!mon.is_visible_on_map) continue;
        if (!isValidBuildSlot(mon.grid_x, mon.grid_y)) continue;
        const mx = slotToWorldX(mon.grid_x!);
        const spriteKey = getMonumentSpriteKey(mon);
        const { w, h } = getBuildingDrawSize(spriteKey);
        const isHighlighted =
          (hovBld?.kind === 'monument' && hovBld.id === mon.id) ||
          (selBld?.kind === 'monument' && selBld.id === mon.id);

        nextHitBoxes.push({
          kind: 'monument',
          id: mon.id,
          wx0: mx - w / 2,
          wx1: mx + w / 2,
          wy0: GROUND_Y - h - 6,
          wy1: GROUND_Y + 4,
          label: `${mon.lore_name} · Monumen ★`,
          anchorWx: mx,
          topWy: GROUND_Y - h - 6,
        });

        if (mx < visLeft || mx > visRight) continue;

        // Carved golden stone plinth under every Stage 10 Monument
        actx.fillStyle = '#231b2e';
        actx.fillRect(Math.round(mx - w * 0.46), GROUND_Y - 5, Math.round(w * 0.92), 7);
        actx.fillStyle = '#e8b948';
        actx.fillRect(Math.round(mx - w * 0.44), GROUND_Y - 4, Math.round(w * 0.88), 4);
        actx.fillStyle = '#fff0a6';
        actx.fillRect(Math.round(mx - w * 0.42), GROUND_Y - 4, Math.round(w * 0.84), 1);

        const img = spritesRef.current[spriteKey];
        if (img) {
          actx.save();
          if (isHighlighted) {
            actx.shadowColor = '#fff0a6';
            actx.shadowBlur = 14;
          }
          actx.drawImage(
            img,
            Math.round(mx - w / 2),
            Math.round(GROUND_Y - h - 3),
            w,
            h
          );
          actx.restore();
        }

        // Dramatic golden Stage 10 Monument light beacon (especially radiant at Dusk & Night!)
        lights.push({
          wx: mx,
          wy: GROUND_Y - h * 0.45,
          radius: 130,
          color: '#ffe066',
          intensity: 0.78,
          flicker: mx * 0.015,
        });

        // Orbiting golden starlight sparkles
        for (let i = 0; i < 4; i++) {
          const ang = t * 1.45 + i * 1.57 + mon.grid_x!;
          const spx = mx + Math.cos(ang) * (w * 0.44);
          const spy = GROUND_Y - h * 0.54 + Math.sin(ang * 1.6) * 26;
          actx.fillStyle = i % 2 === 0 ? '#fff9d6' : '#facc15';
          actx.fillRect(Math.round(spx), Math.round(spy), 3, 3);
        }
      }

      hitBoxesRef.current = nextHitBoxes;

      // 4h. Living Nusantara Chibi Villagers (FSM AI: Enter Gate -> Roam <-> Idle -> Visit Door -> Exit Gate)
      const isSadMode = Date.now() < sadUntilRef.current;
      const isSpecialMoment = Date.now() < specialBubbleUntilRef.current;

      // Scale villager population dynamically as buildings grow!
      gateSpawnCooldownRef.current -= dt;
      if (
        villagersRef.current.length < desiredPop &&
        gateSpawnCooldownRef.current <= 0
      ) {
        villagersRef.current.push(
          spawnVillager(true, nextVillagerId)
        );
        gateSpawnCooldownRef.current = 3.4;
      }

      // Tick global sparse dialogue cooldown (14-22s between normal bubbles)
      globalBubbleCooldownRef.current -= dt;
      let hasActiveBubble = villagersRef.current.some(
        (u) => Boolean(u.bubbleText && u.bubbleTimer > 0)
      );

      const tryTriggerBubble = (
        v: VillagerEntity,
        text: string,
        duration = BUBBLE_DURATION
      ) => {
        if (hasActiveBubble || globalBubbleCooldownRef.current > 0) return;
        v.bubbleText = text;
        v.bubbleTimer = duration;
        v.bubbleMaxDuration = duration;
        hasActiveBubble = true;
        globalBubbleCooldownRef.current = 14 + Math.random() * 8;
      };

      const pickRandomDoor = (v: VillagerEntity): BuildingDoorInfo | null => {
        if (doors.length === 0) return null;
        const pool = doors.filter((d) => d.id !== v.lastVisitedId);
        const list = pool.length > 0 ? pool : doors;
        return list[Math.floor(Math.random() * list.length)];
      };

      const visibleBubbles: {
        vx: number;
        vy: number;
        text: string;
        isSad: boolean;
        alpha: number;
      }[] = [];

      const onScreenIdleOrWalk: VillagerEntity[] = [];

      for (const v of villagersRef.current) {
        if (v.visitCooldown > 0) v.visitCooldown -= dt;

        // Tick active bubble timer
        if (v.bubbleTimer > 0) {
          v.bubbleTimer -= dt;
          if (v.bubbleTimer <= 0) {
            v.bubbleText = null;
            v.bubbleTimer = 0;
          }
        }

        if (v.state === 'visiting') {
          v.visitTimer -= dt;
          // Small activity glint over doorway while villager is inside
          if (v.visitDoor && Math.sin(t * 7 + v.id) > 0.25) {
            actx.fillStyle = '#fff5b8';
            actx.fillRect(
              Math.round(v.visitDoor.worldX + Math.sin(t * 4 + v.id) * 9),
              Math.round(GROUND_Y - 26 - Math.abs(Math.cos(t * 5 + v.id)) * 10),
              3,
              3
            );
          }
          if (v.visitTimer <= 0) {
            const cat = v.visitDoor?.category ?? 'palace';
            const lines = BUILDING_VISIT_BUBBLES[cat];
            // Priority 1: Meaningful dialogue right after stepping out of a habit building
            if (!isSadMode && lines?.length && v.x >= visLeft && v.x <= visRight) {
              tryTriggerBubble(
                v,
                lines[Math.floor(Math.random() * lines.length)],
                BUBBLE_DURATION
              );
            }
            v.lastVisitedId = v.visitDoor?.id ?? null;
            v.visitDoor = null;
            v.visitCooldown = 12 + Math.random() * 10;
            v.state = 'roaming';
            v.targetX = Math.max(
              -980,
              Math.min(980, v.x + (Math.random() > 0.5 ? 210 : -210))
            );
          }
          continue;
        }

        let isWalking = false;

        if (v.state === 'idle') {
          v.idleTimer -= dt;
          if (v.idleTimer <= 0) {
            // Choose next cozy action after resting
            if (v.roamTimeLeft <= 0) {
              v.state = 'exiting';
              v.exitSide = v.x < 0 ? -1 : 1;
              v.targetX =
                v.exitSide === -1 ? -FORT_OFFSET - 120 : FORT_OFFSET + 120;
              if (!isSadMode && v.x >= visLeft && v.x <= visRight) {
                tryTriggerBubble(
                  v,
                  BUILDING_VISIT_BUBBLES.gate_exit[Math.floor(Math.random() * 2)]
                );
              }
            } else if (v.visitCooldown <= 0 && Math.random() < 0.62) {
              const door = pickRandomDoor(v);
              if (door) {
                v.state = 'walking_to_door';
                v.visitDoor = door;
                v.targetX = door.worldX;
              } else {
                v.state = 'roaming';
                v.targetX = Math.max(
                  -980,
                  Math.min(980, v.x + (Math.random() * 380 - 190))
                );
              }
            } else {
              v.state = 'roaming';
              v.targetX = Math.max(
                -980,
                Math.min(980, v.x + (Math.random() * 380 - 190))
              );
            }
          }
        } else {
          // Move horizontally at cozy speed (16-24 px/s) with synced 4-5 FPS walk cycle
          const dx = v.targetX - v.x;
          const step = v.speed * dt;
          if (Math.abs(dx) > Math.max(2, step)) {
            isWalking = true;
            v.facing = dx >= 0 ? 1 : -1;
            v.x += v.facing * step;
            const walkFps = 4.0 + ((v.speed - 16) / 8) * 1.1; // 4.0..5.1 FPS
            v.walkFrameAccum = (v.walkFrameAccum + dt * walkFps) % 4;
          } else {
            v.x = v.targetX;
            if (v.state === 'entering') {
              // Priority 2: Gate crossing moment
              if (!isSadMode && v.x >= visLeft && v.x <= visRight) {
                tryTriggerBubble(
                  v,
                  BUILDING_VISIT_BUBBLES.gate_enter[Math.floor(Math.random() * 2)]
                );
              }
              const door = pickRandomDoor(v);
              if (door) {
                v.state = 'walking_to_door';
                v.visitDoor = door;
                v.targetX = door.worldX;
              } else {
                v.state = 'roaming';
                v.targetX = (Math.random() - 0.5) * 860;
              }
            } else if (v.state === 'walking_to_door') {
              v.state = 'visiting';
              v.visitTimer = 2.6 + Math.random() * 2.0;
              continue;
            } else if (v.state === 'exiting') {
              // Seamlessly re-enter from left or right Gapura!
              const reenterLeft = Math.random() > 0.5;
              v.x = reenterLeft ? -FORT_OFFSET - 115 : FORT_OFFSET + 115;
              v.targetX = reenterLeft ? -FORT_OFFSET + 180 : FORT_OFFSET - 180;
              v.facing = reenterLeft ? 1 : -1;
              v.state = 'entering';
              v.roamTimeLeft = 32 + Math.random() * 28;
            } else {
              // Finished a roaming segment: pause naturally (2-5s) ~55% of the time
              v.roamTimeLeft -= 6;
              if (Math.random() < 0.55) {
                v.state = 'idle';
                v.idleTimer = 2.0 + Math.random() * 3.0;
              } else if (v.roamTimeLeft <= 0) {
                v.state = 'exiting';
                v.exitSide = v.x < 0 ? -1 : 1;
                v.targetX =
                  v.exitSide === -1 ? -FORT_OFFSET - 120 : FORT_OFFSET + 120;
              } else if (v.visitCooldown <= 0 && Math.random() < 0.58) {
                const door = pickRandomDoor(v);
                if (door) {
                  v.state = 'walking_to_door';
                  v.visitDoor = door;
                  v.targetX = door.worldX;
                }
              } else {
                v.targetX = Math.max(
                  -980,
                  Math.min(980, v.x + (Math.random() * 380 - 190))
                );
              }
            }
          }
        }

        if (v.x < visLeft || v.x > visRight) continue;
        onScreenIdleOrWalk.push(v);

        // Grounded oval contact shadow (completely stationary on stone road!)
        actx.fillStyle = 'rgba(35, 27, 46, 0.30)';
        actx.beginPath();
        actx.ellipse(Math.round(v.x), GROUND_Y + 1, 9, 3, 0, 0, Math.PI * 2);
        actx.fill();

        const walkSheet = spritesRef.current[v.profile.walkSpriteKey];
        const fallbackImg = spritesRef.current[v.profile.spriteKey];
        const frameIdx = isWalking
          ? WALK_FRAME_ORDER[Math.floor(v.walkFrameAccum) % 4]
          : 0; // Neutral standing pose while idle

        // Single unified transform block: ALL parts (legs, body, head, accessories, tear)
        // share the exact same facing direction (+1 right / -1 left).
        actx.save();
        actx.translate(Math.round(v.x), GROUND_Y);
        actx.scale(v.facing, 1);
        if (walkSheet && walkSheet.width >= WALK_FRAME_W * 4) {
          actx.drawImage(
            walkSheet,
            frameIdx * WALK_FRAME_W,
            0,
            WALK_FRAME_W,
            WALK_FRAME_H,
            -15,
            -36,
            30,
            38
          );
        } else if (fallbackImg) {
          actx.drawImage(fallbackImg, -15, -36, 30, 38);
        }
        // Tiny blue tear droplet during Bulldoze sad state (same local facing space!)
        if (isSadMode && Math.sin(t * 7 + v.id) > -0.2) {
          actx.fillStyle = '#60a5fa';
          actx.fillRect(5, -24, 2, 3);
        }
        actx.restore();

        if (v.bubbleText && v.bubbleTimer > 0) {
          const elapsed = v.bubbleMaxDuration - v.bubbleTimer;
          const fadeIn = Math.min(1, elapsed / BUBBLE_FADE_IN);
          const fadeOut = Math.min(1, v.bubbleTimer / BUBBLE_FADE_OUT);
          const alpha = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)));
          visibleBubbles.push({
            vx: v.x,
            vy: GROUND_Y - 41,
            text: v.bubbleText,
            isSad: isSadMode || isSpecialMoment && v.bubbleText.startsWith('Sayang'),
            alpha,
          });
        }
      }

      // Rare ambient speech ONLY when no meaningful event happened for a while (cooldown <= -4)
      if (
        !hasActiveBubble &&
        globalBubbleCooldownRef.current <= -4 &&
        onScreenIdleOrWalk.length > 0
      ) {
        const speaker =
          onScreenIdleOrWalk[
            Math.floor(Math.random() * onScreenIdleOrWalk.length)
          ];
        const text = isSadMode
          ? SAD_BUBBLES[speaker.id % SAD_BUBBLES.length]
          : speaker.profile.speeches[
              Math.floor(Math.random() * speaker.profile.speeches.length)
            ];
        tryTriggerBubble(speaker, text, BUBBLE_DURATION);
      }

      // 4i. Truce protective sky shimmer dome over Istana
      if (truceOn) {
        actx.save();
        actx.strokeStyle = 'rgba(96, 165, 250, 0.55)';
        actx.lineWidth = 2.5;
        actx.beginPath();
        actx.arc(0, GROUND_Y, 146, Math.PI, 0);
        actx.stroke();
        const domeGrad = actx.createRadialGradient(0, GROUND_Y - 20, 40, 0, GROUND_Y - 20, 146);
        domeGrad.addColorStop(0, 'rgba(56, 189, 248, 0.0)');
        domeGrad.addColorStop(1, 'rgba(56, 189, 248, 0.14)');
        actx.fillStyle = domeGrad;
        actx.beginPath();
        actx.arc(0, GROUND_Y, 146, Math.PI, 0);
        actx.closePath();
        actx.fill();
        actx.restore();
      }

      // 4j. Event Particles (Bulldoze dust, Check-in/Monument sparkles)
      const aliveParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'dust') p.vy += 88 * dt;
        else p.vy += 32 * dt;
        const alpha = 1 - p.life / p.maxLife;
        actx.globalAlpha = alpha;
        actx.fillStyle = p.color;
        actx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        aliveParticles.push(p);
      }
      actx.globalAlpha = 1;
      particlesRef.current = aliveParticles;

      // 4k. Atmospheric Motes (Fireflies at Dusk/Night, Floating Leaves/Petals by Day)
      for (const m of motesRef.current) {
        if (pal.showFireflies && m.hue === 'firefly') {
          m.x += Math.sin(t * 0.7 + m.phase) * 8 * dt;
          m.y += Math.cos(t * 0.9 + m.phase) * 6 * dt;
          if (m.x < visLeft || m.x > visRight) continue;
          const pulse = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(t * 2.2 + m.phase)), 2);
          actx.globalAlpha = pulse * 0.9;
          actx.fillStyle = '#fde047';
          actx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
          actx.globalAlpha = pulse * 0.25;
          actx.fillRect(Math.round(m.x - 2), Math.round(m.y - 2), m.size + 4, m.size + 4);
        } else if (!pal.showFireflies && m.hue !== 'firefly') {
          m.x += m.vx * dt;
          m.y += Math.sin(t * 1.4 + m.phase) * 7 * dt + 6 * dt;
          if (m.x > WORLD_RIGHT) m.x = WORLD_LEFT;
          if (m.y > GROUND_Y) m.y = GROUND_Y - 190 - Math.random() * 40;
          if (m.x < visLeft || m.x > visRight) continue;
          actx.globalAlpha = 0.65;
          actx.fillStyle = m.hue === 'petal' ? '#fde68a' : '#86efac';
          actx.fillRect(Math.round(m.x), Math.round(m.y), 3, 2);
        }
      }
      actx.globalAlpha = 1;

      // 4l. Dynamic Radial Lighting Pass (Additive Glows — dramatic at Dusk & Night!)
      actx.save();
      actx.globalCompositeOperation = 'lighter';
      for (const l of lights) {
        if (l.wx < visLeft - l.radius || l.wx > visRight + l.radius) continue;
        const flick = l.flicker
          ? 0.9 + 0.1 * Math.sin(t * 9.5 + l.flicker)
          : 1;
        const effAlpha = Math.min(0.68, l.intensity * pal.lightFactor * flick);
        if (effAlpha <= 0.03) continue;
        const g = actx.createRadialGradient(
          l.wx,
          l.wy,
          4,
          l.wx,
          l.wy,
          l.radius
        );
        g.addColorStop(0, l.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        actx.globalAlpha = effAlpha;
        actx.fillStyle = g;
        actx.beginPath();
        actx.arc(l.wx, l.wy, l.radius, 0, Math.PI * 2);
        actx.fill();
      }
      actx.restore();

      actx.restore(); // end world transform

      // Subtle atmospheric phase wash
      if (pal.ambientWash) {
        actx.fillStyle = pal.ambientWash;
        actx.fillRect(0, 0, width, waterLineY);
      }
      actx.restore(); // end aboveCanvas DPR transform

      // ================================================================
      // PASS 2: COMPOSITE UPPER SCENE + REAL-TIME WATER REFLECTION (30%)
      // ================================================================
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;

      // Draw upper 70% verbatim
      ctx.drawImage(aboveCanvas, 0, 0, width, waterLineY);

      // Deep water base gradient (bottom 30%)
      const waterGrad = ctx.createLinearGradient(0, waterLineY, 0, height);
      waterGrad.addColorStop(0, pal.waterTop);
      waterGrad.addColorStop(1, pal.waterDeep);
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, waterLineY, width, waterH);

      // REAL-TIME MIRRORED VERTICAL REFLECTION with smooth sinusoidal wave ripples!
      const stripH = 2;
      ctx.save();
      ctx.globalAlpha = 0.72;
      for (let ry = 0; ry < waterH; ry += stripH) {
        const srcYLogical = waterLineY - ry - stripH;
        if (srcYLogical < 0) break;
        const wave =
          Math.sin(ry * 0.14 - t * 2.4) * (1.0 + ry * 0.042) +
          Math.cos(ry * 0.27 + t * 1.45) * 0.65;
        ctx.drawImage(
          aboveCanvas,
          0,
          Math.round(srcYLogical * dpr),
          targetW,
          Math.max(1, Math.round(stripH * dpr)),
          Math.round(wave),
          waterLineY + ry,
          width,
          stripH
        );
      }
      ctx.restore();

      // Translucent dark-water tint darkening gently with depth
      const tintGrad = ctx.createLinearGradient(0, waterLineY, 0, height);
      tintGrad.addColorStop(0, 'rgba(12, 24, 42, 0.22)');
      tintGrad.addColorStop(1, pal.waterTint);
      ctx.fillStyle = tintGrad;
      ctx.fillRect(0, waterLineY, width, waterH);

      // Shimmering vertical light reflection streaks under campfire, lanterns & monuments
      if (pal.lightFactor > 0.2) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const l of lights) {
          const sx = worldToScreenX(l.wx);
          if (sx < -60 || sx > width + 60) continue;
          const streakAlpha = Math.min(0.45, l.intensity * pal.lightFactor * 0.34);
          ctx.fillStyle = l.color;
          const streakLen = Math.min(waterH - 6, l.radius * 0.75);
          for (let ry = 4; ry < streakLen; ry += 5) {
            const w = Math.max(
              4,
              (1 - ry / streakLen) * l.radius * 0.36 +
                Math.sin(ry * 0.4 + t * 4) * 3
            );
            const offX = Math.sin(ry * 0.18 - t * 2.6 + l.wx * 0.05) * 3.5;
            ctx.globalAlpha = streakAlpha * (1 - ry / streakLen);
            ctx.fillRect(Math.round(sx - w / 2 + offX), waterLineY + ry, Math.round(w), 2);
          }
        }
        ctx.restore();
      }

      // Shoreline foam edge & moving pixel water sparkles
      ctx.fillStyle = pal.foamColor;
      for (let x = 0; x < width; x += 18) {
        const fw = 10 + Math.round(Math.sin(t * 2 + x * 0.08) * 3);
        ctx.fillRect(x, waterLineY, fw, 2);
      }
      ctx.fillStyle = pal.glintColor;
      for (let i = 0; i < 24; i++) {
        const gx =
          ((i * 83 + Math.sin(t * 0.9 + i) * 18 - cam.camX * 0.65) % width +
            width) %
          width;
        const gy = waterLineY + 6 + ((i * 29) % Math.max(10, waterH - 12));
        const flash = Math.sin(t * 2.8 + i * 1.7);
        if (flash > 0.35) {
          ctx.globalAlpha = (flash - 0.35) * 0.9;
          ctx.fillRect(Math.round(gx), Math.round(gy), i % 3 === 0 ? 8 : 5, 2);
        }
      }
      ctx.globalAlpha = 1;

      // ================================================================
      // PASS 3: CRISP SCREEN-SPACE UI OVERLAYS (NOT REFLECTED)
      // ================================================================

      // Villager contextual chat bubbles (max 1 calm ambient / max 2 during special event, smooth fade!)
      const maxBubbles = isSpecialMoment ? 2 : 1;
      const placedRects: BubbleRect[] = [];
      let shownBubbles = 0;

      ctx.font = 'bold 10px "Plus Jakarta Sans", system-ui, sans-serif';
      for (const b of visibleBubbles) {
        if (shownBubbles >= maxBubbles) break;
        const sx = worldToScreenX(b.vx);
        const sy = worldToScreenY(b.vy);
        if (sx < 40 || sx > width - 40 || sy < 24 || sy > waterLineY) continue;
        const tw = Math.ceil(ctx.measureText(b.text).width);
        const bw = tw + 14;
        const bh = 18;
        const bx = Math.round(Math.max(6, Math.min(width - bw - 6, sx - bw / 2)));
        const by = Math.round(Math.max(10, sy - bh - 4));
        const rect: BubbleRect = {
          x0: bx - 6,
          y0: by - 4,
          x1: bx + bw + 6,
          y1: by + bh + 6,
        };
        const overlaps = placedRects.some(
          (r) =>
            !(
              rect.x1 < r.x0 ||
              rect.x0 > r.x1 ||
              rect.y1 < r.y0 ||
              rect.y0 > r.y1
            )
        );
        if (overlaps) continue;
        placedRects.push(rect);
        shownBubbles += 1;

        ctx.save();
        ctx.globalAlpha = b.alpha;
        ctx.fillStyle = 'rgba(35, 27, 46, 0.25)';
        ctx.fillRect(bx + 1, by + 2, bw, bh);
        ctx.fillStyle = b.isSad ? '#eef2ff' : '#fffdf8';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = b.isSad ? '#4b456d' : '#231b2e';
        ctx.lineWidth = 1.25;
        ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

        const tailX = Math.max(bx + 6, Math.min(bx + bw - 6, sx));
        ctx.beginPath();
        ctx.moveTo(tailX - 3, by + bh);
        ctx.lineTo(tailX, by + bh + 4);
        ctx.lineTo(tailX + 3, by + bh);
        ctx.closePath();
        ctx.fillStyle = b.isSad ? '#eef2ff' : '#fffdf8';
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = b.isSad ? '#3730a3' : '#231b2e';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.text, bx + bw / 2, by + bh / 2 + 0.5);
        ctx.restore();
      }

      // Clean Hover / Tap Building Name Pill ONLY (zero permanent S1 badges!)
      const activeTarget = hovBld ?? selBld;
      if (activeTarget && !inBuildMode) {
        const hb = nextHitBoxes.find(
          (h) => h.kind === activeTarget.kind && h.id === activeTarget.id
        );
        if (hb) {
          drawHoverLabelPill(
            ctx,
            hb.label,
            worldToScreenX(hb.anchorWx),
            worldToScreenY(hb.topWy),
            width
          );
        }
      }

      // Floating gameplay callouts
      const aliveCallouts: FloatingCallout[] = [];
      for (const fc of calloutsRef.current) {
        fc.life += dt;
        if (fc.life >= fc.maxLife) continue;
        const progress = fc.life / fc.maxLife;
        const sx = worldToScreenX(fc.wx);
        const sy = worldToScreenY(fc.wy) - progress * 28;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - Math.pow(progress, 2));
        ctx.font = 'bold 12px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#231b2e';
        ctx.strokeText(fc.text, sx, sy);
        ctx.fillStyle = fc.color;
        ctx.fillText(fc.text, sx, sy);
        ctx.restore();
        aliveCallouts.push(fc);
      }
      calloutsRef.current = aliveCallouts;

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [spritesLoaded, clampCamX, getScale]);

  const phaseButtons: {
    id: DayPhaseMode;
    label: string;
    icon: React.ReactNode;
  }[] = useMemo(
    () => [
      { id: 'auto', label: 'Auto', icon: <Clock className="h-3 w-3" /> },
      { id: 'morning', label: 'Pagi', icon: <Sunrise className="h-3 w-3" /> },
      { id: 'day', label: 'Siang', icon: <Sun className="h-3 w-3" /> },
      { id: 'dusk', label: 'Senja', icon: <Sunset className="h-3 w-3" /> },
      { id: 'night', label: 'Malam', icon: <Moon className="h-3 w-3" /> },
    ],
    []
  );

  const inPlacementMode = mapMode.kind !== 'inspect';

  return (
    <section
      aria-label="Peta Panoramik 2D Kerajaan Habit"
      className="wood-card overflow-hidden rounded-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5d5bc] bg-[#f7efe0] px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-[#cfa978] bg-[#fffaf0] px-2 py-0.5 text-[10px] font-extrabold text-[#332318]">
            <Sparkles className="h-3 w-3 text-amber-600" />
            Istana Lv.{castleLevel}
          </span>
          <span className="text-[10px] font-bold text-[#6e523a]">
            {getPhaseLabel(currentPhase)} · Side-View Nusantara
          </span>
          {isTruceActive && (
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-400 bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-900">
              <Shield className="h-3 w-3" />
              Gencatan Aktif
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <div className="flex items-center rounded-xl border border-[#d6c2a5] bg-[#efe3cf] p-0.5">
            {phaseButtons.map((b) => {
              const active = phaseMode === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  id={`phase-${b.id}-btn`}
                  onClick={() => onPhaseModeChange(b.id)}
                  title={`Suasana ${b.label}`}
                  className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[10px] font-bold transition ${
                    active
                      ? 'bg-[#fffdf8] text-[#231b2e] shadow-sm'
                      : 'text-[#6e523a] hover:text-[#231b2e]'
                  }`}
                >
                  {b.icon}
                  <span className="hidden sm:inline">{b.label}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Nyalakan efek suara' : 'Bisukan efek suara'}
            className="rounded-xl border border-[#d6c2a5] bg-[#fffaf0] p-1.5 text-[#5c3e26] hover:bg-[#efe3cf]"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative h-[290px] w-full select-none overflow-hidden sm:h-[360px] lg:h-[420px]"
      >
        <canvas
          ref={canvasRef}
          id="kingdom-sideview-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            setHoveredSlot(null);
            setHoveredBuilding(null);
          }}
          className={`block h-full w-full pixelated ${
            inPlacementMode
              ? 'cursor-crosshair'
              : hoveredBuilding
                ? 'cursor-pointer'
                : 'cursor-grab active:cursor-grabbing'
          }`}
          style={{ touchAction: 'none' }}
        />

        {/* Floating Top-Right Camera Zoom Controls (+, -, Reset) */}
        <div className="pointer-events-auto absolute top-2.5 right-2.5 z-10 flex flex-col gap-1">
          <button
            type="button"
            id="zoom-in-btn"
            onClick={() => setZoom(cameraRef.current.targetZoom + 0.2)}
            aria-label="Perbesar peta"
            title="Perbesar (+)"
            className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#231b2e] bg-[#fffdf8]/95 text-[#231b2e] shadow hover:bg-[#fef3c7]"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            id="zoom-out-btn"
            onClick={() => setZoom(cameraRef.current.targetZoom - 0.2)}
            aria-label="Perkecil peta"
            title="Perkecil (-)"
            className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#231b2e] bg-[#fffdf8]/95 text-[#231b2e] shadow hover:bg-[#fef3c7]"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            id="zoom-reset-btn"
            onClick={resetCamera}
            aria-label="Reset kamera"
            title="Reset kamera"
            className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#231b2e] bg-[#fffdf8]/95 text-[#231b2e] shadow hover:bg-[#fef3c7]"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
          <span className="rounded bg-[#231b2e]/85 px-1 py-0.5 text-center text-[9px] font-bold text-[#fff1b8]">
            {zoomDisplay.toFixed(2)}x
          </span>
        </div>

        {/* Placement / Move / Rebuild Action Banner */}
        {inPlacementMode && (
          <div className="absolute top-2.5 left-2.5 right-12 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#231b2e] bg-[#fffaf0]/95 px-3 py-2 shadow-md">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold text-[#231b2e]">
                {mapMode.label}
              </p>
              <p className="text-[10px] font-medium text-[#5c3e26]">
                Geser kiri-kanan &amp; ketuk patok{' '}
                <span className="font-bold text-emerald-700">hijau bercahaya</span>{' '}
                untuk menempatkan.
                {hoveredSlot !== null
                  ? ` · ${formatSlotLabel(hoveredSlot)}`
                  : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                id="auto-pick-tile-btn"
                onClick={onAutoPickTile}
                className="rounded-lg border border-emerald-700 bg-[#2d6a4f] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#23543e]"
              >
                Pilihkan Otomatis
              </button>
              <button
                type="button"
                id="cancel-map-mode-btn"
                onClick={onCancelMapMode}
                className="inline-flex items-center gap-1 rounded-lg border border-[#cfa978] bg-[#f7efe0] px-2 py-1 text-[10px] font-bold text-[#5c3e26] hover:bg-[#ede0c7]"
              >
                <X className="h-3 w-3" />
                Batal
              </button>
            </div>
          </div>
        )}

        {!inPlacementMode && (
          <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 z-10 flex">
            <span className="truncate rounded-full border border-[#231b2e]/30 bg-[#fffdf8]/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#332318]">
              Geser kiri/kanan · Zoom/pinch · Ketuk bangunan untuk evolusi
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
