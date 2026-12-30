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
  ALL_SPRITE_KEYS,
  BASE_ROAD_TILES,
  BUILDING_VISIT_BUBBLES,
  computeAutoPaths,
  findRoadPath,
  FIXED_DECOR,
  GATE_COORD,
  GATE_INSIDE_COORD,
  GATE_OUTSIDE_COORD,
  getCampaignSpriteKey,
  getGrassVariantKey,
  getMonumentSpriteKey,
  getRoadNeighbors,
  getSpritePublicPath,
  getTileType,
  GRID_SIZE as GS,
  HALF_H,
  HALF_W,
  inBounds,
  isoToScreen,
  isTileAvailable,
  SAD_BUBBLES,
  screenToIso,
  TILE_H,
  TILE_W,
  tileKey,
  VILLAGER_PROFILES,
  type BuildingDoorInfo,
  type GridCoord,
  type VillagerProfile,
} from '@/lib/iso-map';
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

type VillagerLifeState = 'entering' | 'roaming' | 'visiting' | 'exiting';

interface VillagerEntity {
  id: number;
  profile: VillagerProfile;
  state: VillagerLifeState;
  gx: number;
  gy: number;
  fromGx: number;
  fromGy: number;
  toGx: number;
  toGy: number;
  t: number;
  speed: number;
  facing: 1 | -1;
  bobPhase: number;
  bubbleText: string | null;
  bubbleTimer: number;
  nextBubbleDelay: number;
  roamTimeLeft: number;
  visitTimer: number;
  visitBuilding: BuildingDoorInfo | null;
  exitPath: GridCoord[];
  lastVisitedId: string | null;
  visitCooldown: number;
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
  kind: 'dust' | 'sparkle' | 'splash';
}

