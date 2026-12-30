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
  FIXED_DECOR,
  GRID_SIZE as GS,
  getCampaignSpriteKey,
  getMonumentSpriteKey,
  getRoadNeighbors,
  getSpritePublicPath,
  getTileType,
  HALF_H,
  HALF_W,
  HAPPY_BUBBLES,
  inBounds,
  isoToScreen,
  isTileAvailable,
  ROAD_TILES,
  SAD_BUBBLES,
  screenToIso,
  TILE_H,
  TILE_W,
  VILLAGER_SPRITE_KEYS,
  type GridCoord,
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
  onCancelMapMode: () => void;
  onAutoPickTile: () => void;
  onPickGridTile: (gx: number, gy: number) => void;
  onSelectBuilding: (sel: InspectedSelection) => void;
}

interface VillagerState {
  id: number;
  spriteKey: string;
  gx: number;
  gy: number;
  fromGx: number;
  fromGy: number;
  toGx: number;
  toGy: number;
  t: number; // 0..1 interpolation
  speed: number; // tiles per second
  facing: 1 | -1;
  bubbleText: string | null;
  bubbleTimer: number;
  nextBubbleDelay: number;
  bobPhase: number;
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
  kind: 'dust' | 'sparkle';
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
}

const ZOOM_MIN = 0.75;
const ZOOM_MAX = 2.2;
const MAP_CENTER = isoToScreen(GS / 2 - 0.5, GS / 2 - 0.5); // ~ (0, 240)

