import type { DayPhase } from './types';

export const VIRTUAL_W = 480;
export const VIRTUAL_H = 270;

// Official Color Tokens (Style Guide v1.1 - zero pure #000000 outlines)
export const PALETTE = {
  ink: '#231b2e', // Deep Plum Ink (1px outlines)
  shadow: '#4b456d', // Warm Stone Shadow (cast shadows, cool plum shading)
  lanternCore: '#fff1b8',
  amberGlow: '#ffbe55',
  terracotta: '#c96a4b',
  terracottaDark: '#9e4c36',
  terracottaHi: '#e08965',
  timber: '#6e473b',
  timberDark: '#4f312b',
  timberHi: '#93624d',
  plaster: '#ebd8be',
  plasterShade: '#ccb59a',
  plasterHi: '#f7ecdc',
  emerald: '#2f6f5e',
  emeraldDark: '#214f44',
  emeraldHi: '#4a967e',
  emeraldLeaf: '#5cb085',
  violet: '#9d6bff',
  violetDark: '#6b42c4',
  violetCore: '#e9d5ff',
  eyeYellow: '#fef08a',
  gold: '#e8b948',
  goldHi: '#fff0a6',
  goldDark: '#b37f24',
  crimson: '#c9403b',
  crimsonDark: '#8e2829',
  tealRoof: '#2d7a8a',
  tealDark: '#1f5463',
  tealHi: '#4fa3b0',
  stoneLight: '#c7b8a8',
  stoneMid: '#a19184',
  stoneDark: '#7a6c68',
  cobbleA: '#d4c3aa',
  cobbleB: '#bfa991',
  cobbleC: '#ccb79d',
} as const;

export interface PhaseSkyConfig {
  stops: string[];
  mtFar: string;
  mtMid: string;
  mtNear: string;
  grassTop: string;
  grassBase: string;
  grassShade: string;
  riverDeep: string;
  riverMid: string;
  riverLight: string;
  cloudHi: string;
  cloudMid: string;
  cloudShade: string;
  ambientOverlay: string;
  windowLit: boolean;
  lanternStrength: number;
  showStars: boolean;
  showBirds: boolean;
  showFireflies: boolean;
  shadowShiftX: number;
  shadowAlpha: number;
}

export const PHASE_CONFIGS: Record<DayPhase, PhaseSkyConfig> = {
  morning: {
    stops: ['#38a3c7', '#8bd3dd', '#fce7b2'],
    mtFar: '#709eb3',
    mtMid: '#588a8f',
    mtNear: '#477c64',
    grassTop: '#6ab068',
    grassBase: '#519457',
    grassShade: '#3d7448',
    riverDeep: '#2e7ba3',
    riverMid: '#489ec4',
    riverLight: '#b3eaf0',
    cloudHi: '#fff4dc',
    cloudMid: '#ebd8be',
    cloudShade: '#9ed2dc',
    ambientOverlay: 'rgba(255, 226, 178, 0.05)',
    windowLit: false,
    lanternStrength: 0.25,
    showStars: false,
    showBirds: true,
    showFireflies: false,
    shadowShiftX: 4,
    shadowAlpha: 0.28,
  },
  day: {
    stops: ['#2196ba', '#63c5da', '#e8f6ef'],
    mtFar: '#629ab8',
    mtMid: '#4c8899',
    mtNear: '#3b7b5f',
    grassTop: '#66ad5e',
    grassBase: '#4c914d',
    grassShade: '#366e40',
    riverDeep: '#236e9e',
    riverMid: '#3a95c4',
    riverLight: '#a6e8f2',
    cloudHi: '#f8f5ec',
    cloudMid: '#e6ece8',
    cloudShade: '#9accd8',
    ambientOverlay: 'rgba(0, 0, 0, 0)',
    windowLit: false,
    lanternStrength: 0.12,
    showStars: false,
    showBirds: true,
    showFireflies: false,
    shadowShiftX: 5,
    shadowAlpha: 0.34,
  },
  dusk: {
    stops: ['#6f5f90', '#c47c8e', '#f4a97c', '#fde1a9'],
    mtFar: '#685482',
    mtMid: '#59486b',
    mtNear: '#444658',
    grassTop: '#5b8252',
    grassBase: '#456647',
    grassShade: '#32483c',
    riverDeep: '#3d4d75',
    riverMid: '#6a6d94',
    riverLight: '#f4b589',
    cloudHi: '#fde6bd',
    cloudMid: '#f0b695',
    cloudShade: '#8c6991',
    ambientOverlay: 'rgba(75, 45, 110, 0.22)',
    windowLit: true,
    lanternStrength: 0.85,
    showStars: true,
    showBirds: true,
    showFireflies: true,
    shadowShiftX: 7,
    shadowAlpha: 0.38,
  },
  night: {
    stops: ['#1c1a33', '#2d2852', '#4a3a6b'],
    mtFar: '#262447',
    mtMid: '#21203d',
    mtNear: '#1d2b36',
    grassTop: '#2d5247',
    grassBase: '#223e3a',
    grassShade: '#1b2e2f',
    riverDeep: '#182442',
    riverMid: '#273a61',
    riverLight: '#6883b8',
    cloudHi: '#5a5080',
    cloudMid: '#3d3661',
    cloudShade: '#282342',
    ambientOverlay: 'rgba(22, 20, 52, 0.38)',
    windowLit: true,
    lanternStrength: 1.0,
    showStars: true,
    showBirds: false,
    showFireflies: true,
    shadowShiftX: 4,
    shadowAlpha: 0.42,
  },
};

export function px(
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

export function outlinedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline: string = PALETTE.ink
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  ctx.fillStyle = outline;
  ctx.fillRect(rx, ry, rw, rh);
  if (rw > 2 && rh > 2) {
    ctx.fillStyle = fill;
    ctx.fillRect(rx + 1, ry + 1, rw - 2, rh - 2);
  }
}

export function castShadow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  rx: number,
  ry: number,
  shiftX = 4,
  alpha = 0.32
) {
  ctx.save();
  ctx.fillStyle = `rgba(75, 69, 109, ${alpha})`;
  // Crisp stepped pixel ellipse (no soft blur)
  const r = Math.round(rx);
  const h = Math.round(ry);
  const sx = Math.round(cx + shiftX);
  const sy = Math.round(baseY);
  ctx.fillRect(sx - r + 2, sy - Math.floor(h / 2), (r - 2) * 2, h);
  if (h >= 3) {
    ctx.fillRect(sx - r, sy - Math.floor(h / 2) + 1, r * 2, h - 2);
  }
  ctx.restore();
}

function drawGlowDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  strength: number,
  coreColor: string = PALETTE.lanternCore,
  glowColor: string = PALETTE.amberGlow
) {
  if (strength <= 0) return;
  const cx = Math.round(x);
  const cy = Math.round(y);
  ctx.save();
  ctx.globalAlpha = 0.16 * strength;
  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.28 * strength;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = Math.min(1, 0.9 * strength);
  px(ctx, cx - 1, cy - 1, 2, 2, coreColor);
  ctx.restore();
}

// 2x2 Ordered Bayer dithering band sky (crisp 16-bit style)
const BAYER_2X2 = [
  [0, 2],
  [3, 1],
];