interface FloatingCallout {
  text: string;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

interface HitBox {
  kind: 'campaign' | 'monument';
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
  label: string;
  anchorX: number;
  topY: number;
}

interface BubbleRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const ZOOM_MIN = 0.75;
const ZOOM_MAX = 2.2;
const MAP_CENTER = isoToScreen(GS / 2 - 0.5, GS / 2 - 0.5);

let nextVillagerId = 1;

function spawnVillager(
  atGate: boolean,
  profileIdx: number,
  extraNavSet?: Set<string>
): VillagerEntity {
  const profile = VILLAGER_PROFILES[profileIdx % VILLAGER_PROFILES.length];
  if (atGate) {
    return {
      id: nextVillagerId++,
      profile,
      state: 'entering',
      gx: GATE_OUTSIDE_COORD.gx,
      gy: GATE_OUTSIDE_COORD.gy,
      fromGx: GATE_OUTSIDE_COORD.gx,
      fromGy: GATE_OUTSIDE_COORD.gy,
      toGx: GATE_COORD.gx,
      toGy: GATE_COORD.gy,
      t: 0,
      speed: 0.56 + (profileIdx % 3) * 0.08,
      facing: 1,
      bobPhase: Math.random() * Math.PI * 2,
      bubbleText: BUILDING_VISIT_BUBBLES.gate_enter[profileIdx % 2],
      bubbleTimer: 3.4,
      nextBubbleDelay: 6 + Math.random() * 5,
      roamTimeLeft: 34 + Math.random() * 28,
      visitTimer: 0,
      visitBuilding: null,
      exitPath: [GATE_COORD, GATE_INSIDE_COORD],
      lastVisitedId: null,
      visitCooldown: 4 + Math.random() * 5,
    };
  }

  const start =
    BASE_ROAD_TILES[(profileIdx * 5) % BASE_ROAD_TILES.length] ?? { gx: 7, gy: 7 };
  const neighbors = getRoadNeighbors(start.gx, start.gy, extraNavSet);
  const next = neighbors[profileIdx % Math.max(1, neighbors.length)] ?? start;

  return {
    id: nextVillagerId++,
    profile,
    state: 'roaming',
    gx: start.gx,
    gy: start.gy,
    fromGx: start.gx,
    fromGy: start.gy,
    toGx: next.gx,
    toGy: next.gy,
    t: Math.random() * 0.7,
    speed: 0.42 + (profileIdx % 4) * 0.07,
    facing: 1,
    bobPhase: Math.random() * Math.PI * 2,
    bubbleText:
      profileIdx === 0
        ? profile.speeches[0]
        : profileIdx === 2
          ? profile.speeches[0]
          : null,
    bubbleTimer: profileIdx === 0 || profileIdx === 2 ? 3.8 : 0,
    nextBubbleDelay: 4 + (profileIdx % 5) * 1.8,
    roamTimeLeft: 26 + Math.random() * 34,
    visitTimer: 0,
    visitBuilding: null,
    exitPath: [],
    lastVisitedId: null,
    visitCooldown: 3 + Math.random() * 6,
  };
}

function getPhaseBackdrop(phase: DayPhase): {
  bgTop: string;
  bgBottom: string;
  tint: string | null;
  isDark: boolean;
} {
  switch (phase) {
    case 'morning':
      return {
        bgTop: '#9be2e8',
        bgBottom: '#fcecc4',
        tint: 'rgba(255, 224, 168, 0.08)',
        isDark: false,
      };
    case 'dusk':
      return {
        bgTop: '#7a6396',
        bgBottom: '#f2b184',
        tint: 'rgba(92, 48, 108, 0.19)',
        isDark: true,
      };
    case 'night':
      return {
        bgTop: '#1f1b38',
        bgBottom: '#392e5d',
        tint: 'rgba(22, 18, 52, 0.35)',
        isDark: true,
      };
    case 'day':
    default:
      return {
        bgTop: '#7fd1e6',
        bgBottom: '#dbf2e8',
        tint: null,
        isDark: false,
      };
  }
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  fill: string,
  stroke?: string,
  lineWidth = 1.5
) {
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + HALF_W, topY + HALF_H);
  ctx.lineTo(cx, topY + TILE_H);
  ctx.lineTo(cx - HALF_W, topY + HALF_H);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawSoftShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
) {
  ctx.save();
  ctx.fillStyle = 'rgba(35, 27, 46, 0.22)';
  ctx.beginPath();
  ctx.ellipse(Math.round(cx), Math.round(cy), rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHoverLabelPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  topY: number
) {
  ctx.save();
  ctx.font = 'bold 10px "Plus Jakarta Sans", system-ui, sans-serif';
  const tw = Math.ceil(ctx.measureText(text).width);
  const pw = tw + 16;
  const ph = 20;
  const bx = Math.round(cx - pw / 2);
  const by = Math.round(topY - ph - 6);

  ctx.fillStyle = 'rgba(35, 27, 46, 0.30)';
  ctx.fillRect(bx + 1, by + 2, pw, ph);

  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(bx, by, pw, ph);
  ctx.strokeStyle = '#231b2e';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx + 0.5, by + 0.5, pw - 1, ph - 1);

  ctx.fillStyle = '#231b2e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, by + ph / 2 + 0.5);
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
  const spritesRef = useRef<Record<string, HTMLImageElement>>({});
  const villagersRef = useRef<VillagerEntity[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const calloutsRef = useRef<FloatingCallout[]>([]);
  const hitBoxesRef = useRef<HitBox[]>([]);
  const sadUntilRef = useRef<number>(0);
  const lastEventIdRef = useRef<string | null>(null);
  const splashTimerRef = useRef<number>(0);
  const gateSpawnCooldownRef = useRef<number>(0);

  const cameraRef = useRef<{ panX: number; panY: number; zoom: number }>({
    panX: 0,
    panY: 0,
    zoom: 1.0,
  });
  const [zoomDisplay, setZoomDisplay] = useState(1.0);
  const [hoveredTile, setHoveredTile] = useState<GridCoord | null>(null);
  const [hoveredBuilding, setHoveredBuilding] = useState<InspectedSelection | null>(null);
  const [spritesLoaded, setSpritesLoaded] = useState(0);
  const [autoPhase, setAutoPhase] = useState<DayPhase>('day');

  // Auto-Path computation (re-routes smoothly whenever buildings move/build/bulldoze!)
  const autoPathData = useMemo(
    () => computeAutoPaths(campaigns, monuments),
    [campaigns, monuments]
  );

  // Initialize starting villager crowd (10 unique Nusantara characters!)
  useEffect(() => {
    if (villagersRef.current.length === 0) {
      villagersRef.current = Array.from({ length: 10 }, (_, idx) =>
        spawnVillager(false, idx, autoPathData.pathTiles)
      );
    }
  }, [autoPathData.pathTiles]);

  const propsRef = useRef({
    campaigns,
    todayLogs,
    monuments,
    castleLevel,
    isTruceActive,
    mapMode,
    hoveredTile,
    hoveredBuilding,
    inspectedSelection,
    currentPhase: 'day' as DayPhase,
    autoPathData,
  });

  useEffect(() => {
    const updateClock = () => setAutoPhase(getPhaseFromHour(getLocalHour(timezone)));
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
      hoveredTile,
      hoveredBuilding,
      inspectedSelection,
      currentPhase,
      autoPathData,
    };
  }, [
    campaigns,
    todayLogs,
    monuments,
    castleLevel,
    isTruceActive,
    mapMode,
    hoveredTile,
    hoveredBuilding,
    inspectedSelection,
    currentPhase,
    autoPathData,
  ]);

  useEffect(() => {
    const isDesktop = window.innerWidth >= 1024;
    const z = isDesktop ? 1.15 : 1.0;
    cameraRef.current.zoom = z;
    setZoomDisplay(z);
  }, []);

  // Preload ALL transparent PNG sprites (including 4 grass variants, 4 water frames, 4 waterwheel frames, 10 villagers)
  useEffect(() => {
    let cancelled = false;
    ALL_SPRITE_KEYS.forEach((key) => {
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

  const clampPan = useCallback((panX: number, panY: number, zoom: number) => {
    const maxPanX = Math.max(240, 460 * zoom);
    const maxPanY = Math.max(190, 340 * zoom);
    return {
      panX: Math.max(-maxPanX, Math.min(maxPanX, panX)),
      panY: Math.max(-maxPanY, Math.min(maxPanY, panY)),
    };
  }, []);

  const setZoom = useCallback(
    (nextZoom: number) => {
      const clamped = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Number(nextZoom.toFixed(2))));
      const c = cameraRef.current;
      const ratio = clamped / c.zoom;
      const pan = clampPan(c.panX * ratio, c.panY * ratio, clamped);
      cameraRef.current = { zoom: clamped, panX: pan.panX, panY: pan.panY };
      setZoomDisplay(clamped);
    },
    [clampPan]
  );

  const resetCamera = useCallback(() => {
    const z = window.innerWidth >= 1024 ? 1.15 : 1.0;
    cameraRef.current = { panX: 0, panY: 0, zoom: z };
    setZoomDisplay(z);
  }, []);

  // Trigger particles, callouts, and sad villagers on gameplay events
  useEffect(() => {
    if (!activeEvent || activeEvent.id === lastEventIdRef.current) return;
    lastEventIdRef.current = activeEvent.id;

    const coords = activeEvent.gridCoords;
    const targetScreen = coords ? isoToScreen(coords.gx, coords.gy) : { x: 0, y: 200 };
    const cx = targetScreen.x;
    const cy = targetScreen.y + 8;

    if (activeEvent.kind === 'bulldoze') {
      sadUntilRef.current = Date.now() + 8500;
      const dustColors = ['#d6c2a5', '#b99d7c', '#9c8369', '#e5d5bc', '#7c6650'];
      for (let i = 0; i < 28; i++) {
        const angle = (Math.PI * 2 * i) / 28 + Math.random() * 0.25;
        const speed = 28 + Math.random() * 68;
        particlesRef.current.push({
          x: cx + (Math.random() - 0.5) * 32,
          y: cy + (Math.random() - 0.5) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * 0.65 - 24,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.6,
          size: 4 + Math.floor(Math.random() * 5),
          color: dustColors[i % dustColors.length],
          kind: 'dust',
        });
      }
      calloutsRef.current.push({
        text: 'DIRUNTUHKAN...',
        x: cx,
        y: cy - 30,
        life: 0,
        maxLife: 2.2,
        color: '#fda4af',
      });
      // Let 2 villagers immediately show empathetic sad bubbles
      villagersRef.current.slice(0, 3).forEach((v, idx) => {
        if (idx < 2) {
          v.bubbleText = SAD_BUBBLES[idx % SAD_BUBBLES.length];
          v.bubbleTimer = 5.5 + idx * 0.7;
        }
      });
    } else if (activeEvent.kind === 'done' || activeEvent.kind === 'monument') {
      const spColors = ['#fff1b8', '#ffbe55', '#fde047', '#ffffff', '#6ee7b7'];
      const count = activeEvent.kind === 'monument' ? 32 : 16;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        const speed = 25 + Math.random() * 55;
        particlesRef.current.push({
          x: cx + (Math.random() - 0.5) * 24,
          y: cy - 12,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * 0.6 - 36,
          life: 0,
          maxLife: 0.7 + Math.random() * 0.5,
          size: 3 + Math.floor(Math.random() * 3),
          color: spColors[i % spColors.length],
          kind: 'sparkle',
        });
      }
      calloutsRef.current.push({
        text: activeEvent.calloutText || '+1 POIN!',
        x: cx,
        y: cy - 36,
        life: 0,
        maxLife: 1.9,
        color: '#fef08a',
      });
    } else if (activeEvent.kind === 'create') {
      const dustColors = ['#fde68a', '#e5d5bc', '#ffffff'];
      for (let i = 0; i < 16; i++) {
        particlesRef.current.push({
          x: cx + (Math.random() - 0.5) * 26,
          y: cy,
          vx: (Math.random() - 0.5) * 60,
          vy: -20 - Math.random() * 45,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.35,
          size: 4,
          color: dustColors[i % dustColors.length],
          kind: 'sparkle',
        });
      }
      calloutsRef.current.push({
        text: 'DIBANGUN!',
        x: cx,
        y: cy - 32,
        life: 0,
        maxLife: 1.8,
        color: '#bbf7d0',
      });
    }
  }, [activeEvent]);

  const clientToWorld = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { wx: 0, wy: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const { panX, panY, zoom } = cameraRef.current;
    const wx = (sx - rect.width / 2 - panX) / zoom + MAP_CENTER.x;
    const wy = (sy - rect.height / 2 - panY) / zoom + MAP_CENTER.y;
    return { wx, wy };
  }, []);

  const hitTestBuilding = useCallback((wx: number, wy: number): InspectedSelection | null => {
    const hitBoxes = [...hitBoxesRef.current].sort((a, b) => b.depth - a.depth);
    for (const hb of hitBoxes) {
      if (wx >= hb.x && wx <= hb.x + hb.w && wy >= hb.y && wy <= hb.y + hb.h) {
        return { kind: hb.kind, id: hb.id };
      }
    }
    const iso = screenToIso(wx, wy);
    const camp = propsRef.current.campaigns.find(
      (c) => c.status === 'active' && c.grid_x === iso.gx && c.grid_y === iso.gy
    );
    if (camp) return { kind: 'campaign', id: camp.id };
    const mon = propsRef.current.monuments.find(
      (m) => m.is_visible_on_map && m.grid_x === iso.gx && m.grid_y === iso.gy
    );
    if (mon) return { kind: 'monument', id: mon.id };
    return null;
  }, []);

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
    pinchDist: number | null;
    pinchZoom: number;
  }>({
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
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
        startY: e.clientY,
        startPanX: cameraRef.current.panX,
        startPanY: cameraRef.current.panY,
        moved: false,
        pinchDist: null,
        pinchZoom: cameraRef.current.zoom,
      };
    } else if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      dragStateRef.current.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      dragStateRef.current.pinchZoom = cameraRef.current.zoom;
      dragStateRef.current.moved = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { wx, wy } = clientToWorld(e.clientX, e.clientY);
    const tile = screenToIso(wx, wy);
    if (inBounds(tile.gx, tile.gy)) {
      setHoveredTile((prev) =>
        prev && prev.gx === tile.gx && prev.gy === tile.gy ? prev : tile
      );
    } else {
      setHoveredTile(null);
    }

    if (propsRef.current.mapMode.kind === 'inspect') {
      const hit = hitTestBuilding(wx, wy);
      setHoveredBuilding((prev) => {
        if (!prev && !hit) return prev;
        if (prev && hit && prev.kind === hit.kind && prev.id === hit.id) return prev;
        return hit;
      });
    } else {
      setHoveredBuilding(null);
    }

    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2 && dragStateRef.current.pinchDist) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const scale = dist / dragStateRef.current.pinchDist;
      const nextZoom = Math.max(
        ZOOM_MIN,
        Math.min(ZOOM_MAX, dragStateRef.current.pinchZoom * scale)
      );
      const pan = clampPan(cameraRef.current.panX, cameraRef.current.panY, nextZoom);
      cameraRef.current = { zoom: nextZoom, panX: pan.panX, panY: pan.panY };
      setZoomDisplay(Number(nextZoom.toFixed(2)));
      return;
    }

    if (activePointersRef.current.size === 1) {
      const dx = e.clientX - dragStateRef.current.startX;
      const dy = e.clientY - dragStateRef.current.startY;
      if (Math.hypot(dx, dy) >= 6) {
        dragStateRef.current.moved = true;
      }
      if (dragStateRef.current.moved) {
        const pan = clampPan(
          dragStateRef.current.startPanX + dx,
          dragStateRef.current.startPanY + dy,
          cameraRef.current.zoom
        );
        cameraRef.current.panX = pan.panX;
        cameraRef.current.panY = pan.panY;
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
      const iso = screenToIso(wx, wy);
      if (inBounds(iso.gx, iso.gy)) {
        onPickGridTile(iso.gx, iso.gy);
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
      const delta = e.deltaY < 0 ? 0.14 : -0.14;
      const next = Math.max(
        ZOOM_MIN,
        Math.min(ZOOM_MAX, Number((cameraRef.current.zoom + delta).toFixed(2)))
      );
      const ratio = next / cameraRef.current.zoom;
      const pan = clampPan(
        cameraRef.current.panX * ratio,
        cameraRef.current.panY * ratio,
        next
      );
      cameraRef.current = { zoom: next, panX: pan.panX, panY: pan.panY };
      setZoomDisplay(next);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [clampPan]);

  // Main requestAnimationFrame Kairosoft Living Kingdom Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = container.clientWidth || 640;
      const height = container.clientHeight || 400;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;

      const {
        campaigns: camps,
        monuments: mons,
        isTruceActive: truce,
        mapMode: mode,
        hoveredTile: hover,
        hoveredBuilding: hovBld,
        inspectedSelection: selBld,
        currentPhase: phase,
        autoPathData: pathInfo,
      } = propsRef.current;
      const sprites = spritesRef.current;
      const isSad = now < sadUntilRef.current;
      const backdrop = getPhaseBackdrop(phase);
      const waterFrame = Math.floor(now / 360) % 4;
      const wheelFrame = Math.floor(now / 210) % 4;

      // Layer 0: Atmospheric sky backdrop
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, backdrop.bgTop);
      skyGrad.addColorStop(1, backdrop.bgBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      if (phase === 'night') {
        ctx.fillStyle = '#fff1b8';
        for (let i = 0; i < 24; i++) {
          const sx = (i * 73) % Math.max(1, width);
          const sy = (i * 41) % Math.max(1, Math.floor(height * 0.45));
          const alpha = 0.35 + 0.65 * Math.abs(Math.sin(now / 900 + i * 1.7));
          ctx.globalAlpha = alpha;
          ctx.fillRect(sx, sy, 2, 2);
        }
        ctx.globalAlpha = 1;
      }

      // Apply camera transform
      const { panX, panY, zoom } = cameraRef.current;
      ctx.save();
      ctx.translate(width / 2 + panX, height / 2 + panY);
      ctx.scale(zoom, zoom);
      ctx.translate(-MAP_CENTER.x, -MAP_CENTER.y);
      ctx.imageSmoothingEnabled = false;

      // Diorama earth base lip (gives floating island warmth)
      const leftCorner = isoToScreen(0, GS);
      const bottomCorner = isoToScreen(GS, GS);
      const rightCorner = isoToScreen(GS, 0);
      ctx.beginPath();
      ctx.moveTo(leftCorner.x, leftCorner.y);
      ctx.lineTo(bottomCorner.x, bottomCorner.y);
      ctx.lineTo(bottomCorner.x, bottomCorner.y + 18);
      ctx.lineTo(leftCorner.x, leftCorner.y + 18);
      ctx.closePath();
      ctx.fillStyle = '#6e473b';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(bottomCorner.x, bottomCorner.y);
      ctx.lineTo(rightCorner.x, rightCorner.y);
      ctx.lineTo(rightCorner.x, rightCorner.y + 18);
      ctx.lineTo(bottomCorner.x, bottomCorner.y + 18);
      ctx.closePath();
      ctx.fillStyle = '#4b362f';
      ctx.fill();

      const excludeId =
        mode.kind === 'move-campaign' ||
        mode.kind === 'move-monument' ||
        mode.kind === 'rebuild-monument'
          ? mode.id
          : undefined;
      const inBuildMode = mode.kind !== 'inspect';

      // Layer 1: Seamless 16x16 Ground Tiles (ZERO black grid lines in normal mode!)
      for (let sum = 0; sum <= (GS - 1) * 2; sum++) {
        for (let gx = 0; gx < GS; gx++) {
          const gy = sum - gx;
          if (gy < 0 || gy >= GS) continue;
          const pos = isoToScreen(gx, gy);
          const tileType = getTileType(gx, gy);
          const key = tileKey(gx, gy);

          let spriteKey: string;
          if (tileType === 'water' || tileType === 'bridge') {
            spriteKey = `tiles/water_f${waterFrame}`;
          } else if (tileType === 'cobble') {
            spriteKey = 'tiles/cobble';
          } else if (tileType === 'flowers') {
            spriteKey = 'tiles/flowers';
          } else if (pathInfo.pathTiles.has(key)) {
            spriteKey = 'tiles/path';
          } else {
            spriteKey = getGrassVariantKey(gx, gy);
          }

          const tileImg = sprites[spriteKey] ?? sprites['tiles/grass'];
          if (tileImg) {
            ctx.drawImage(tileImg, pos.x - HALF_W, pos.y, TILE_W + 0.6, TILE_H + 0.5);
          }

          // Green/Red placement highlights ONLY appear in Placement/Move/Rebuild Mode!
          if (inBuildMode) {
            const avail = isTileAvailable(gx, gy, camps, mons, excludeId);
            const isHovered = hover && hover.gx === gx && hover.gy === gy;
            if (avail) {
              drawDiamond(
                ctx,
                pos.x,
                pos.y,
                isHovered ? 'rgba(34, 197, 94, 0.56)' : 'rgba(34, 197, 94, 0.26)',
                isHovered ? '#ffffff' : 'rgba(21, 128, 61, 0.72)',
                isHovered ? 2.2 : 1.0
              );
            } else {
              drawDiamond(
                ctx,
                pos.x,
                pos.y,
                isHovered ? 'rgba(239, 68, 68, 0.52)' : 'rgba(239, 68, 68, 0.18)',
                isHovered ? '#fecaca' : 'rgba(185, 28, 28, 0.36)',
                isHovered ? 2 : 0.8
              );
            }
          }
        }
      }

      // Layer 1.5: Unified Single Wooden Arched Bridge flush over river at (1..2, 7)
      const bridgeImg = sprites['decor/bridge_full'];
      if (bridgeImg) {
        const bCenter = isoToScreen(1.5, 7);
        drawSoftShadow(ctx, bCenter.x, bCenter.y + 18, 46, 16);
        ctx.drawImage(bridgeImg, Math.round(bCenter.x - 80), Math.round(bCenter.y - 36), 160, 96);
      }

      // Small outside road approach stub outside Candi Bentar Gate (7, 16) so exit reads clearly
      const cobbleImg = sprites['tiles/cobble'];
      if (cobbleImg) {
        const gOut = isoToScreen(GATE_COORD.gx, 16);
        ctx.drawImage(cobbleImg, gOut.x - HALF_W, gOut.y, TILE_W, TILE_H);
      }

      // Spawn continuous tiny water splash droplets beneath both rotating waterwheels
      splashTimerRef.current += dt;
      if (splashTimerRef.current >= 0.16) {
        splashTimerRef.current = 0;
        for (const gy of [4, 10]) {
          const wp = isoToScreen(1, gy);
          for (let s = 0; s < 2; s++) {
            particlesRef.current.push({
              x: wp.x + (Math.random() - 0.5) * 18,
              y: wp.y + 18 + (Math.random() - 0.5) * 6,
              vx: (Math.random() - 0.5) * 18,
              vy: -14 - Math.random() * 14,
              life: 0,
              maxLife: 0.45 + Math.random() * 0.25,
              size: 2.5,
              color: s === 0 ? '#e0faff' : '#8be6f0',
              kind: 'splash',
            });
          }
        }
      }

      // Dynamic villager population scaling: 8-10 base, +2 per active building/monument (capped 22)
      const activeBuildingCount =
        camps.filter((c) => c.status === 'active').length +
        mons.filter((m) => m.is_visible_on_map).length;
      const desiredVillagers = Math.min(22, Math.max(10, 8 + activeBuildingCount * 2));
      gateSpawnCooldownRef.current = Math.max(0, gateSpawnCooldownRef.current - dt);
      if (villagersRef.current.length < desiredVillagers && gateSpawnCooldownRef.current <= 0) {
        villagersRef.current.push(
          spawnVillager(true, nextVillagerId, pathInfo.pathTiles)
        );
        gateSpawnCooldownRef.current = 1.6;
      }

      // Update Living Villagers State Machine (Entering Gate -> Roaming -> Visiting Buildings -> Exiting Gate)
      const speedFactor = isSad ? 0.42 : 1.0;
      const doors = pathInfo.buildingDoors;
      const keptVillagers: VillagerEntity[] = [];

      for (const v of villagersRef.current) {
        v.visitCooldown = Math.max(0, v.visitCooldown - dt);

        if (v.bubbleTimer > 0) {
          v.bubbleTimer -= dt;
          if (v.bubbleTimer <= 0) v.bubbleText = null;
        }

        // VISITING inside a building / facility for 2.2 - 3.6 seconds
        if (v.state === 'visiting') {
          v.visitTimer -= dt;
          if (v.visitTimer <= 0) {
            v.state = 'roaming';
            v.visitCooldown = 10 + Math.random() * 10;
            if (v.visitBuilding && !isSad) {
              const cat = v.visitBuilding.category;
              const lines = BUILDING_VISIT_BUBBLES[cat];
              if (lines && lines.length > 0 && Math.random() < 0.78) {
                v.bubbleText = lines[Math.floor(Math.random() * lines.length)];
                v.bubbleTimer = 3.6;
              }
            }
            v.visitBuilding = null;
          }
          keptVillagers.push(v);
          continue;
        }

        // Move toward next waypoint
        v.t += dt * v.speed * speedFactor;
        if (v.t >= 1) {
          v.t = 0;
          const prevGx = v.fromGx;
          const prevGy = v.fromGy;
          v.fromGx = v.toGx;
          v.fromGy = v.toGy;

          if (v.state === 'entering') {
            if (v.exitPath.length > 0) {
              const step = v.exitPath.shift()!;
              v.toGx = step.gx;
              v.toGy = step.gy;
            } else {
              v.state = 'roaming';
              const neighbors = getRoadNeighbors(v.fromGx, v.fromGy, pathInfo.pathTiles);
              const next = neighbors[Math.floor(Math.random() * neighbors.length)] ?? {
                gx: v.fromGx,
                gy: v.fromGy,
              };
              v.toGx = next.gx;
              v.toGy = next.gy;
            }
          } else if (v.state === 'exiting') {
            if (v.exitPath.length > 0) {
              const step = v.exitPath.shift()!;
              v.toGx = step.gx;
              v.toGy = step.gy;
            } else {
              // Exited out through Candi Bentar Gate! Replace with a fresh visitor at the gate
              continue;
            }
          } else {
            // Check if villager wants to visit an adjacent building or market stall!
            if (v.visitCooldown <= 0 && !isSad) {
              const matchingDoor = doors.find(
                (d) =>
                  d.id !== v.lastVisitedId &&
                  d.doorRoad.gx === Math.round(v.fromGx) &&
                  d.doorRoad.gy === Math.round(v.fromGy)
              );
              if (matchingDoor && Math.random() < 0.42) {
                v.state = 'visiting';
                v.visitBuilding = matchingDoor;
                v.lastVisitedId = matchingDoor.id;
                v.visitTimer = 2.4 + Math.random() * 1.4;
                v.gx = v.fromGx;
                v.gy = v.fromGy;
                keptVillagers.push(v);
                continue;
              }
            }

            // Decide if ready to leave through Candi Bentar Gate
            if (v.roamTimeLeft <= 0 && keptVillagers.length >= 6) {
              const pathToGate = findRoadPath(
                { gx: v.fromGx, gy: v.fromGy },
                GATE_COORD,
                pathInfo.pathTiles
              );
              if (pathToGate.length > 0) {
                v.state = 'exiting';
                v.exitPath = [...pathToGate, GATE_OUTSIDE_COORD];
                v.bubbleText =
                  BUILDING_VISIT_BUBBLES.gate_exit[
                    Math.floor(Math.random() * BUILDING_VISIT_BUBBLES.gate_exit.length)
                  ];
                v.bubbleTimer = 3.2;
                const first = v.exitPath.shift()!;
                v.toGx = first.gx;
                v.toGy = first.gy;
              }
            }

            if (v.state === 'roaming') {
              const neighbors = getRoadNeighbors(
                Math.round(v.fromGx),
                Math.round(v.fromGy),
                pathInfo.pathTiles
              );
              const forward = neighbors.filter(
                (n) => !(n.gx === Math.round(prevGx) && n.gy === Math.round(prevGy))
              );
              const pool = forward.length > 0 ? forward : neighbors;
              const pick = pool[Math.floor(Math.random() * pool.length)] ?? {
                gx: v.fromGx,
                gy: v.fromGy,
              };
              v.toGx = pick.gx;
              v.toGy = pick.gy;
            }
          }

          const dx = isoToScreen(v.toGx, v.toGy).x - isoToScreen(v.fromGx, v.fromGy).x;
          if (Math.abs(dx) > 0.8) v.facing = dx >= 0 ? 1 : -1;
        }

        v.gx = v.fromGx + (v.toGx - v.fromGx) * v.t;
        v.gy = v.fromGy + (v.toGy - v.fromGy) * v.t;
        if (v.state === 'roaming') {
          v.roamTimeLeft -= dt;
          if (!v.bubbleText) {
            v.nextBubbleDelay -= dt;
            if (v.nextBubbleDelay <= 0) {
              const pool = isSad ? SAD_BUBBLES : v.profile.speeches;
              v.bubbleText = pool[Math.floor(Math.random() * pool.length)];
              v.bubbleTimer = 3.5 + Math.random() * 1.2;
              v.nextBubbleDelay = 9 + Math.random() * 10;
            }
          }
        }
        keptVillagers.push(v);
      }
      villagersRef.current = keptVillagers;

      // Layer 2: Depth-Sorted Entities (Painter's Algorithm by gx + gy)
      interface RenderItem {
        depth: number;
        draw: () => void;
      }
      const items: RenderItem[] = [];
      const nextHitBoxes: HitBox[] = [];

      // Fixed Decor, Perimeter Fortress Walls, Watchtowers, Market Stalls, Candi Bentar, Lanterns, Trees
      for (const dec of FIXED_DECOR) {
        const key = dec.id.startsWith('waterwheel')
          ? `decor/waterwheel_f${wheelFrame}`
          : dec.spriteKey;
        const img = sprites[key];
        if (!img) continue;
        const pos = isoToScreen(dec.gx, dec.gy);
        const depth = dec.gx + dec.gy + (dec.depthBias ?? 0.2);

        items.push({
          depth,
          draw: () => {
            if (dec.shadowRx && dec.shadowRy) {
              drawSoftShadow(ctx, pos.x + 2, pos.y + 18, dec.shadowRx, dec.shadowRy);
            }
            const drawX = Math.round(pos.x - dec.drawW / 2);
            const drawY = Math.round(pos.y + (dec.anchorOffsetY ?? 18) - dec.drawH);
            ctx.drawImage(img, drawX, drawY, dec.drawW, dec.drawH);

            // Warm amber glow at dusk/night on lanterns, Keraton, and market stalls
            if (backdrop.isDark && dec.glowRadius) {
              const glowY = dec.id.startsWith('lantern') ? pos.y - 12 : pos.y - 24;
              const g = ctx.createRadialGradient(pos.x, glowY, 2, pos.x, glowY, dec.glowRadius);
              g.addColorStop(0, 'rgba(255, 214, 112, 0.42)');
              g.addColorStop(1, 'rgba(255, 190, 85, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(pos.x, glowY, dec.glowRadius, 0, Math.PI * 2);
              ctx.fill();
            }
          },
        });
      }

      // Active Threats near Candi Bentar Gate
      const activeThreats = camps.filter((c) => c.status === 'active' && c.archetype === 'threat');
      const activeFogs = camps.filter((c) => c.status === 'active' && c.archetype === 'fog');
      if (activeThreats.length > 0 && sprites['threats/sleepwalker']) {
        const tPos = isoToScreen(8.5, 15.2);
        const floatY = Math.sin(now / 520) * 4;
        items.push({
          depth: 24.4,
          draw: () => {
            ctx.save();
            ctx.globalAlpha = truce ? 0.35 : 0.94;
            ctx.drawImage(
              sprites['threats/sleepwalker'],
              Math.round(tPos.x - 22),
              Math.round(tPos.y - 42 + floatY),
              46,
              50
            );
            ctx.restore();
          },
        });
      }
      if (activeFogs.length > 0 && sprites['threats/fog_wisp']) {
        const fPos = isoToScreen(5.8, 15.2);
        const driftX = Math.sin(now / 700) * 5;
        items.push({
          depth: 21.8,
          draw: () => {
            ctx.save();
            ctx.globalAlpha = truce ? 0.28 : 0.8;
            ctx.drawImage(
              sprites['threats/fog_wisp'],
              Math.round(fPos.x - 28 + driftX),
              Math.round(fPos.y - 34),
              58,
              50
            );
            ctx.restore();
          },
        });
      }

      // Active Habit Campaign Buildings (NO permanent S1 box!)
      for (const camp of camps) {
        if (camp.status !== 'active') continue;
        if (typeof camp.grid_x !== 'number' || typeof camp.grid_y !== 'number') continue;
        const spKey = getCampaignSpriteKey(camp);
        const img = sprites[spKey];
        const pos = isoToScreen(camp.grid_x, camp.grid_y);
        const stage =
          camp.visual_stage ?? computeVisualStage(camp.progress_days, camp.target_days);
        const isMovingThis = mode.kind === 'move-campaign' && mode.id === camp.id;
        const isTall = spKey.includes('tower_t3') || spKey.includes('tower_t2');
        const drawW = spKey.includes('_t3') ? 102 : 94;
        const drawH = isTall ? (spKey.includes('t3') ? 116 : 100) : 88;
        const drawX = Math.round(pos.x - drawW / 2);
        const drawY = Math.round(pos.y + 24 - drawH);
        const depth = camp.grid_x + camp.grid_y + 0.35;
        const hasVisitor = villagersRef.current.some(
          (v) => v.state === 'visiting' && v.visitBuilding?.id === camp.id
        );

        nextHitBoxes.push({
          kind: 'campaign',
          id: camp.id,
          x: drawX + 10,
          y: drawY + 8,
          w: drawW - 20,
          h: drawH - 12,
          depth,
          label: `${camp.lore_name} · Stage ${stage}`,
          anchorX: pos.x,
          topY: drawY + 4,
        });

        items.push({
          depth,
          draw: () => {
            ctx.save();
            if (isMovingThis) ctx.globalAlpha = 0.48;
            drawSoftShadow(ctx, pos.x + 2, pos.y + 18, 34, 15);
            if (stage >= 7) {
              const pulse = 0.25 + 0.1 * Math.sin(now / 500 + camp.grid_x!);
              const g = ctx.createRadialGradient(pos.x, pos.y - 12, 4, pos.x, pos.y - 12, 48);
              g.addColorStop(0, `rgba(255, 224, 102, ${pulse})`);
              g.addColorStop(1, 'rgba(255, 190, 85, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(pos.x, pos.y - 12, 48, 0, Math.PI * 2);
              ctx.fill();
            }
            if (img) {
              ctx.drawImage(img, drawX, drawY, drawW, drawH);
            }
            if (backdrop.isDark) {
              const g = ctx.createRadialGradient(pos.x, pos.y - 16, 2, pos.x, pos.y - 16, 30);
              g.addColorStop(0, 'rgba(255, 214, 112, 0.34)');
              g.addColorStop(1, 'rgba(255, 190, 85, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(pos.x, pos.y - 16, 30, 0, Math.PI * 2);
              ctx.fill();
            }
            // Subtle activity sparkle when a villager is currently inside!
            if (hasVisitor) {
              const sy = Math.sin(now / 180) * 3;
              ctx.fillStyle = '#fef08a';
              ctx.fillRect(Math.round(pos.x - 2), Math.round(drawY + 8 + sy), 4, 4);
            }
            ctx.restore();
          },
        });
      }

      // Visible Completed Monuments (Stage 10 — Always gleaming gold, NO permanent box!)
      for (const mon of mons) {
        if (!mon.is_visible_on_map) continue;
        if (typeof mon.grid_x !== 'number' || typeof mon.grid_y !== 'number') continue;
        const spKey = getMonumentSpriteKey(mon);
        const img = sprites[spKey];
        const pos = isoToScreen(mon.grid_x, mon.grid_y);
        const isMovingThis = mode.kind === 'move-monument' && mode.id === mon.id;
        const drawW = 104;
        const drawH = spKey.includes('tower_t3') ? 116 : 98;
        const drawX = Math.round(pos.x - drawW / 2);
        const drawY = Math.round(pos.y + 24 - drawH);
        const depth = mon.grid_x + mon.grid_y + 0.4;

        nextHitBoxes.push({
          kind: 'monument',
          id: mon.id,
          x: drawX + 10,
          y: drawY + 8,
          w: drawW - 20,
          h: drawH - 12,
          depth,
          label: `${mon.lore_name} · Monumen`,
          anchorX: pos.x,
          topY: drawY + 4,
        });

        items.push({
          depth,
          draw: () => {
            ctx.save();
            if (isMovingThis) ctx.globalAlpha = 0.48;
            drawSoftShadow(ctx, pos.x + 2, pos.y + 18, 36, 16);
            const pulse = 0.34 + 0.14 * Math.sin(now / 420 + mon.grid_x!);
            const g = ctx.createRadialGradient(pos.x, pos.y - 16, 6, pos.x, pos.y - 16, 56);
            g.addColorStop(0, `rgba(255, 241, 184, ${pulse + 0.12})`);
            g.addColorStop(0.5, `rgba(255, 190, 85, ${pulse * 0.58})`);
            g.addColorStop(1, 'rgba(255, 190, 85, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y - 16, 56, 0, Math.PI * 2);
            ctx.fill();

            if (img) {
              ctx.drawImage(img, drawX, drawY, drawW, drawH);
            }

            ctx.fillStyle = '#fff9db';
            for (let s = 0; s < 3; s++) {
              const ang = now / 900 + s * 2.1 + mon.grid_x!;
              const sx = Math.round(pos.x + Math.cos(ang) * 32);
              const sy = Math.round(pos.y - 24 + Math.sin(ang * 1.4) * 16);
              ctx.fillRect(sx, sy, 3, 3);
            }
            ctx.restore();
          },
        });
      }

      // 10-Type Living Chibi Villagers (Natural gentle 1-1.4px bob + slight sway + oval shadow!)
      const bubbleCandidates: Array<{
        text: string;
        cx: number;
        bottomY: number;
        isSad: boolean;
        priority: number;
      }> = [];

      for (const v of villagersRef.current) {
        if (v.state === 'visiting') continue; // inside building briefly!
        const img = sprites[v.profile.spriteKey];
        if (!img) continue;
        const pos = isoToScreen(v.gx, v.gy);
        // Subtle natural Kairosoft walk step (MAX 1.3px vertical bob!)
        const stepCycle = Math.sin(now / 155 + v.bobPhase);
        const bob = Math.abs(stepCycle) * (isSad ? 0.6 : 1.3);
        const swayRad = stepCycle * (isSad ? 0.02 : 0.045);
        const depth = v.gx + v.gy + 0.45;

        items.push({
          depth,
          draw: () => {
            const vw = 25;
            const vh = 32;
            // Crisp dark oval shadow directly beneath feet
            ctx.fillStyle = 'rgba(35, 27, 46, 0.28)';
            ctx.beginPath();
            ctx.ellipse(pos.x, pos.y + 16, 7.5, 3.5, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.translate(pos.x, pos.y + 16 - bob);
            ctx.rotate(swayRad);
            ctx.scale(v.facing, 1);
            ctx.drawImage(img, -vw / 2, -vh, vw, vh);
            ctx.restore();

            if (isSad) {
              const ty = (now / 120 + v.id * 4) % 7;
              ctx.fillStyle = '#60a5fa';
              ctx.fillRect(Math.round(pos.x + 5), Math.round(pos.y - 6 + ty), 2.5, 3.5);
            }
          },
        });

        if (v.bubbleText) {
          bubbleCandidates.push({
            text: v.bubbleText,
            cx: pos.x,
            bottomY: pos.y - 18 - bob,
            isSad,
            priority: v.bubbleTimer,
          });
        }
      }

      // Sort & render all world entities with painter's algorithm
      items.sort((a, b) => a.depth - b.depth);
      for (const it of items) {
        it.draw();
      }
      hitBoxesRef.current = nextHitBoxes;

      // Ambient time-of-day lighting wash
      if (backdrop.tint) {
        ctx.fillStyle = backdrop.tint;
        ctx.fillRect(-600, -100, 1200, 900);
      }

      if (truce) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(rightCorner.x, rightCorner.y);
        ctx.lineTo(bottomCorner.x, bottomCorner.y);
        ctx.lineTo(leftCorner.x, leftCorner.y);
        ctx.closePath();
        ctx.stroke();
      }

      // Particles (dust, sparkles, water splashes)
      const aliveParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'dust' || p.kind === 'splash') p.vy += 45 * dt;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.kind === 'dust') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        }
        ctx.restore();
        aliveParticles.push(p);
      }
      particlesRef.current = aliveParticles;

      // Anti-overlap speech bubbles (MAX 2 on mobile, MAX 3 on desktop!)
      const maxBubbles = width < 500 ? 2 : 3;
      const placedRects: BubbleRect[] = [];
      bubbleCandidates.sort((a, b) => b.priority - a.priority);
      let drawnCount = 0;

      for (const b of bubbleCandidates) {
        if (drawnCount >= maxBubbles) break;
        ctx.font = 'bold 10px "Plus Jakarta Sans", system-ui, sans-serif';
        const bw = Math.ceil(ctx.measureText(b.text).width + 14);
        const bh = 18;
        const bx = Math.round(b.cx - bw / 2);
        const by = Math.round(b.bottomY - bh - 5);
        const pad = 10;
        const rect: BubbleRect = { x0: bx - pad, y0: by - pad, x1: bx + bw + pad, y1: by + bh + pad };
        const collides = placedRects.some(
          (r) => !(rect.x1 < r.x0 || rect.x0 > r.x1 || rect.y1 < r.y0 || rect.y0 > r.y1)
        );
        if (collides) continue;

        placedRects.push(rect);
        drawnCount++;

        ctx.save();
        ctx.fillStyle = 'rgba(35, 27, 46, 0.24)';
        ctx.fillRect(bx + 1, by + 2, bw, bh);
        ctx.fillStyle = b.isSad ? '#eef2ff' : '#fffdf8';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = b.isSad ? '#4b456d' : '#231b2e';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

        ctx.beginPath();
        ctx.moveTo(b.cx - 3, by + bh);
        ctx.lineTo(b.cx, by + bh + 4);
        ctx.lineTo(b.cx + 3, by + bh);
        ctx.closePath();
        ctx.fillStyle = b.isSad ? '#eef2ff' : '#fffdf8';
        ctx.fill();
        ctx.strokeStyle = b.isSad ? '#4b456d' : '#231b2e';
        ctx.beginPath();
        ctx.moveTo(b.cx - 3, by + bh);
        ctx.lineTo(b.cx, by + bh + 4);
        ctx.lineTo(b.cx + 3, by + bh);
        ctx.stroke();

        ctx.fillStyle = b.isSad ? '#3730a3' : '#231b2e';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.text, b.cx, by + bh / 2 + 0.5);
        ctx.restore();
      }

      // Clean Hover / Selected Building Pill (NO permanent S1 boxes!)
      const activeTarget = hovBld ?? selBld;
      if (activeTarget && !inBuildMode) {
        const hb = nextHitBoxes.find(
          (h) => h.kind === activeTarget.kind && h.id === activeTarget.id
        );
        if (hb) {
          drawHoverLabelPill(ctx, hb.label, hb.anchorX, hb.topY);
        }
      }

      // Floating callout text
      const aliveCallouts: FloatingCallout[] = [];
      for (const fc of calloutsRef.current) {
        fc.life += dt;
        if (fc.life >= fc.maxLife) continue;
        const progress = fc.life / fc.maxLife;
        const fy = fc.y - progress * 28;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - Math.pow(progress, 2));
        ctx.font = 'bold 12px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#231b2e';
        ctx.strokeText(fc.text, fc.x, fy);
        ctx.fillStyle = fc.color;
        ctx.fillText(fc.text, fc.x, fy);
        ctx.restore();
        aliveCallouts.push(fc);
      }
      calloutsRef.current = aliveCallouts;

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [spritesLoaded]);

  const phaseButtons: { id: DayPhaseMode; label: string; icon: React.ReactNode }[] =
    useMemo(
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
      aria-label="Peta Isometrik Kerajaan Habit"
      className="wood-card overflow-hidden rounded-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5d5bc] bg-[#f7efe0] px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-[#cfa978] bg-[#fffaf0] px-2 py-0.5 text-[10px] font-extrabold text-[#332318]">
            <Sparkles className="h-3 w-3 text-amber-600" />
            Keraton Lv.{castleLevel}
          </span>
          <span className="text-[10px] font-bold text-[#6e523a]">
            {getPhaseLabel(currentPhase)} · 16×16 Isometrik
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
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative h-[300px] w-full select-none overflow-hidden sm:h-[360px] lg:h-[430px]"
      >
        <canvas
          ref={canvasRef}
          id="kingdom-iso-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            setHoveredTile(null);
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
            onClick={() => setZoom(cameraRef.current.zoom + 0.2)}
            aria-label="Perbesar peta"
            title="Perbesar (+)"
            className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#231b2e] bg-[#fffdf8]/95 text-[#231b2e] shadow hover:bg-[#fef3c7]"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            id="zoom-out-btn"
            onClick={() => setZoom(cameraRef.current.zoom - 0.2)}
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
          <span className="rounded bg-[#231b2e]/80 px-1 py-0.5 text-center text-[9px] font-bold text-[#fff1b8]">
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
                Ketuk petak{' '}
                <span className="font-bold text-emerald-700">hijau</span> untuk
                menempatkan. Auto-path otomatis terhubung ke jalan!
                {hoveredTile && inBounds(hoveredTile.gx, hoveredTile.gy)
                  ? ` · Petak (${hoveredTile.gx}, ${hoveredTile.gy})`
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
              Geser pan · Zoom/pinch · Ketuk bangunan untuk evolusi
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