function createInitialVillagers(): VillagerState[] {
  const count = 8;
  const startIndices = [0, 4, 9, 14, 19, 25, 30, 35];
  return Array.from({ length: count }, (_, i) => {
    const start =
      ROAD_TILES[startIndices[i] % ROAD_TILES.length] ?? { gx: 7, gy: 7 };
    const neighbors = getRoadNeighbors(start.gx, start.gy);
    const next = neighbors[i % Math.max(1, neighbors.length)] ?? start;
    return {
      id: i,
      spriteKey: VILLAGER_SPRITE_KEYS[i % VILLAGER_SPRITE_KEYS.length],
      gx: start.gx,
      gy: start.gy,
      fromGx: start.gx,
      fromGy: start.gy,
      toGx: next.gx,
      toGy: next.gy,
      t: Math.random() * 0.6,
      speed: 0.45 + (i % 3) * 0.12,
      facing: 1,
      bubbleText: i === 0 ? 'Alhamdulillah!' : i === 2 ? 'Makmur!' : i === 5 ? 'Semangat!' : null,
      bubbleTimer: i === 0 || i === 2 || i === 5 ? 4.5 + i * 0.4 : 0,
      nextBubbleDelay: 3 + i * 1.4,
      bobPhase: i * 1.1,
    };
  });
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
        tint: 'rgba(255, 226, 175, 0.08)',
        isDark: false,
      };
    case 'dusk':
      return {
        bgTop: '#7a6396',
        bgBottom: '#f2b184',
        tint: 'rgba(92, 48, 108, 0.20)',
        isDark: true,
      };
    case 'night':
      return {
        bgTop: '#1f1b38',
        bgBottom: '#392e5d',
        tint: 'rgba(22, 18, 52, 0.36)',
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

function drawPixelSpeechBubble(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  bottomY: number,
  isSad: boolean
) {
  ctx.save();
  ctx.font = 'bold 10px "Plus Jakarta Sans", system-ui, sans-serif';
  const metrics = ctx.measureText(text);
  const padX = 7;
  const bw = Math.ceil(metrics.width + padX * 2);
  const bh = 18;
  const bx = Math.round(cx - bw / 2);
  const by = Math.round(bottomY - bh - 5);

  // Subtle shadow
  ctx.fillStyle = 'rgba(35, 27, 46, 0.25)';
  ctx.fillRect(bx + 1, by + 2, bw, bh);

  // Crisp pixel white bubble box with deep plum border (#231b2e)
  ctx.fillStyle = isSad ? '#eef2ff' : '#fffdf8';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = isSad ? '#4b456d' : '#231b2e';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

  // Pointer triangle
  ctx.beginPath();
  ctx.moveTo(cx - 3, by + bh);
  ctx.lineTo(cx, by + bh + 4);
  ctx.lineTo(cx + 3, by + bh);
  ctx.closePath();
  ctx.fillStyle = isSad ? '#eef2ff' : '#fffdf8';
  ctx.fill();
  ctx.strokeStyle = isSad ? '#4b456d' : '#231b2e';
  ctx.beginPath();
  ctx.moveTo(cx - 3, by + bh);
  ctx.lineTo(cx, by + bh + 4);
  ctx.lineTo(cx + 3, by + bh);
  ctx.stroke();

  // Text
  ctx.fillStyle = isSad ? '#3730a3' : '#231b2e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, by + bh / 2 + 0.5);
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
  onCancelMapMode,
  onAutoPickTile,
  onPickGridTile,
  onSelectBuilding,
}: KingdomCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spritesRef = useRef<Record<string, HTMLImageElement>>({});
  const villagersRef = useRef<VillagerState[]>(createInitialVillagers());
  const particlesRef = useRef<Particle[]>([]);
  const calloutsRef = useRef<FloatingCallout[]>([]);
  const hitBoxesRef = useRef<HitBox[]>([]);
  const sadUntilRef = useRef<number>(0);
  const lastEventIdRef = useRef<string | null>(null);

  const cameraRef = useRef<{ panX: number; panY: number; zoom: number }>({
    panX: 0,
    panY: 0,
    zoom: 1.0,
  });
  const [zoomDisplay, setZoomDisplay] = useState(1.0);
  const [hoveredTile, setHoveredTile] = useState<GridCoord | null>(null);
  const [spritesLoaded, setSpritesLoaded] = useState(0);
  const [autoPhase, setAutoPhase] = useState<DayPhase>('day');

  // Keep latest props in refs for rAF render loop
  const propsRef = useRef({
    campaigns,
    todayLogs,
    monuments,
    castleLevel,
    isTruceActive,
    mapMode,
    hoveredTile,
    currentPhase: 'day' as DayPhase,
  });

  // Auto day-phase clock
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
      currentPhase,
    };
  }, [
    campaigns,
    todayLogs,
    monuments,
    castleLevel,
    isTruceActive,
    mapMode,
    hoveredTile,
    currentPhase,
  ]);

  // Set default zoom based on viewport (1.0x mobile, 1.15x desktop)
  useEffect(() => {
    const isDesktop = window.innerWidth >= 1024;
    const z = isDesktop ? 1.15 : 1.0;
    cameraRef.current.zoom = z;
    setZoomDisplay(z);
  }, []);

  // Preload all 31 transparent Kairosoft PNG sprites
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
    const maxPanX = Math.max(220, 440 * zoom);
    const maxPanY = Math.max(170, 320 * zoom);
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

  // Trigger particles, callouts, and sad villagers on events
  useEffect(() => {
    if (!activeEvent || activeEvent.id === lastEventIdRef.current) return;
    lastEventIdRef.current = activeEvent.id;

    const coords = activeEvent.gridCoords;
    const targetScreen = coords ? isoToScreen(coords.gx, coords.gy) : { x: 0, y: 200 };
    const cx = targetScreen.x;
    const cy = targetScreen.y + 8;

    if (activeEvent.kind === 'bulldoze') {
      // Trigger bulldoze dust rubble burst & sad villagers for 8 seconds!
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
      villagersRef.current.forEach((v, idx) => {
        if (idx % 2 === 0 || idx === 1) {
          v.bubbleText = SAD_BUBBLES[idx % SAD_BUBBLES.length];
          v.bubbleTimer = 5.5 + (idx % 3) * 0.8;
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
      villagersRef.current[0].bubbleText =
        activeEvent.kind === 'monument' ? 'Alhamdulillah!' : 'Makmur!';
      villagersRef.current[0].bubbleTimer = 4.5;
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

  // Convert client pointer event -> world coordinates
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

  // Pointer & pinch-zoom interaction handlers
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
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      dragStateRef.current.pinchDist = dist;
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

    // Inspect mode: check reverse painter's order sprite hitboxes FIRST (catches roofs of tall towers!)
    const hitBoxes = [...hitBoxesRef.current].sort((a, b) => b.depth - a.depth);
    for (const hb of hitBoxes) {
      if (wx >= hb.x && wx <= hb.x + hb.w && wy >= hb.y && wy <= hb.y + hb.h) {
        onSelectBuilding({ kind: hb.kind, id: hb.id });
        return;
      }
    }

    // Fallback to screenToIso tile lookup
    const iso = screenToIso(wx, wy);
    const camp = propsRef.current.campaigns.find(
      (c) => c.status === 'active' && c.grid_x === iso.gx && c.grid_y === iso.gy
    );
    if (camp) {
      onSelectBuilding({ kind: 'campaign', id: camp.id });
      return;
    }
    const mon = propsRef.current.monuments.find(
      (m) => m.is_visible_on_map && m.grid_x === iso.gx && m.grid_y === iso.gy
    );
    if (mon) {
      onSelectBuilding({ kind: 'monument', id: mon.id });
    }
  };

  // Non-passive wheel zoom listener so scrolling zooms map without scrolling page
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

  // Main requestAnimationFrame Kairosoft Isometric Render Loop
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
      const height = container.clientHeight || 390;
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
        currentPhase: phase,
      } = propsRef.current;
      const sprites = spritesRef.current;
      const isSad = now < sadUntilRef.current;
      const backdrop = getPhaseBackdrop(phase);

      // Layer 0: Cozy sky / horizon backdrop
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, backdrop.bgTop);
      skyGrad.addColorStop(1, backdrop.bgBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle twinkling stars at night
      if (phase === 'night') {
        ctx.fillStyle = '#fff1b8';
        for (let i = 0; i < 24; i++) {
          const sx = ((i * 73) % Math.max(1, width));
          const sy = ((i * 41) % Math.max(1, Math.floor(height * 0.45)));
          const alpha = 0.35 + 0.65 * Math.abs(Math.sin(now / 900 + i * 1.7));
          ctx.globalAlpha = alpha;
          ctx.fillRect(sx, sy, 2, 2);
        }
        ctx.globalAlpha = 1;
      }

      // Apply camera transform (Pan + Zoom centered on map center)
      const { panX, panY, zoom } = cameraRef.current;
      ctx.save();
      ctx.translate(width / 2 + panX, height / 2 + panY);
      ctx.scale(zoom, zoom);
      ctx.translate(-MAP_CENTER.x, -MAP_CENTER.y);
      ctx.imageSmoothingEnabled = false;

      // Subtle floating island earth cliff underside for cozy diorama feel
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

      // Layer 1: 16x16 Isometric Ground Tiles (Painter's Order)
      for (let sum = 0; sum <= (GS - 1) * 2; sum++) {
        for (let gx = 0; gx < GS; gx++) {
          const gy = sum - gx;
          if (gy < 0 || gy >= GS) continue;
          const pos = isoToScreen(gx, gy);
          const tileType = getTileType(gx, gy);
          const tileImg = sprites[`tiles/${tileType}`];

          if (tileImg) {
            ctx.drawImage(tileImg, pos.x - HALF_W, pos.y, TILE_W, TILE_H);
          } else {
            // Only while PNG image finishes decoding on very first millisecond
            drawDiamond(
              ctx,
              pos.x,
              pos.y,
              tileType === 'water'
                ? '#38a8c6'
                : tileType === 'cobble'
                  ? '#d6c9b7'
                  : tileType === 'bridge'
                    ? '#a46f44'
                    : '#78bd58'
            );
          }

          // Placement / Move / Rebuild highlight overlay
          if (inBuildMode) {
            const avail = isTileAvailable(gx, gy, camps, mons, excludeId);
            const isHovered = hover && hover.gx === gx && hover.gy === gy;
            if (avail) {
              drawDiamond(
                ctx,
                pos.x,
                pos.y,
                isHovered ? 'rgba(34, 197, 94, 0.56)' : 'rgba(34, 197, 94, 0.28)',
                isHovered ? '#ffffff' : 'rgba(21, 128, 61, 0.7)',
                isHovered ? 2.4 : 1.1
              );
            } else {
              drawDiamond(
                ctx,
                pos.x,
                pos.y,
                isHovered ? 'rgba(239, 68, 68, 0.52)' : 'rgba(239, 68, 68, 0.20)',
                isHovered ? '#fecaca' : 'rgba(185, 28, 28, 0.4)',
                isHovered ? 2 : 0.8
              );
            }
          } else if (hover && hover.gx === gx && hover.gy === gy) {
            drawDiamond(
              ctx,
              pos.x,
              pos.y,
              'rgba(255, 241, 184, 0.22)',
              'rgba(255, 241, 184, 0.8)',
              1.4
            );
          }
        }
      }

      // Update chibi villagers walking smoothly along cobble/bridge road graph
      const speedFactor = isSad ? 0.38 : 1.0;
      for (const v of villagersRef.current) {
        v.t += dt * v.speed * speedFactor;
        if (v.t >= 1) {
          v.t = 0;
          const prevGx = v.fromGx;
          const prevGy = v.fromGy;
          v.fromGx = v.toGx;
          v.fromGy = v.toGy;
          const neighbors = getRoadNeighbors(v.fromGx, v.fromGy);
          const forward = neighbors.filter(
            (n) => !(n.gx === prevGx && n.gy === prevGy)
          );
          const pool = forward.length > 0 ? forward : neighbors;
          const pick = pool[Math.floor(Math.random() * pool.length)] ?? {
            gx: v.fromGx,
            gy: v.fromGy,
          };
          v.toGx = pick.gx;
          v.toGy = pick.gy;
          const dx = isoToScreen(v.toGx, v.toGy).x - isoToScreen(v.fromGx, v.fromGy).x;
          if (Math.abs(dx) > 1) v.facing = dx >= 0 ? 1 : -1;
        }
        v.gx = v.fromGx + (v.toGx - v.fromGx) * v.t;
        v.gy = v.fromGy + (v.toGy - v.fromGy) * v.t;

        if (v.bubbleTimer > 0) {
          v.bubbleTimer -= dt;
          if (v.bubbleTimer <= 0) {
            v.bubbleText = null;
            v.nextBubbleDelay = 5 + Math.random() * 7;
          }
        } else {
          v.nextBubbleDelay -= dt;
          if (v.nextBubbleDelay <= 0) {
            const list = isSad ? SAD_BUBBLES : HAPPY_BUBBLES;
            v.bubbleText = list[Math.floor(Math.random() * list.length)];
            v.bubbleTimer = 3.8 + Math.random() * 1.4;
          }
        }
      }

      // Layer 2: Collect all depth-sorted drawable entities (Painter's Algorithm by gx + gy)
      interface RenderItem {
        depth: number;
        draw: () => void;
      }
      const items: RenderItem[] = [];
      const nextHitBoxes: HitBox[] = [];

      // Fixed landmarks & decor (Keraton, market stalls, Candi Bentar, waterwheels, palms, bushes)
      for (const dec of FIXED_DECOR) {
        const img = sprites[dec.spriteKey];
        if (!img) continue;
        const pos = isoToScreen(dec.gx, dec.gy);
        const depth = dec.gx + dec.gy + (dec.depthBias ?? 0.2);
        items.push({
          depth,
          draw: () => {
            const drawX = Math.round(pos.x - dec.drawW / 2);
            const drawY = Math.round(pos.y + (dec.anchorOffsetY ?? 18) - dec.drawH);
            ctx.drawImage(img, drawX, drawY, dec.drawW, dec.drawH);

            // Subtle amber lantern glow at dusk/night for Keraton & market stalls
            if (backdrop.isDark && (dec.id === 'keraton' || dec.id.startsWith('market'))) {
              const g = ctx.createRadialGradient(
                pos.x,
                pos.y - 26,
                2,
                pos.x,
                pos.y - 26,
                dec.id === 'keraton' ? 56 : 28
              );
              g.addColorStop(0, 'rgba(255, 210, 110, 0.36)');
              g.addColorStop(1, 'rgba(255, 190, 85, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(pos.x, pos.y - 26, dec.id === 'keraton' ? 56 : 28, 0, Math.PI * 2);
              ctx.fill();
            }
          },
        });
      }

      // Active threat / fog sprites near Candi Bentar gate
      const activeThreats = camps.filter((c) => c.status === 'active' && c.archetype === 'threat');
      const activeFogs = camps.filter((c) => c.status === 'active' && c.archetype === 'fog');
      if (activeThreats.length > 0 && sprites['threats/sleepwalker']) {
        const tPos = isoToScreen(13, 13);
        const floatY = Math.sin(now / 520) * 4;
        const dim = truce ? 0.35 : 0.95;
        items.push({
          depth: 26.5,
          draw: () => {
            ctx.save();
            ctx.globalAlpha = dim;
            ctx.drawImage(
              sprites['threats/sleepwalker'],
              Math.round(tPos.x - 22),
              Math.round(tPos.y - 42 + floatY),
              48,
              52
            );
            ctx.restore();
          },
        });
      }
      if (activeFogs.length > 0 && sprites['threats/fog_wisp']) {
        const fPos = isoToScreen(13, 12);
        const driftX = Math.sin(now / 700) * 5;
        const dim = truce ? 0.3 : 0.82;
        items.push({
          depth: 25.6,
          draw: () => {
            ctx.save();
            ctx.globalAlpha = dim;
            ctx.drawImage(
              sprites['threats/fog_wisp'],
              Math.round(fPos.x - 28 + driftX),
              Math.round(fPos.y - 34),
              60,
              52
            );
            ctx.restore();
          },
        });
      }

      // Active Habit Campaign Buildings
      for (const camp of camps) {
        if (camp.status !== 'active') continue;
        if (typeof camp.grid_x !== 'number' || typeof camp.grid_y !== 'number') continue;
        const spKey = getCampaignSpriteKey(camp);
        const img = sprites[spKey];
        const pos = isoToScreen(camp.grid_x, camp.grid_y);
        const stage =
          camp.visual_stage ?? computeVisualStage(camp.progress_days, camp.target_days);
        const isMovingThis =
          mode.kind === 'move-campaign' && mode.id === camp.id;
        const isTall = spKey.includes('tower_t3') || spKey.includes('tower_t2');
        const drawW = spKey.includes('_t3') ? 102 : 94;
        const drawH = isTall ? (spKey.includes('t3') ? 116 : 100) : 88;
        const drawX = Math.round(pos.x - drawW / 2);
        const drawY = Math.round(pos.y + 26 - drawH);
        const depth = camp.grid_x + camp.grid_y + 0.35;

        nextHitBoxes.push({
          kind: 'campaign',
          id: camp.id,
          x: drawX + 10,
          y: drawY + 8,
          w: drawW - 20,
          h: drawH - 12,
          depth,
        });

        items.push({
          depth,
          draw: () => {
            ctx.save();
            if (isMovingThis) ctx.globalAlpha = 0.48;
            // Subtle golden glow for Stage 7-9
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
            // Night/dusk amber window glow
            if (backdrop.isDark) {
              const g = ctx.createRadialGradient(pos.x, pos.y - 16, 2, pos.x, pos.y - 16, 30);
              g.addColorStop(0, 'rgba(255, 214, 112, 0.32)');
              g.addColorStop(1, 'rgba(255, 190, 85, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(pos.x, pos.y - 16, 30, 0, Math.PI * 2);
              ctx.fill();
            }
            // Compact stage pill directly beneath building base
            const label = `S${stage}`;
            ctx.font = 'bold 9px "Plus Jakarta Sans", system-ui, sans-serif';
            const pw = 22;
            const px = Math.round(pos.x - pw / 2);
            const py = Math.round(pos.y + 18);
            ctx.fillStyle = stage >= 7 ? '#fef3c7' : '#231b2e';
            ctx.fillRect(px, py, pw, 12);
            ctx.strokeStyle = stage >= 7 ? '#b45309' : '#fff1b8';
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, 11);
            ctx.fillStyle = stage >= 7 ? '#78350f' : '#fff1b8';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, pos.x, py + 6.5);
            ctx.restore();
          },
        });
      }

      // Visible Completed Monuments (Stage 10 — Always gleaming gold!)
      for (const mon of mons) {
        if (!mon.is_visible_on_map) continue;
        if (typeof mon.grid_x !== 'number' || typeof mon.grid_y !== 'number') continue;
        const spKey = getMonumentSpriteKey(mon);
        const img = sprites[spKey];
        const pos = isoToScreen(mon.grid_x, mon.grid_y);
        const isMovingThis =
          mode.kind === 'move-monument' && mode.id === mon.id;
        const drawW = 104;
        const drawH = spKey.includes('tower_t3') ? 116 : 98;
        const drawX = Math.round(pos.x - drawW / 2);
        const drawY = Math.round(pos.y + 26 - drawH);
        const depth = mon.grid_x + mon.grid_y + 0.4;

        nextHitBoxes.push({
          kind: 'monument',
          id: mon.id,
          x: drawX + 10,
          y: drawY + 8,
          w: drawW - 20,
          h: drawH - 12,
          depth,
        });

        items.push({
          depth,
          draw: () => {
            ctx.save();
            if (isMovingThis) ctx.globalAlpha = 0.48;
            // Radiant golden monument aura
            const pulse = 0.36 + 0.14 * Math.sin(now / 420 + mon.grid_x!);
            const g = ctx.createRadialGradient(pos.x, pos.y - 16, 6, pos.x, pos.y - 16, 56);
            g.addColorStop(0, `rgba(255, 241, 184, ${pulse + 0.12})`);
            g.addColorStop(0.5, `rgba(255, 190, 85, ${pulse * 0.6})`);
            g.addColorStop(1, 'rgba(255, 190, 85, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y - 16, 56, 0, Math.PI * 2);
            ctx.fill();

            if (img) {
              ctx.drawImage(img, drawX, drawY, drawW, drawH);
            }

            // Twinkling golden star pixels
            ctx.fillStyle = '#fff9db';
            for (let s = 0; s < 3; s++) {
              const ang = now / 900 + s * 2.1 + mon.grid_x!;
              const sx = Math.round(pos.x + Math.cos(ang) * 32);
              const sy = Math.round(pos.y - 26 + Math.sin(ang * 1.4) * 18);
              ctx.fillRect(sx, sy, 3, 3);
            }

            // Tiny gold crown badge
            const badgeW = 46;
            const bx = Math.round(pos.x - badgeW / 2);
            const by = Math.round(pos.y + 18);
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(bx, by, badgeW, 13);
            ctx.strokeStyle = '#b45309';
            ctx.lineWidth = 1;
            ctx.strokeRect(bx + 0.5, by + 0.5, badgeW - 1, 12);
            ctx.fillStyle = '#78350f';
            ctx.font = 'bold 8px "Plus Jakarta Sans", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('MONUMEN', pos.x, by + 7);
            ctx.restore();
          },
        });
      }

      // Chibi Nusantara Villagers walking along roads
      const bubbleDraws: Array<() => void> = [];
      for (const v of villagersRef.current) {
        const img = sprites[v.spriteKey];
        if (!img) continue;
        const pos = isoToScreen(v.gx, v.gy);
        const bob = Math.abs(Math.sin(now / 190 + v.bobPhase)) * (isSad ? 1 : 3);
        const depth = v.gx + v.gy + 0.45;
        items.push({
          depth,
          draw: () => {
            const vw = 26;
            const vh = 34;
            // Subtle elliptical foot shadow
            ctx.fillStyle = 'rgba(35, 27, 46, 0.24)';
            ctx.beginPath();
            ctx.ellipse(pos.x, pos.y + 16, 8, 4, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.translate(pos.x, pos.y + 16 - bob);
            ctx.scale(v.facing, 1);
            ctx.drawImage(img, -vw / 2, -vh, vw, vh);
            ctx.restore();

            // Cute pixel tear drop when villagers are sad after a habit bulldoze
            if (isSad) {
              const ty = (now / 120 + v.id * 4) % 8;
              ctx.fillStyle = '#60a5fa';
              ctx.fillRect(Math.round(pos.x + 5), Math.round(pos.y - 6 + ty), 2.5, 3.5);
            }
          },
        });
        if (v.bubbleText) {
          const text = v.bubbleText;
          const bx = pos.x;
          const by = pos.y - 20 - bob;
          bubbleDraws.push(() => drawPixelSpeechBubble(ctx, text, bx, by, isSad));
        }
      }

      // Execute Painter's Algorithm sort & draw
      items.sort((a, b) => a.depth - b.depth);
      for (const it of items) {
        it.draw();
      }
      hitBoxesRef.current = nextHitBoxes;

      // Ambient day-phase atmospheric tint (softly blends sprites to time of day)
      if (backdrop.tint) {
        ctx.fillStyle = backdrop.tint;
        ctx.fillRect(-600, -100, 1200, 800);
      }

      // Truce Shield protective blue shimmer across the map edge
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

      // Update & draw particles (dust / sparkles)
      const aliveParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'dust') p.vy += 45 * dt;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        if (p.kind === 'dust') {
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
        }
        ctx.restore();
        aliveParticles.push(p);
      }
      particlesRef.current = aliveParticles;

      // Draw crisp white pixel speech bubbles ON TOP of everything
      for (const drawBubble of bubbleDraws) {
        drawBubble();
      }

      // Floating callout text (+1 POIN!, DIRUNTUHKAN..., etc.)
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
      {/* Top status bar inside map frame */}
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

      {/* Interactive Kairosoft Isometric Viewport */}
      <div
        ref={containerRef}
        className="relative h-[300px] w-full select-none overflow-hidden sm:h-[360px] lg:h-[420px]"
      >
        <canvas
          ref={canvasRef}
          id="kingdom-iso-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => setHoveredTile(null)}
          className={`block h-full w-full pixelated ${
            inPlacementMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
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
                menempatkan (merah = terisi/jalan/air).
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

        {/* Bottom hint chip */}
        {!inPlacementMode && (
          <div className="pointer-events-none absolute bottom-2 left-2.5 z-10 rounded-full border border-[#231b2e]/30 bg-[#fffdf8]/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#332318]">
            Geser untuk pan · Zoom/pinch · Ketuk bangunan untuk inspeksi
          </div>
        )}
      </div>
    </section>
  );
}