export function drawDitheredSky(
  ctx: CanvasRenderingContext2D,
  stops: string[],
  height = 132
) {
  const segCount = Math.max(1, stops.length - 1);
  const segH = height / segCount;

  for (let y = 0; y < height; y++) {
    const segIdx = Math.min(segCount - 1, Math.floor(y / segH));
    const localT = (y - segIdx * segH) / segH;
    const colA = stops[segIdx];
    const colB = stops[segIdx + 1];

    // Solid middle, dithered 2x2 transition zone around boundary
    if (localT < 0.62) {
      ctx.fillStyle = colA;
      ctx.fillRect(0, y, VIRTUAL_W, 1);
    } else if (localT > 0.96) {
      ctx.fillStyle = colB;
      ctx.fillRect(0, y, VIRTUAL_W, 1);
    } else {
      const ratio = (localT - 0.62) / 0.34;
      const threshold = Math.floor(ratio * 4);
      ctx.fillStyle = colA;
      ctx.fillRect(0, y, VIRTUAL_W, 1);
      ctx.fillStyle = colB;
      const by = y & 1;
      for (let x = 0; x < VIRTUAL_W; x++) {
        if (BAYER_2X2[by][x & 1] < threshold) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
}

export function drawVolumetricCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: 1 | 2,
  cfg: PhaseSkyConfig
) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  const s = scale;
  // Underside cool shadow
  px(ctx, cx + 2 * s, cy + 5 * s, 28 * s, 3 * s, cfg.cloudShade);
  // Main mid volume
  px(ctx, cx, cy + 2 * s, 32 * s, 4 * s, cfg.cloudMid);
  px(ctx, cx + 5 * s, cy - 2 * s, 20 * s, 5 * s, cfg.cloudMid);
  px(ctx, cx + 10 * s, cy - 5 * s, 11 * s, 4 * s, cfg.cloudMid);
  // Upper-left cream-peach highlight
  px(ctx, cx + 2 * s, cy + 1 * s, 18 * s, 2 * s, cfg.cloudHi);
  px(ctx, cx + 6 * s, cy - 2 * s, 14 * s, 2 * s, cfg.cloudHi);
  px(ctx, cx + 11 * s, cy - 5 * s, 7 * s, 2 * s, cfg.cloudHi);
}

function drawTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  variant: 'round' | 'palm' | 'bush',
  isNight: boolean
) {
  if (variant === 'bush') {
    castShadow(ctx, x, y + 1, 7, 2, 2, 0.25);
    outlinedRect(ctx, x - 6, y - 5, 12, 6, isNight ? PALETTE.emeraldDark : PALETTE.emerald);
    px(ctx, x - 4, y - 6, 8, 2, isNight ? '#2c6655' : PALETTE.emeraldHi);
    px(ctx, x - 3, y - 5, 3, 2, isNight ? '#3a7a64' : PALETTE.emeraldLeaf);
    return;
  }
  if (variant === 'palm') {
    castShadow(ctx, x, y + 1, 7, 2, 4, 0.24);
    outlinedRect(ctx, x - 2, y - 20, 4, 21, PALETTE.timber);
    px(ctx, x, y - 16, 1, 2, PALETTE.timberDark);
    px(ctx, x, y - 11, 1, 2, PALETTE.timberDark);
    px(ctx, x, y - 6, 1, 2, PALETTE.timberDark);
    const leafDark = isNight ? '#1c4038' : PALETTE.emeraldDark;
    const leafMain = isNight ? '#27594b' : PALETTE.emerald;
    const leafHi = isNight ? '#387562' : PALETTE.emeraldLeaf;
    outlinedRect(ctx, x - 12, y - 23, 12, 4, leafMain);
    outlinedRect(ctx, x, y - 23, 12, 4, leafMain);
    outlinedRect(ctx, x - 8, y - 27, 16, 5, leafHi);
    px(ctx, x - 13, y - 20, 4, 3, leafDark);
    px(ctx, x + 9, y - 20, 4, 3, leafDark);
    px(ctx, x - 1, y - 21, 3, 2, PALETTE.timberDark);
    return;
  }
  // Cozy round Nusantara tree with Deep Plum Ink outline
  castShadow(ctx, x, y + 1, 10, 3, 5, 0.28);
  outlinedRect(ctx, x - 3, y - 12, 6, 13, PALETTE.timber);
  px(ctx, x + 1, y - 11, 1, 11, PALETTE.timberDark);
  const cDark = isNight ? '#1c4038' : PALETTE.emeraldDark;
  const cMain = isNight ? '#26584b' : PALETTE.emerald;
  const cHi = isNight ? '#35705f' : PALETTE.emeraldHi;
  const cTop = isNight ? '#44826e' : PALETTE.emeraldLeaf;
  outlinedRect(ctx, x - 11, y - 23, 22, 12, cMain);
  outlinedRect(ctx, x - 9, y - 29, 18, 9, cHi);
  px(ctx, x - 10, y - 16, 20, 4, cDark);
  px(ctx, x - 7, y - 28, 10, 3, cTop);
  px(ctx, x - 5, y - 21, 4, 2, cTop);
}

function drawCottageEdge(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  w: number,
  h: number,
  roofColor: string,
  roofDark: string,
  windowLit: boolean,
  hasAwning?: boolean
) {
  // Cast shadow to lower-right
  castShadow(ctx, x + w / 2, baseY + 1, w / 2 + 2, 4, 6, 0.34);

  // Cream plaster walls with Deep Plum Ink outline
  outlinedRect(ctx, x, baseY - h, w, h, PALETTE.plaster);
  // Shaded right wall strip
  px(ctx, x + w - 6, baseY - h + 1, 5, h - 2, PALETTE.plasterShade);
  // Timber beams (half-timbered Nusantara-Medieval framing)
  px(ctx, x + 1, baseY - h + 1, 2, h - 2, PALETTE.timber);
  px(ctx, x + w - 3, baseY - h + 1, 2, h - 2, PALETTE.timber);
  px(ctx, x + 1, baseY - Math.floor(h / 2), w - 2, 2, PALETTE.timber);
  // Stone foundation
  outlinedRect(ctx, x - 1, baseY - 5, w + 2, 6, PALETTE.stoneMid);
  px(ctx, x + 1, baseY - 4, w - 2, 1, PALETTE.stoneLight);

  // Door
  outlinedRect(ctx, x + Math.floor(w / 2) - 4, baseY - 12, 8, 12, PALETTE.timberDark);
  px(ctx, x + Math.floor(w / 2) + 1, baseY - 6, 1, 1, PALETTE.gold);

  // Warm windows
  const winFill = windowLit ? PALETTE.lanternCore : '#3e3d57';
  outlinedRect(ctx, x + 5, baseY - h + 6, 7, 7, winFill);
  outlinedRect(ctx, x + w - 12, baseY - h + 6, 7, 7, winFill);
  if (windowLit) {
    px(ctx, x + 6, baseY - h + 7, 5, 5, PALETTE.amberGlow);
    px(ctx, x + 7, baseY - h + 8, 3, 3, PALETTE.lanternCore);
    px(ctx, x + w - 11, baseY - h + 7, 5, 5, PALETTE.amberGlow);
    px(ctx, x + w - 10, baseY - h + 8, 3, 3, PALETTE.lanternCore);
  }

  // Terracotta / Emerald pitched roof with shingles
  const rx = x - 4;
  const rw = w + 8;
  outlinedRect(ctx, rx, baseY - h - 5, rw, 7, roofDark);
  outlinedRect(ctx, rx + 3, baseY - h - 10, rw - 6, 6, roofColor);
  outlinedRect(ctx, rx + 6, baseY - h - 14, rw - 12, 5, PALETTE.terracottaHi === roofColor ? roofColor : roofColor);
  px(ctx, rx + 8, baseY - h - 13, rw - 16, 1, PALETTE.plasterHi);

  // Chimney
  outlinedRect(ctx, x + w - 11, baseY - h - 19, 6, 9, PALETTE.stoneMid);
  px(ctx, x + w - 12, baseY - h - 20, 8, 2, PALETTE.ink);

  // Emerald ivy vines clinging to wall
  px(ctx, x + 3, baseY - h + 2, 2, 9, PALETTE.emerald);
  px(ctx, x + 2, baseY - h + 5, 2, 4, PALETTE.emeraldHi);
  px(ctx, x + 4, baseY - h + 8, 2, 3, PALETTE.emeraldLeaf);

  // Optional striped market awning
  if (hasAwning) {
    for (let ax = x - 2; ax < x + w + 2; ax += 4) {
      const stripe = Math.floor((ax - x) / 4) % 2 === 0 ? PALETTE.terracotta : PALETTE.plaster;
      px(ctx, ax, baseY - 14, 4, 4, stripe);
    }
    px(ctx, x - 2, baseY - 15, w + 4, 1, PALETTE.ink);
    px(ctx, x - 2, baseY - 10, w + 4, 1, PALETTE.ink);
  }
}

export function buildStaticBaseMap(phase: DayPhase): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = VIRTUAL_W;
  canvas.height = VIRTUAL_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = false;

  const cfg = PHASE_CONFIGS[phase];
  const isNight = phase === 'night';

  // 1. Dithered sky
  drawDitheredSky(ctx, cfg.stops, 128);

  // 2. Layered distant Nusantara hills
  for (let x = 0; x < VIRTUAL_W; x += 2) {
    const hFar = Math.round(24 + Math.sin(x * 0.017) * 14 + Math.cos(x * 0.043) * 6);
    px(ctx, x, 118 - hFar, 2, hFar + 24, cfg.mtFar);

    const hMid = Math.round(16 + Math.sin(x * 0.025 + 1.2) * 10 + Math.cos(x * 0.06) * 4);
    px(ctx, x, 124 - hMid, 2, hMid + 22, cfg.mtMid);

    const hNear = Math.round(10 + Math.sin(x * 0.032 + 2.4) * 6 + Math.cos(x * 0.075) * 3);
    px(ctx, x, 132 - hNear, 2, hNear + 24, cfg.mtNear);
  }

  // 3. Distant cozy village skyline silhouette behind plaza
  px(ctx, 206, 108, 12, 18, cfg.mtMid);
  px(ctx, 204, 105, 16, 4, cfg.mtNear);
  px(ctx, 224, 102, 10, 24, cfg.mtMid);
  px(ctx, 290, 106, 14, 20, cfg.mtMid);
  px(ctx, 288, 102, 18, 4, cfg.mtNear);

  // 4. Rolling emerald meadow ground
  px(ctx, 0, 124, VIRTUAL_W, 14, cfg.grassTop);
  px(ctx, 0, 136, VIRTUAL_W, 92, cfg.grassBase);
  // Plot hill plateaus (upper-left castle hill, upper-right tower hill)
  outlinedRect(ctx, 74, 114, 148, 22, cfg.grassTop, cfg.grassShade);
  outlinedRect(ctx, 324, 116, 108, 22, cfg.grassTop, cfg.grassShade);

  // Grass tufts
  for (let i = 0; i < 64; i++) {
    const gx = (i * 41 + 13) % VIRTUAL_W;
    const gy = 138 + ((i * 23) % 78);
    if (gx > 110 && gx < 370 && gy > 140 && gy < 214) continue;
    px(ctx, gx, gy, 3, 1, cfg.grassShade);
    px(ctx, gx + 1, gy - 1, 1, 1, cfg.grassTop);
  }

  // 5. Cobblestone Market Plaza (central hub)
  outlinedRect(ctx, 110, 142, 260, 76, PALETTE.stoneDark, PALETTE.ink);
  px(ctx, 112, 144, 256, 72, PALETTE.cobbleB);

  // Individual cobblestone brick grid
  for (let row = 0; row < 12; row++) {
    const py = 145 + row * 6;
    const offset = row % 2 === 0 ? 0 : 6;
    for (let col = -1; col < 22; col++) {
      const bx = 113 + col * 12 + offset;
      if (bx < 112 || bx > 356) continue;
      const tone =
        (row * 7 + col * 3) % 3 === 0
          ? PALETTE.cobbleA
          : (row + col) % 2 === 0
            ? PALETTE.cobbleC
            : PALETTE.cobbleB;
      px(ctx, bx, py, 10, 4, tone);
      px(ctx, bx, py + 4, 10, 1, 'rgba(75, 69, 109, 0.25)');
    }
  }

  // Plaza diagonal cobblestone approach roads to plot anchors
  px(ctx, 88, 174, 28, 14, PALETTE.cobbleC);
  px(ctx, 88, 173, 28, 1, PALETTE.ink);
  px(ctx, 88, 188, 28, 1, PALETTE.ink);

  px(ctx, 366, 198, 42, 18, PALETTE.cobbleC);
  px(ctx, 366, 197, 42, 1, PALETTE.ink);
  px(ctx, 366, 216, 42, 1, PALETTE.ink);

  // Stone path going up to castle hill
  outlinedRect(ctx, 134, 122, 28, 24, PALETTE.cobbleA);
  for (let sy = 126; sy < 144; sy += 5) {
    px(ctx, 136, sy, 24, 1, PALETTE.shadow);
  }

  // Stone path going up to scholar tower hill
  outlinedRect(ctx, 356, 124, 20, 22, PALETTE.cobbleA);
  for (let sy = 128; sy < 144; sy += 5) {
    px(ctx, 358, sy, 16, 1, PALETTE.shadow);
  }

  // Subtle decorative empty plot rings for fixed d1_* monument slots
  for (const slot of [
    { x: 188, y: 178 },
    { x: 292, y: 178 },
    { x: 240, y: 154 },
  ]) {
    outlinedRect(ctx, slot.x - 14, slot.y - 5, 28, 9, PALETTE.stoneLight, PALETTE.shadow);
    px(ctx, slot.x - 11, slot.y - 3, 22, 5, PALETTE.cobbleA);
  }

  // 6. West cozy pond beside garden_west
  outlinedRect(ctx, 12, 186, 48, 22, cfg.riverMid, PALETTE.ink);
  px(ctx, 15, 189, 42, 16, cfg.riverDeep);
  px(ctx, 18, 191, 14, 2, cfg.riverLight);
  px(ctx, 34, 199, 12, 2, cfg.riverLight);

  // 7. Framing Cozy Timber-Framed Cottages (Left & Right plaza edges)
  drawCottageEdge(
    ctx,
    12,
    170,
    38,
    28,
    PALETTE.terracotta,
    PALETTE.terracottaDark,
    cfg.windowLit,
    true
  );
  drawCottageEdge(
    ctx,
    430,
    172,
    38,
    28,
    PALETTE.terracotta,
    PALETTE.terracottaDark,
    cfg.windowLit,
    true
  );

  // 8. Framing trees (background & edges)
  drawTree(ctx, 56, 134, 'palm', isNight);
  drawTree(ctx, 214, 136, 'round', isNight);
  drawTree(ctx, 314, 134, 'round', isNight);
  drawTree(ctx, 434, 138, 'palm', isNight);
  drawTree(ctx, 34, 214, 'bush', isNight);
  drawTree(ctx, 102, 212, 'bush', isNight);
  drawTree(ctx, 326, 214, 'bush', isNight);
  drawTree(ctx, 456, 212, 'round', isNight);

  // 9. Foreground River & Stone Embankment Walls
  outlinedRect(ctx, 0, 216, VIRTUAL_W, 8, PALETTE.stoneMid, PALETTE.ink);
  px(ctx, 0, 218, VIRTUAL_W, 2, PALETTE.stoneLight);
  px(ctx, 0, 224, VIRTUAL_W, 46, cfg.riverMid);
  px(ctx, 0, 232, VIRTUAL_W, 38, cfg.riverDeep);
  // Subtle shoreline foam
  px(ctx, 0, 225, VIRTUAL_W, 2, cfg.riverLight);

  // 10. Foreground Arched Stone Bridge (center-south across river)
  const bx = 204;
  const bw = 72;
  // Bridge stone shadow on river
  px(ctx, bx + 4, 246, bw + 2, 10, 'rgba(35, 27, 46, 0.36)');
  // Bridge deck & timber/stone railings
  outlinedRect(ctx, bx - 4, 214, bw + 8, 22, PALETTE.stoneMid, PALETTE.ink);
  // Bridge road cobblestones
  px(ctx, bx - 2, 216, bw + 4, 14, PALETTE.cobbleA);
  for (let pxX = bx; pxX < bx + bw; pxX += 10) {
    px(ctx, pxX, 218, 8, 4, PALETTE.cobbleC);
    px(ctx, pxX + 3, 224, 8, 4, PALETTE.cobbleB);
  }
  // Arched underside stone vault opening
  px(ctx, bx + 12, 236, bw - 24, 18, PALETTE.ink);
  px(ctx, bx + 14, 238, bw - 28, 16, cfg.riverDeep);
  px(ctx, bx + 20, 234, bw - 40, 4, PALETTE.ink);
  px(ctx, bx + 22, 236, bw - 44, 4, cfg.riverDeep);
  // Stone arch voussoirs
  for (let vx = bx + 10; vx <= bx + bw - 14; vx += 8) {
    px(ctx, vx, 231, 6, 4, PALETTE.stoneLight);
    px(ctx, vx, 235, 6, 1, PALETTE.ink);
  }
  // Bridge side pillars + lanterns posts
  outlinedRect(ctx, bx - 6, 206, 10, 22, PALETTE.stoneMid);
  outlinedRect(ctx, bx + bw - 4, 206, 10, 22, PALETTE.stoneMid);
  px(ctx, bx - 4, 208, 6, 3, PALETTE.stoneLight);
  px(ctx, bx + bw - 2, 208, 6, 3, PALETTE.stoneLight);
  // Timber railings
  outlinedRect(ctx, bx + 4, 210, bw - 8, 3, PALETTE.timber);
  for (let rx = bx + 12; rx < bx + bw - 8; rx += 12) {
    px(ctx, rx, 212, 2, 5, PALETTE.timberDark);
  }

  // 11. Southern Gate Pillars at d1_threat_gate (x: 382, y: 224)
  outlinedRect(ctx, 356, 198, 12, 24, PALETTE.stoneMid);
  outlinedRect(ctx, 396, 198, 12, 24, PALETTE.stoneMid);
  px(ctx, 354, 195, 16, 4, PALETTE.ink);
  px(ctx, 355, 196, 14, 2, PALETTE.stoneLight);
  px(ctx, 394, 195, 16, 4, PALETTE.ink);
  px(ctx, 395, 196, 14, 2, PALETTE.stoneLight);

  // Wooden string-lantern poles framing the plaza
  for (const poleX of [118, 240, 362]) {
    outlinedRect(ctx, poleX - 1, 134, 3, 24, PALETTE.timber);
    px(ctx, poleX - 3, 132, 7, 3, PALETTE.timberDark);
  }

  return canvas;
}

export function drawCastleSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  level: number,
  windowLit: boolean,
  t: number
) {
  castShadow(ctx, cx, baseY + 1, 44, 6, 6, 0.34);

  const wallFill = level >= 4 ? PALETTE.plasterHi : PALETTE.plaster;
  const winFill = windowLit ? PALETTE.lanternCore : '#3c344f';

  // Stone foundation terrace
  outlinedRect(ctx, cx - 44, baseY - 6, 88, 8, PALETTE.stoneMid);
  px(ctx, cx - 42, baseY - 5, 84, 2, PALETTE.stoneLight);

  // Main courtyard keep walls (wider at Lv 3+)
  const w = level >= 3 ? 76 : 64;
  outlinedRect(ctx, cx - w / 2, baseY - 30, w, 25, wallFill);
  px(ctx, cx + w / 2 - 8, baseY - 29, 7, 23, PALETTE.plasterShade);
  // Battlements
  for (let bx = cx - w / 2; bx < cx + w / 2; bx += 8) {
    outlinedRect(ctx, bx, baseY - 35, 6, 6, wallFill);
  }

  // Timber columns & emerald ivy
  px(ctx, cx - 18, baseY - 29, 2, 23, PALETTE.timber);
  px(ctx, cx + 16, baseY - 29, 2, 23, PALETTE.timber);
  px(ctx, cx - w / 2 + 4, baseY - 24, 3, 14, PALETTE.emerald);
  px(ctx, cx - w / 2 + 6, baseY - 18, 2, 8, PALETTE.emeraldLeaf);

  // Royal arched gate
  outlinedRect(ctx, cx - 10, baseY - 21, 20, 16, PALETTE.timberDark);
  px(ctx, cx - 7, baseY - 23, 14, 3, PALETTE.ink);
  px(ctx, cx - 6, baseY - 22, 12, 2, PALETTE.timberDark);
  px(ctx, cx - 1, baseY - 20, 2, 14, PALETTE.ink);
  px(ctx, cx - 12, baseY - 25, 24, 2, PALETTE.gold);

  // Side windows
  outlinedRect(ctx, cx - 28, baseY - 22, 6, 8, winFill);
  outlinedRect(ctx, cx + 22, baseY - 22, 6, 8, winFill);

  // Central keep body
  outlinedRect(ctx, cx - 24, baseY - 54, 48, 26, wallFill);
  px(ctx, cx + 16, baseY - 53, 7, 24, PALETTE.plasterShade);
  outlinedRect(ctx, cx - 14, baseY - 46, 6, 8, winFill);
  outlinedRect(ctx, cx + 8, baseY - 46, 6, 8, winFill);
  outlinedRect(ctx, cx - 3, baseY - 47, 6, 9, winFill);

  // Joglo-inspired tiered terracotta roof #1
  outlinedRect(ctx, cx - 30, baseY - 60, 60, 7, PALETTE.terracottaDark);
  outlinedRect(ctx, cx - 25, baseY - 66, 50, 7, PALETTE.terracotta);
  outlinedRect(ctx, cx - 19, baseY - 71, 38, 6, PALETTE.terracottaHi);
  px(ctx, cx - 17, baseY - 70, 28, 1, PALETTE.plasterHi);

  // Lv 2+: Side watch turrets
  if (level >= 2) {
    for (const tx of [cx - 42, cx + 28]) {
      outlinedRect(ctx, tx, baseY - 48, 14, 22, wallFill);
      outlinedRect(ctx, tx + 4, baseY - 41, 6, 6, winFill);
      outlinedRect(ctx, tx - 3, baseY - 53, 20, 6, PALETTE.terracottaDark);
      outlinedRect(ctx, tx, baseY - 58, 14, 6, PALETTE.terracotta);
      outlinedRect(ctx, tx + 4, baseY - 62, 6, 5, PALETTE.gold);
    }
  }

  // Lv 3+: Upper keep tier
  let spireY = baseY - 71;
  if (level >= 3) {
    outlinedRect(ctx, cx - 15, baseY - 84, 30, 14, wallFill);
    outlinedRect(ctx, cx - 8, baseY - 79, 5, 6, winFill);
    outlinedRect(ctx, cx + 3, baseY - 79, 5, 6, winFill);
    outlinedRect(ctx, cx - 20, baseY - 89, 40, 6, PALETTE.terracottaDark);
    outlinedRect(ctx, cx - 15, baseY - 94, 30, 6, PALETTE.terracotta);
    outlinedRect(ctx, cx - 10, baseY - 98, 20, 5, PALETTE.terracottaHi);
    spireY = baseY - 98;
  }

  // Lv 4+: Golden trim & flanking royal banners
  if (level >= 4) {
    px(ctx, cx - 28, baseY - 59, 56, 2, PALETTE.gold);
    const wave = Math.sin(t * 5) > 0 ? 0 : 1;
    for (const bx of [cx - 35, cx + 34]) {
      px(ctx, bx, baseY - 70, 2, 18, PALETTE.timberDark);
      outlinedRect(ctx, bx + 2, baseY - 69 + wave, 10, 6, PALETTE.crimson);
      px(ctx, bx + 3, baseY - 67 + wave, 6, 1, PALETTE.goldHi);
    }
  }

  // Central golden spire & royal crimson flag
  outlinedRect(ctx, cx - 3, spireY - 7, 6, 8, PALETTE.gold);
  px(ctx, cx, spireY - 19, 2, 13, PALETTE.timberDark);
  const fWave = Math.sin(t * 4.8) > 0 ? 0 : 1;
  outlinedRect(ctx, cx + 2, spireY - 19 + fWave, 13, 6, PALETTE.crimson);
  px(ctx, cx + 4, spireY - 17 + fWave, 7, 2, PALETTE.goldHi);

  // Flickering gate torches
  const fl = Math.sin(t * 10) > 0 ? 0 : 1;
  for (const tx of [cx - 16, cx + 14]) {
    outlinedRect(ctx, tx, baseY - 15, 3, 9, PALETTE.timber);
    px(ctx, tx - 1, baseY - 18 - fl, 5, 4, PALETTE.amberGlow);
    px(ctx, tx, baseY - 18, 3, 2, PALETTE.lanternCore);
  }
}

export function drawScholarTowerSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  stage: number,
  hasActive: boolean,
  windowLit: boolean,
  t: number
) {
  const s = hasActive ? Math.min(10, Math.max(1, stage)) : 1;
  castShadow(ctx, cx, baseY + 1, 20, 4, 5, 0.34);

  const floors = s >= 7 ? 3 : s >= 4 ? 2 : 1;
  const h = 24 + floors * 13;
  const wallFill = s >= 4 ? PALETTE.stoneLight : PALETTE.timberHi;
  const wallShade = s >= 4 ? PALETTE.stoneMid : PALETTE.timber;
  const winFill = windowLit || hasActive ? '#8ef0ff' : '#3a4159';

  // Base footprint
  outlinedRect(ctx, cx - 18, baseY - 5, 36, 7, PALETTE.stoneMid);
  // Tower body
  outlinedRect(ctx, cx - 12, baseY - h, 24, h - 3, wallFill);
  px(ctx, cx + 6, baseY - h + 1, 5, h - 5, wallShade);

  // Arched wooden door
  outlinedRect(ctx, cx - 4, baseY - 13, 8, 10, PALETTE.timberDark);

  // Stage 2+: Books / scroll crate beside tower
  if (s >= 2) {
    outlinedRect(ctx, cx - 22, baseY - 9, 9, 6, PALETTE.timber);
    px(ctx, cx - 20, baseY - 11, 4, 2, PALETTE.crimson);
    px(ctx, cx - 16, baseY - 11, 3, 2, PALETTE.gold);
  }

  // Stage 3+: Warm side lantern post
  if (s >= 3) {
    px(ctx, cx + 15, baseY - 14, 2, 12, PALETTE.timberDark);
    px(ctx, cx + 14, baseY - 17, 4, 4, PALETTE.amberGlow);
    px(ctx, cx + 15, baseY - 16, 2, 2, PALETTE.lanternCore);
  }

  // Stage 5+: Extra manuscript chest & ivy vines
  if (s >= 5) {
    outlinedRect(ctx, cx + 12, baseY - 8, 10, 6, PALETTE.timberDark);
    px(ctx, cx + 13, baseY - 6, 8, 1, PALETTE.gold);
    px(ctx, cx - 11, baseY - 26, 2, 12, PALETTE.emerald);
    px(ctx, cx - 9, baseY - 22, 2, 6, PALETTE.emeraldLeaf);
  }

  // Windows per floor
  for (let i = 0; i < floors; i++) {
    const wy = baseY - 22 - i * 13;
    outlinedRect(ctx, cx - 3, wy, 6, 7, winFill);
  }

  // Tiered conical roof (golden accents at Stage 7+)
  const topY = baseY - h;
  outlinedRect(ctx, cx - 17, topY - 5, 34, 6, s >= 7 ? PALETTE.goldDark : PALETTE.tealDark);
  outlinedRect(ctx, cx - 13, topY - 11, 26, 7, s >= 7 ? PALETTE.gold : PALETTE.tealRoof);
  outlinedRect(ctx, cx - 8, topY - 17, 16, 7, s >= 7 ? PALETTE.goldHi : PALETTE.tealHi);
  outlinedRect(ctx, cx - 2, topY - 23, 4, 7, PALETTE.gold);

  // Stage 8+: Fluttering royal scholar banner
  if (s >= 8) {
    const wave = Math.sin(t * 4.6) > 0 ? 0 : 1;
    outlinedRect(ctx, cx + 2, topY - 22 + wave, 11, 5, PALETTE.tealRoof);
    px(ctx, cx + 4, topY - 20 + wave, 5, 1, PALETTE.goldHi);
  }

  // Stage 9+: Floating golden shimmer particles
  if (s >= 9) {
    const sp = Math.sin(t * 3.5);
    if (sp > -0.2) px(ctx, cx - 15, topY - 8 - Math.round(sp * 3), 2, 2, PALETTE.goldHi);
    if (Math.cos(t * 3) > -0.2) px(ctx, cx + 14, topY - 12, 2, 2, PALETTE.lanternCore);
  }
}

export function drawGardenSurauSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  stage: number,
  hasActive: boolean,
  windowLit: boolean,
  t: number
) {
  const s = hasActive ? Math.min(10, Math.max(1, stage)) : 1;
  castShadow(ctx, cx, baseY + 1, 28, 5, 5, 0.3);

  // Lush terraced garden lawn
  outlinedRect(ctx, cx - 32, baseY - 10, 64, 13, PALETTE.emerald, PALETTE.emeraldDark);
  px(ctx, cx - 28, baseY - 8, 56, 4, PALETTE.emeraldHi);

  // Stone foundation upgraded at Stage 4+
  if (s >= 4) {
    outlinedRect(ctx, cx - 22, baseY - 10, 44, 6, PALETTE.stoneLight);
  }

  // Cozy Nusantara Surau walls
  const wallFill = s >= 4 ? PALETTE.plaster : PALETTE.timberHi;
  outlinedRect(ctx, cx - 19, baseY - 24, 38, 16, wallFill);
  px(ctx, cx + 12, baseY - 23, 6, 14, s >= 4 ? PALETTE.plasterShade : PALETTE.timber);
  outlinedRect(ctx, cx - 4, baseY - 19, 8, 10, PALETTE.timberDark);

  const winFill = windowLit ? PALETTE.lanternCore : '#3c454a';
  outlinedRect(ctx, cx - 15, baseY - 20, 7, 6, winFill);
  outlinedRect(ctx, cx + 8, baseY - 20, 7, 6, winFill);

  // Tiered Joglo green-gold roof
  outlinedRect(ctx, cx - 24, baseY - 29, 48, 6, s >= 7 ? PALETTE.goldDark : PALETTE.emeraldDark);
  outlinedRect(ctx, cx - 17, baseY - 35, 34, 7, s >= 7 ? PALETTE.emerald : PALETTE.emerald);
  outlinedRect(ctx, cx - 10, baseY - 40, 20, 6, s >= 7 ? PALETTE.gold : PALETTE.emeraldHi);
  outlinedRect(ctx, cx - 2, baseY - 45, 4, 6, PALETTE.gold);

  // Stage 2+: Blooming flowers (grows denser with stage)
  const flowerCount = 3 + Math.round((s / 10) * 11);
  const fColors = [PALETTE.lanternCore, '#f79cb4', PALETTE.amberGlow, '#a8e6cf'];
  for (let i = 0; i < flowerCount; i++) {
    const fx = cx - 28 + ((i * 13) % 56);
    const fy = baseY - 6 + (i % 3) * 3;
    const sway = Math.sin(t * 2 + i) > 0.4 ? 1 : 0;
    px(ctx, fx, fy, 2, 2, fColors[i % fColors.length]);
    px(ctx, fx + sway, fy + 2, 1, 1, PALETTE.emeraldDark);
  }

  // Stage 3+: Warm courtyard lantern
  if (s >= 3) {
    px(ctx, cx + 22, baseY - 17, 2, 12, PALETTE.timberDark);
    px(ctx, cx + 21, baseY - 20, 4, 4, PALETTE.amberGlow);
    px(ctx, cx + 22, baseY - 19, 2, 2, PALETTE.lanternCore);
  }

  // Stage 5+: Harvest basket / offering chest
  if (s >= 5) {
    outlinedRect(ctx, cx - 26, baseY - 11, 8, 6, PALETTE.timber);
    px(ctx, cx - 24, baseY - 12, 4, 2, PALETTE.amberGlow);
  }

  // Stage 8+: Peace banner
  if (s >= 8) {
    const wave = Math.sin(t * 4) > 0 ? 0 : 1;
    px(ctx, cx - 24, baseY - 34, 2, 18, PALETTE.timberDark);
    outlinedRect(ctx, cx - 22, baseY - 33 + wave, 9, 5, PALETTE.emeraldHi);
    px(ctx, cx - 20, baseY - 31 + wave, 5, 1, PALETTE.goldHi);
  }

  // Stage 9+: Golden dew sparkles
  if (s >= 9 && Math.sin(t * 3.8) > -0.1) {
    px(ctx, cx - 10, baseY - 43, 2, 2, PALETTE.goldHi);
    px(ctx, cx + 10, baseY - 37, 2, 2, PALETTE.lanternCore);
  }
}

export function drawGuildBarracksSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  stage: number,
  hasActive: boolean,
  windowLit: boolean,
  t: number
) {
  const s = hasActive ? Math.min(10, Math.max(1, stage)) : 1;
  castShadow(ctx, cx, baseY + 1, 28, 4, 5, 0.34);

  const wallFill = s >= 4 ? PALETTE.stoneLight : PALETTE.timberHi;
  const wallShade = s >= 4 ? PALETTE.stoneMid : PALETTE.timber;
  const winFill = windowLit ? PALETTE.amberGlow : '#3b3248';

  // Barracks hall
  outlinedRect(ctx, cx - 22, baseY - 22, 44, 21, wallFill);
  px(ctx, cx + 14, baseY - 21, 7, 19, wallShade);
  outlinedRect(ctx, cx - 6, baseY - 14, 12, 13, PALETTE.timberDark);
  outlinedRect(ctx, cx - 17, baseY - 17, 6, 5, winFill);
  outlinedRect(ctx, cx + 11, baseY - 17, 6, 5, winFill);

  // Roof (crimson-terracotta -> gold trim at Stage 7+)
  outlinedRect(ctx, cx - 26, baseY - 27, 52, 6, PALETTE.crimsonDark);
  outlinedRect(ctx, cx - 22, baseY - 32, 44, 6, PALETTE.crimson);
  px(ctx, cx - 20, baseY - 31, 36, 1, s >= 7 ? PALETTE.goldHi : PALETTE.terracottaHi);
  if (s >= 7) {
    outlinedRect(ctx, cx - 4, baseY - 37, 8, 6, PALETTE.gold);
  }

  // Training dummy (always visible left side)
  px(ctx, cx - 31, baseY - 12, 2, 11, PALETTE.timberDark);
  px(ctx, cx - 34, baseY - 10, 8, 2, PALETTE.timber);
  outlinedRect(ctx, cx - 33, baseY - 16, 6, 5, PALETTE.plaster);

  // Stage 2+: Shield rack
  if (s >= 2) {
    outlinedRect(ctx, cx + 25, baseY - 10, 8, 8, PALETTE.crimson);
    px(ctx, cx + 27, baseY - 8, 4, 4, PALETTE.gold);
  }

  // Stage 5+: Supply chest
  if (s >= 5) {
    outlinedRect(ctx, cx - 24, baseY - 7, 8, 6, PALETTE.timberDark);
    px(ctx, cx - 23, baseY - 5, 6, 1, PALETTE.gold);
  }

  // Tall crimson-gold banner pole (grows taller at Stage 8+)
  const poleH = s >= 8 ? 38 : 28;
  const wave = Math.sin(t * 4.5) > 0 ? 0 : 1;
  px(ctx, cx + 24, baseY - poleH, 2, poleH - 2, PALETTE.timberDark);
  outlinedRect(
    ctx,
    cx + 26,
    baseY - poleH + 1 + wave,
    s >= 6 ? 13 : 9,
    7,
    hasActive ? PALETTE.crimson : PALETTE.timber
  );
  px(ctx, cx + 28, baseY - poleH + 3 + wave, s >= 6 ? 7 : 4, 2, PALETTE.goldHi);

  // Stage 9+: Golden aura sparks
  if (s >= 9 && Math.cos(t * 3.6) > -0.1) {
    px(ctx, cx - 18, baseY - 34, 2, 2, PALETTE.goldHi);
    px(ctx, cx + 18, baseY - 33, 2, 2, PALETTE.lanternCore);
  }
}

export function drawCentralFountain(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  t: number
) {
  castShadow(ctx, cx, baseY + 1, 22, 5, 4, 0.28);
  // Outer octagonal stone basin
  outlinedRect(ctx, cx - 20, baseY - 9, 40, 10, PALETTE.stoneMid);
  px(ctx, cx - 18, baseY - 8, 36, 2, PALETTE.stoneLight);
  // Sparkling water pool
  outlinedRect(ctx, cx - 16, baseY - 12, 32, 6, '#3a95c4', PALETTE.ink);
  px(ctx, cx - 12 + Math.round(Math.sin(t * 3) * 2), baseY - 10, 6, 1, '#b3eaf0');
  px(ctx, cx + 4 + Math.round(Math.cos(t * 2.5) * 2), baseY - 9, 6, 1, '#b3eaf0');
  // Center pedestal
  outlinedRect(ctx, cx - 5, baseY - 22, 10, 13, PALETTE.stoneLight);
  outlinedRect(ctx, cx - 9, baseY - 25, 18, 4, PALETTE.stoneMid);
  // Animated water arcs
  const jet = Math.floor(t * 8) % 2;
  px(ctx, cx - 1, baseY - 30 - jet, 2, 5, '#e8f6ef');
  px(ctx, cx - 6, baseY - 27 + jet, 2, 4, '#a6e8f2');
  px(ctx, cx + 4, baseY - 27 + jet, 2, 4, '#a6e8f2');
  px(ctx, cx - 9, baseY - 21 - jet, 2, 5, '#63c5da');
  px(ctx, cx + 7, baseY - 21 - jet, 2, 5, '#63c5da');
}

export function drawMarketStall(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  stripeColor: string,
  isOpen: boolean
) {
  castShadow(ctx, x + 15, baseY + 1, 17, 4, 5, 0.3);
  // Wooden posts & counter
  outlinedRect(ctx, x, baseY - 18, 3, 18, PALETTE.timber);
  outlinedRect(ctx, x + 27, baseY - 18, 3, 18, PALETTE.timber);
  outlinedRect(ctx, x - 1, baseY - 9, 32, 9, PALETTE.timberHi);
  px(ctx, x + 1, baseY - 8, 28, 2, PALETTE.plaster);

  // Goods on counter when stall is open
  if (isOpen) {
    px(ctx, x + 3, baseY - 12, 5, 3, PALETTE.amberGlow);
    px(ctx, x + 10, baseY - 12, 5, 3, PALETTE.emeraldLeaf);
    px(ctx, x + 17, baseY - 12, 5, 3, PALETTE.terracottaHi);
    px(ctx, x + 23, baseY - 12, 4, 3, PALETTE.crimson);
  } else {
    // Partially closed wooden shutters when threat unresolved
    px(ctx, x + 2, baseY - 14, 26, 5, PALETTE.timberDark);
  }

  // Striped awning roof
  px(ctx, x - 2, baseY - 23, 34, 7, PALETTE.ink);
  for (let i = 0; i < 8; i++) {
    const c = i % 2 === 0 ? stripeColor : PALETTE.plaster;
    px(ctx, x - 1 + i * 4, baseY - 22, 4, 5, c);
  }
  px(ctx, x - 1, baseY - 17, 32, 1, PALETTE.shadow);
}

export function drawMonumentSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  t: number,
  lanternStrength: number
) {
  // Always-glowing golden aura behind Stage 10 Monument
  const pulse = 0.22 + Math.sin(t * 2.8 + cx) * 0.08;
  ctx.save();
  ctx.globalAlpha = pulse * Math.max(0.65, lanternStrength);
  ctx.fillStyle = PALETTE.amberGlow;
  ctx.beginPath();
  ctx.arc(cx, baseY - 18, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  castShadow(ctx, cx, baseY + 1, 11, 3, 4, 0.34);

  // Tiered stone & gold pedestal
  outlinedRect(ctx, cx - 10, baseY - 5, 20, 6, PALETTE.stoneMid);
  outlinedRect(ctx, cx - 7, baseY - 9, 14, 5, PALETTE.stoneLight);
  // Glowing golden Nusantara shrine obelisk
  outlinedRect(ctx, cx - 5, baseY - 25, 10, 17, PALETTE.gold);
  px(ctx, cx + 1, baseY - 24, 3, 15, PALETTE.goldDark);
  px(ctx, cx - 3, baseY - 23, 2, 12, PALETTE.goldHi);
  // Pointed spire crown
  outlinedRect(ctx, cx - 3, baseY - 29, 6, 5, PALETTE.goldHi);
  px(ctx, cx - 1, baseY - 32, 2, 4, PALETTE.lanternCore);

  // Sparkling orbiting pixels
  const s1 = Math.sin(t * 3.4 + cx);
  if (s1 > 0.1) px(ctx, cx + 8, baseY - 26 - Math.round(s1 * 2), 2, 2, PALETTE.lanternCore);
  if (Math.cos(t * 2.9 + cx) > 0.1) px(ctx, cx - 9, baseY - 19, 2, 2, PALETTE.goldHi);
}

export function drawSleepwalkerThreat(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  stage: number,
  t: number
) {
  const ghostCount = stage >= 8 ? 1 : stage >= 4 ? 2 : 3;
  const offsets = [
    { dx: -16, dy: -6 },
    { dx: 12, dy: -4 },
    { dx: -2, dy: 4 },
  ];

  for (let i = 0; i < ghostCount; i++) {
    const o = offsets[i];
    const gx = Math.round(anchorX + o.dx + Math.sin(t * 1.5 + i * 2) * 5);
    const gy = Math.round(anchorY + o.dy + Math.cos(t * 2.2 + i * 1.3) * 2.5);

    ctx.save();
    // Violet aura halo
    ctx.globalAlpha = Math.max(0.2, 0.34 - stage * 0.02);
    ctx.fillStyle = PALETTE.violet;
    ctx.beginPath();
    ctx.arc(gx, gy - 8, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp outlined cozy-spooky Sleepwalker sprite (deep plum outline)
    outlinedRect(ctx, gx - 5, gy - 14, 10, 10, PALETTE.violet);
    px(ctx, gx - 4, gy - 16, 8, 3, PALETTE.ink);
    px(ctx, gx - 3, gy - 15, 6, 3, PALETTE.violetCore);
    px(ctx, gx - 3, gy - 12, 6, 6, PALETTE.violetCore);
    // Wispy bottom tail
    px(ctx, gx - 5, gy - 4, 3, 2, PALETTE.violetDark);
    px(ctx, gx - 1, gy - 4, 2, 3, PALETTE.violetDark);
    px(ctx, gx + 2, gy - 4, 3, 2, PALETTE.violetDark);
    // Tiny glowing yellow sleepy eyes
    px(ctx, gx - 2, gy - 10, 2, 2, PALETTE.eyeYellow);
    px(ctx, gx + 1, gy - 10, 2, 2, PALETTE.eyeYellow);
  }
}

export function drawKabutWaktu(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  stage: number,
  t: number
) {
  const alpha = Math.max(0.14, 0.56 - stage * 0.045);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 4; i++) {
    const mx = Math.round(anchorX - 28 + ((i * 19 + Math.sin(t * 0.7 + i) * 9) % 52));
    const my = Math.round(anchorY - 22 + (i % 2) * 10 + Math.cos(t * 0.9 + i) * 2);
    px(ctx, mx - 14, my - 3, 28, 7, PALETTE.violet);
    px(ctx, mx - 10, my - 6, 20, 4, PALETTE.violetCore);
  }
  ctx.restore();
}

export interface ChibiVillager {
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

// 10x14 virtual px chibi villager with Deep Plum Ink outline + cast shadow
export function drawChibiVillager(
  ctx: CanvasRenderingContext2D,
  v: ChibiVillager,
  yPos: number,
  celebrating: boolean,
  worried: boolean,
  unresolvedThreats: boolean,
  t: number
) {
  const vx = Math.round(v.x);
  const vy = Math.round(yPos);

  // Cast shadow under feet
  castShadow(ctx, vx, v.y + 1, 4, 2, 2, 0.34);

  // Outlined torso / sarong (10x14 footprint with plum outline)
  outlinedRect(ctx, vx - 4, vy - 5, 8, 5, v.sarong);
  outlinedRect(ctx, vx - 4, vy - 9, 8, 5, v.shirt);
  // Outlined chibi head
  outlinedRect(ctx, vx - 4, vy - 15, 8, 7, '#e6b892');
  // Hair or Nusantara cap/hat
  px(ctx, vx - 4, vy - 16, 8, 3, PALETTE.ink);
  px(ctx, vx - 3, vy - 15, 6, 2, v.hat || v.hair);
  // Crisp dark plum eyes
  const ex = v.dir === 1 ? vx + 1 : vx - 2;
  px(ctx, ex, vy - 11, 1, 2, PALETTE.ink);
  px(ctx, ex + (v.dir === 1 ? -2 : 2), vy - 11, 1, 2, PALETTE.ink);

  // Reaction icons
  if (celebrating && Math.sin(t * 6 + v.phaseOffset) > -0.1) {
    px(ctx, vx - 2, vy - 21, 2, 2, '#ff6b8b');
    px(ctx, vx + 1, vy - 21, 2, 2, '#ff6b8b');
    px(ctx, vx - 1, vy - 19, 3, 2, '#ff6b8b');
  } else if (worried) {
    px(ctx, vx, vy - 21, 2, 4, PALETTE.amberGlow);
    px(ctx, vx, vy - 16, 2, 1, PALETTE.amberGlow);
  } else if (unresolvedThreats && Math.sin(t * 1.8 + v.phaseOffset) > 0.65) {
    px(ctx, vx + 3, vy - 19, 2, 1, PALETTE.violetCore);
    px(ctx, vx + 5, vy - 21, 2, 1, PALETTE.violet);
  }
}

export function drawHangingLanterns(
  ctx: CanvasRenderingContext2D,
  lanternStrength: number,
  t: number
) {
  const spans: Array<[number, number, number, number]> = [
    [118, 134, 240, 134],
    [240, 134, 362, 134],
  ];

  for (const [x1, y1, x2, y2] of spans) {
    const steps = 6;
    // Draped rope cord
    for (let i = 0; i <= 24; i++) {
      const f = i / 24;
      const rx = Math.round(x1 + (x2 - x1) * f);
      const sag = Math.sin(f * Math.PI) * 10;
      const ry = Math.round(y1 + (y2 - y1) * f + sag);
      px(ctx, rx, ry, 2, 1, PALETTE.ink);
    }

    // Hanging glowing amber paper lanterns
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const lx = Math.round(x1 + (x2 - x1) * f);
      const sag = Math.sin(f * Math.PI) * 10;
      const sway = Math.round(Math.sin(t * 2.2 + i) * 0.6);
      const ly = Math.round(y1 + (y2 - y1) * f + sag + 3);
      px(ctx, lx, ly - 2, 1, 2, PALETTE.ink);
      outlinedRect(ctx, lx - 2 + sway, ly, 5, 5, lanternStrength > 0.5 ? PALETTE.amberGlow : '#d99e4c');
      if (lanternStrength > 0.35) {
        px(ctx, lx - 1 + sway, ly + 1, 3, 3, PALETTE.lanternCore);
        drawGlowDot(ctx, lx + sway, ly + 2, 6, lanternStrength);
      }
    }
  }

  // Bridge pillar lanterns
  for (const [lx, ly] of [
    [203, 204],
    [275, 204],
  ]) {
    outlinedRect(ctx, lx - 2, ly - 3, 5, 6, PALETTE.amberGlow);
    if (lanternStrength > 0.3) {
      drawGlowDot(ctx, lx, ly, 7, lanternStrength);
    }
  }
}

export function drawChimneySmokeAndLeaves(
  ctx: CanvasRenderingContext2D,
  t: number
) {
  // Subtle dithered smoke from framing cottage chimneys
  for (const [sx, sy] of [
    [42, 121],
    [460, 123],
  ]) {
    for (let i = 0; i < 4; i++) {
      const prog = ((t * 0.6 + i * 0.25) % 1);
      const puffX = sx + Math.sin(t * 1.4 + i) * 3 + prog * 6;
      const puffY = sy - prog * 18;
      ctx.save();
      ctx.globalAlpha = (1 - prog) * 0.45;
      px(ctx, puffX, puffY, 3 + prog * 3, 2 + prog * 2, PALETTE.plasterHi);
      ctx.restore();
    }
  }

  // Gentle drifting leaves across the plaza
  for (let i = 0; i < 5; i++) {
    const lx = ((i * 97 + t * (9 + i * 2)) % (VIRTUAL_W + 20)) - 10;
    const ly = 132 + ((i * 31 + t * 8 + Math.sin(t * 2 + i) * 6) % 74);
    px(ctx, lx, ly, 2, 1, i % 2 === 0 ? PALETTE.emeraldLeaf : PALETTE.amberGlow);
  }
}
