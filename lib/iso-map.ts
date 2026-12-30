import type { Archetype, Campaign, Monument } from './types';

export const GRID_SIZE = 16;
export const TILE_W = 64;
export const TILE_H = 32;
export const HALF_W = TILE_W / 2; // 32
export const HALF_H = TILE_H / 2; // 16

export type TileType = 'grass' | 'cobble' | 'water' | 'flowers' | 'bridge';

export type BuildingVisitCategory =
  | 'water_garden'
  | 'worship'
  | 'market_treasury'
  | 'fitness'
  | 'scholar'
  | 'gate_enter'
  | 'gate_exit';

export interface GridCoord {
  gx: number;
  gy: number;
}

export interface FixedDecorItem {
  id: string;
  spriteKey: string;
  gx: number;
  gy: number;
  /** Optional multi-tile footprint occupied by this decor */
  footprint?: GridCoord[];
  /** Width & height draw dimensions in world px */
  drawW: number;
  drawH: number;
  /** Anchor y offset inside the tile (bottom-center of base) */
  anchorOffsetY?: number;
  /** Extra depth sort bias */
  depthBias?: number;
  /** Elliptical soft drop shadow radius */
  shadowRx?: number;
  shadowRy?: number;
  /** Optional lantern light glow radius at dusk/night */
  glowRadius?: number;
}

export interface BuildingDoorInfo {
  id: string;
  doorRoad: GridCoord;
  buildingCoord: GridCoord;
  category: BuildingVisitCategory;
  name: string;
}

export interface VillagerProfile {
  id: string;
  spriteKey: string;
  label: string;
  speeches: string[];
}

export const GATE_COORD: GridCoord = { gx: 7, gy: 15 };
export const GATE_OUTSIDE_COORD: GridCoord = { gx: 7, gy: 16.5 };
export const GATE_INSIDE_COORD: GridCoord = { gx: 7, gy: 14 };

export function tileKey(gx: number, gy: number): string {
  return `${gx},${gy}`;
}

export function inBounds(gx: number, gy: number): boolean {
  return gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE;
}

// 2:1 Isometric projection: returns center-top vertex of tile diamond in world coords
export function isoToScreen(gx: number, gy: number): { x: number; y: number } {
  return {
    x: (gx - gy) * HALF_W,
    y: (gx + gy) * HALF_H,
  };
}

export function screenToIso(worldX: number, worldY: number): GridCoord {
  const gx = Math.floor((worldX / HALF_W + worldY / HALF_H) / 2);
  const gy = Math.floor((worldY / HALF_H - worldX / HALF_W) / 2);
  return { gx, gy };
}

// Deterministic grass variation (1..4) so meadow feels organic with zero grid lines
export function getGrassVariantKey(gx: number, gy: number): string {
  const hash = Math.abs((gx * 37 + gy * 73 + gx * gy * 11) % 100);
  if (hash < 48) return 'tiles/grass_1';
  if (hash < 74) return 'tiles/grass_2';
  if (hash < 88) return 'tiles/grass_4';
  return 'tiles/grass_3';
}

// Keraton occupies 3x3 at gx 6..8, gy 1..3 (drawn anchored at (7, 2))
const KERATON_FOOTPRINT: GridCoord[] = [];
for (let x = 6; x <= 8; x++) {
  for (let y = 1; y <= 3; y++) {
    KERATON_FOOTPRINT.push({ gx: x, gy: y });
  }
}

// Build perimeter fortress walls & corner watchtowers (persiapan serangan luar)
const WALL_ITEMS: FixedDecorItem[] = [];
const WALL_RESERVED_KEYS = new Set<string>();

// Corner Watchtowers framing the fortress perimeter
const TOWER_COORDS: GridCoord[] = [
  { gx: 3, gy: 0 },
  { gx: 15, gy: 0 },
  { gx: 3, gy: 15 },
  { gx: 15, gy: 15 },
];
for (const tc of TOWER_COORDS) {
  WALL_ITEMS.push({
    id: `watchtower-${tc.gx}-${tc.gy}`,
    spriteKey: 'decor/wall_tower',
    gx: tc.gx,
    gy: tc.gy,
    drawW: 54,
    drawH: 70,
    anchorOffsetY: 22,
    shadowRx: 20,
    shadowRy: 10,
    depthBias: 0.75,
  });
  WALL_RESERVED_KEYS.add(tileKey(tc.gx, tc.gy));
}

// Back North-East brick wall (gy = 0, gx = 4..14)
for (let gx = 4; gx <= 14; gx++) {
  WALL_ITEMS.push({
    id: `wall-ne-top-${gx}`,
    spriteKey: 'decor/wall_ne',
    gx,
    gy: 0,
    drawW: 64,
    drawH: 58,
    anchorOffsetY: 26,
    depthBias: -0.25,
  });
  WALL_RESERVED_KEYS.add(tileKey(gx, 0));
}

// Right South-East brick wall (gx = 15, gy = 1..14)
for (let gy = 1; gy <= 14; gy++) {
  WALL_ITEMS.push({
    id: `wall-se-east-${gy}`,
    spriteKey: 'decor/wall_se',
    gx: 15,
    gy,
    drawW: 64,
    drawH: 58,
    anchorOffsetY: 26,
    depthBias: 0.25,
  });
  WALL_RESERVED_KEYS.add(tileKey(15, gy));
}

// Front South-West brick wall (gy = 15, gx = 4..14 EXCEPT gx=7 for Candi Bentar Gate!)
for (let gx = 4; gx <= 14; gx++) {
  if (gx === GATE_COORD.gx) continue;
  WALL_ITEMS.push({
    id: `wall-ne-bot-${gx}`,
    spriteKey: 'decor/wall_ne',
    gx,
    gy: 15,
    drawW: 64,
    drawH: 58,
    anchorOffsetY: 28,
    depthBias: 0.35,
  });
  WALL_RESERVED_KEYS.add(tileKey(gx, 15));
}

export const FIXED_DECOR: FixedDecorItem[] = [
  ...WALL_ITEMS,
  // Grand Keraton palace (3x3 footprint)
  {
    id: 'keraton',
    spriteKey: 'buildings/keraton',
    gx: 7,
    gy: 2,
    footprint: KERATON_FOOTPRINT,
    drawW: 196,
    drawH: 164,
    anchorOffsetY: 36,
    shadowRx: 78,
    shadowRy: 32,
    glowRadius: 60,
    depthBias: 1.2,
  },
  // Pasar Nusantara — aligned cleanly along the straight south edge of gy=7 cobblestone road!
  {
    id: 'market-1',
    spriteKey: 'decor/market_stall',
    gx: 9,
    gy: 8,
    drawW: 70,
    drawH: 64,
    anchorOffsetY: 18,
    shadowRx: 26,
    shadowRy: 12,
    glowRadius: 28,
  },
  {
    id: 'market-2',
    spriteKey: 'decor/market_stall',
    gx: 10,
    gy: 8,
    drawW: 70,
    drawH: 64,
    anchorOffsetY: 18,
    shadowRx: 26,
    shadowRy: 12,
    glowRadius: 28,
  },
  // Classic Candi Bentar Gate — centered EXACTLY on the straight main avenue opening at (7, 15)!
  {
    id: 'candi-bentar',
    spriteKey: 'decor/candi_bentar',
    gx: GATE_COORD.gx,
    gy: GATE_COORD.gy,
    drawW: 88,
    drawH: 92,
    anchorOffsetY: 22,
    shadowRx: 34,
    shadowRy: 14,
    depthBias: 0.4,
  },
  // Animated River Waterwheels (4-frame rotation drawn separately in canvas)
  {
    id: 'waterwheel-1',
    spriteKey: 'decor/waterwheel_f0',
    gx: 1,
    gy: 4,
    drawW: 70,
    drawH: 66,
    anchorOffsetY: 18,
    shadowRx: 20,
    shadowRy: 10,
  },
  {
    id: 'waterwheel-2',
    spriteKey: 'decor/waterwheel_f0',
    gx: 1,
    gy: 10,
    drawW: 70,
    drawH: 66,
    anchorOffsetY: 18,
    shadowRx: 20,
    shadowRy: 10,
  },
  // Lush Nusantara Banyan Shade Trees
  { id: 'banyan-1', spriteKey: 'decor/banyan_tree', gx: 3, gy: 3, drawW: 74, drawH: 76, anchorOffsetY: 16, shadowRx: 26, shadowRy: 12 },
  { id: 'banyan-2', spriteKey: 'decor/banyan_tree', gx: 14, gy: 5, drawW: 74, drawH: 76, anchorOffsetY: 16, shadowRx: 26, shadowRy: 12 },
  { id: 'banyan-3', spriteKey: 'decor/banyan_tree', gx: 4, gy: 14, drawW: 70, drawH: 72, anchorOffsetY: 16, shadowRx: 24, shadowRy: 11 },
  { id: 'banyan-4', spriteKey: 'decor/banyan_tree', gx: 13, gy: 13, drawW: 70, drawH: 72, anchorOffsetY: 16, shadowRx: 24, shadowRy: 11 },
  // Tropical Palm Trees along western riverbank & corners
  { id: 'palm-1', spriteKey: 'decor/palm_tree', gx: 0, gy: 2, drawW: 58, drawH: 68, anchorOffsetY: 14, shadowRx: 18, shadowRy: 9 },
  { id: 'palm-2', spriteKey: 'decor/palm_tree', gx: 0, gy: 5, drawW: 58, drawH: 68, anchorOffsetY: 14, shadowRx: 18, shadowRy: 9 },
  { id: 'palm-3', spriteKey: 'decor/palm_tree', gx: 0, gy: 10, drawW: 58, drawH: 68, anchorOffsetY: 14, shadowRx: 18, shadowRy: 9 },
  { id: 'palm-4', spriteKey: 'decor/palm_tree', gx: 0, gy: 13, drawW: 58, drawH: 68, anchorOffsetY: 14, shadowRx: 18, shadowRy: 9 },
  { id: 'palm-5', spriteKey: 'decor/palm_tree', gx: 14, gy: 2, drawW: 56, drawH: 66, anchorOffsetY: 14, shadowRx: 17, shadowRy: 8 },
  { id: 'palm-6', spriteKey: 'decor/palm_tree', gx: 14, gy: 11, drawW: 56, drawH: 66, anchorOffsetY: 14, shadowRx: 17, shadowRy: 8 },
  // Street Lantern Posts flanking the main roads
  { id: 'lantern-1', spriteKey: 'decor/lantern', gx: 6, gy: 6, drawW: 26, drawH: 40, anchorOffsetY: 14, glowRadius: 34 },
  { id: 'lantern-2', spriteKey: 'decor/lantern', gx: 8, gy: 6, drawW: 26, drawH: 40, anchorOffsetY: 14, glowRadius: 34 },
  { id: 'lantern-3', spriteKey: 'decor/lantern', gx: 6, gy: 13, drawW: 26, drawH: 40, anchorOffsetY: 14, glowRadius: 34 },
  { id: 'lantern-4', spriteKey: 'decor/lantern', gx: 8, gy: 14, drawW: 26, drawH: 40, anchorOffsetY: 14, glowRadius: 34 },
  // Natural Mossy Rocks & Flowering Bushes
  { id: 'rock-1', spriteKey: 'decor/rock', gx: 3, gy: 6, drawW: 36, drawH: 28, anchorOffsetY: 14, shadowRx: 14, shadowRy: 6 },
  { id: 'rock-2', spriteKey: 'decor/rock', gx: 3, gy: 11, drawW: 36, drawH: 28, anchorOffsetY: 14, shadowRx: 14, shadowRy: 6 },
  { id: 'rock-3', spriteKey: 'decor/rock', gx: 13, gy: 2, drawW: 36, drawH: 28, anchorOffsetY: 14, shadowRx: 14, shadowRy: 6 },
  { id: 'bush-1', spriteKey: 'decor/flower_bush', gx: 3, gy: 4, drawW: 40, drawH: 34, anchorOffsetY: 12, shadowRx: 14, shadowRy: 6 },
  { id: 'bush-2', spriteKey: 'decor/flower_bush', gx: 3, gy: 10, drawW: 40, drawH: 34, anchorOffsetY: 12, shadowRx: 14, shadowRy: 6 },
  { id: 'bush-3', spriteKey: 'decor/flower_bush', gx: 10, gy: 1, drawW: 40, drawH: 34, anchorOffsetY: 12, shadowRx: 14, shadowRy: 6 },
  { id: 'bush-4', spriteKey: 'decor/flower_bush', gx: 13, gy: 3, drawW: 40, drawH: 34, anchorOffsetY: 12, shadowRx: 14, shadowRy: 6 },
  { id: 'bush-5', spriteKey: 'decor/flower_bush', gx: 14, gy: 8, drawW: 40, drawH: 34, anchorOffsetY: 12, shadowRx: 14, shadowRy: 6 },
  { id: 'bush-6', spriteKey: 'decor/flower_bush', gx: 5, gy: 14, drawW: 40, drawH: 34, anchorOffsetY: 12, shadowRx: 14, shadowRy: 6 },
];

const RESERVED_DECOR_KEYS = new Set<string>(WALL_RESERVED_KEYS);
for (const item of FIXED_DECOR) {
  if (item.footprint && item.footprint.length > 0) {
    for (const c of item.footprint) RESERVED_DECOR_KEYS.add(tileKey(c.gx, c.gy));
  } else {
    RESERVED_DECOR_KEYS.add(tileKey(item.gx, item.gy));
  }
}

const FLOWER_TILE_KEYS = new Set<string>([
  tileKey(3, 4),
  tileKey(3, 10),
  tileKey(10, 1),
  tileKey(13, 3),
  tileKey(14, 8),
  tileKey(5, 14),
]);

export function getTileType(gx: number, gy: number): TileType {
  // Single unified bridge lane crossing the river at gy = 7
  if ((gx === 1 || gx === 2) && gy === 7) return 'bridge';
  // Continuous flowing turquoise river
  if (gx === 1 || gx === 2) return 'water';
  // Straight Main North-South Avenue leading directly out through Candi Bentar at (7, 15)
  if (gx === 7 && gy >= 4 && gy <= 15) return 'cobble';
  // Straight Main East-West Road meeting the unified bridge cleanly
  if (gy === 7 && (gx === 0 || (gx >= 3 && gx <= 14))) return 'cobble';
  // Inner Ring Loop around central plaza
  if (gy === 12 && gx >= 4 && gx <= 12) return 'cobble';
  if (gx === 12 && gy >= 4 && gy <= 12) return 'cobble';
  // Flower beds
  if (FLOWER_TILE_KEYS.has(tileKey(gx, gy))) return 'flowers';
  return 'grass';
}

// Base navigable road tiles (cobble + single bridge lane)
export const BASE_ROAD_TILES: GridCoord[] = [];
export const BASE_ROAD_SET = new Set<string>();
for (let gx = 0; gx < GRID_SIZE; gx++) {
  for (let gy = 0; gy < GRID_SIZE; gy++) {
    const t = getTileType(gx, gy);
    if (t === 'cobble' || t === 'bridge') {
      BASE_ROAD_TILES.push({ gx, gy });
      BASE_ROAD_SET.add(tileKey(gx, gy));
    }
  }
}

// Backward-compatible alias
export const ROAD_TILES = BASE_ROAD_TILES;

export function getRoadNeighbors(
  gx: number,
  gy: number,
  extraNavSet?: Set<string>
): GridCoord[] {
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const res: GridCoord[] = [];
  for (const [dx, dy] of dirs) {
    const nx = gx + dx;
    const ny = gy + dy;
    const k = tileKey(nx, ny);
    if (BASE_ROAD_SET.has(k) || extraNavSet?.has(k)) {
      res.push({ gx: nx, gy: ny });
    }
  }
  return res;
}

export function isBaseTileBuildable(gx: number, gy: number): boolean {
  if (!inBounds(gx, gy)) return false;
  if (getTileType(gx, gy) !== 'grass') return false;
  if (RESERVED_DECOR_KEYS.has(tileKey(gx, gy))) return false;
  return true;
}

export function getOccupiedTileKeys(
  campaigns: Pick<Campaign, 'id' | 'status' | 'grid_x' | 'grid_y'>[],
  monuments: Pick<Monument, 'id' | 'is_visible_on_map' | 'grid_x' | 'grid_y'>[],
  excludeId?: string
): Set<string> {
  const occupied = new Set<string>();
  for (const c of campaigns) {
    if (c.status !== 'active') continue;
    if (excludeId && c.id === excludeId) continue;
    if (typeof c.grid_x === 'number' && typeof c.grid_y === 'number') {
      occupied.add(tileKey(c.grid_x, c.grid_y));
    }
  }
  for (const m of monuments) {
    if (!m.is_visible_on_map) continue;
    if (excludeId && m.id === excludeId) continue;
    if (typeof m.grid_x === 'number' && typeof m.grid_y === 'number') {
      occupied.add(tileKey(m.grid_x, m.grid_y));
    }
  }
  return occupied;
}

export function isTileAvailable(
  gx: number,
  gy: number,
  campaigns: Pick<Campaign, 'id' | 'status' | 'grid_x' | 'grid_y'>[],
  monuments: Pick<Monument, 'id' | 'is_visible_on_map' | 'grid_x' | 'grid_y'>[],
  excludeId?: string
): boolean {
  if (!Number.isInteger(gx) || !Number.isInteger(gy)) return false;
  if (!isBaseTileBuildable(gx, gy)) return false;
  const occupied = getOccupiedTileKeys(campaigns, monuments, excludeId);
  return !occupied.has(tileKey(gx, gy));
}

function classifyVisitCategory(
  archetype: Archetype | undefined,
  text: string
): BuildingVisitCategory {
  if (/(sholat|shalat|dzikir|surau|masjid|mushola|mengaji|doa|ibadah|puasa)/i.test(text)) {
    return 'worship';
  }
  if (/(nabung|tabung|emas|keuangan|hemat|pasar|gudang|dagang|uang)/i.test(text)) {
    return 'market_treasury';
  }
  if (/(air|minum|taman|bunga|embun|mata air|sehat|tidur|istirahat)/i.test(text)) {
    return 'water_garden';
  }
  if (archetype === 'tower') return 'scholar';
  if (archetype === 'guild' || archetype === 'threat') return 'fitness';
  if (archetype === 'garden') return 'water_garden';
  return 'market_treasury';
}

/**
 * AUTO-PATH ENGINE (v1.2.1):
 * Automatically builds short cobblestone/stepping-earth paths from every active
 * building & visible monument door to the nearest base road tile via BFS!
 */
export function computeAutoPaths(
  campaigns: Pick<Campaign, 'id' | 'status' | 'grid_x' | 'grid_y' | 'archetype' | 'lore_name' | 'habit_text'>[],
  monuments: Pick<Monument, 'id' | 'is_visible_on_map' | 'grid_x' | 'grid_y' | 'archetype' | 'lore_name' | 'habit_text'>[]
): {
  pathTiles: Set<string>;
  buildingDoors: BuildingDoorInfo[];
} {
  const pathTiles = new Set<string>();
  const buildingDoors: BuildingDoorInfo[] = [];
  const occupied = getOccupiedTileKeys(campaigns, monuments);

  // Also register the fixed Market Stalls as visitable facilities on gy=7 road!
  buildingDoors.push(
    {
      id: 'market-1',
      doorRoad: { gx: 9, gy: 7 },
      buildingCoord: { gx: 9, gy: 8 },
      category: 'market_treasury',
      name: 'Pasar Nusantara',
    },
    {
      id: 'market-2',
      doorRoad: { gx: 10, gy: 7 },
      buildingCoord: { gx: 10, gy: 8 },
      category: 'market_treasury',
      name: 'Kios Rempah & Buah',
    }
  );

  const connectCoord = (
    id: string,
    bx: number,
    by: number,
    category: BuildingVisitCategory,
    name: string
  ) => {
    // Prefer front-facing doors (down/right first)
    const dirs = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ];
    for (const [dx, dy] of dirs) {
      const nx = bx + dx;
      const ny = by + dy;
      if (BASE_ROAD_SET.has(tileKey(nx, ny))) {
        buildingDoors.push({
          id,
          doorRoad: { gx: nx, gy: ny },
          buildingCoord: { gx: bx, gy: by },
          category,
          name,
        });
        return;
      }
    }

    // BFS across empty buildable grass tiles to connect shortest path to nearest road
    const parent = new Map<string, string | null>();
    const visited = new Set<string>([tileKey(bx, by)]);
    const queue: GridCoord[] = [];

    for (const [dx, dy] of dirs) {
      const nx = bx + dx;
      const ny = by + dy;
      const k = tileKey(nx, ny);
      if (!inBounds(nx, ny) || visited.has(k)) continue;
      if (!isBaseTileBuildable(nx, ny) || occupied.has(k)) continue;
      visited.add(k);
      parent.set(k, null);
      queue.push({ gx: nx, gy: ny });
    }

    let foundRoad: GridCoord | null = null;
    let firstStepKey: string | null = null;
    let head = 0;

    while (head < queue.length && head < 64 && !foundRoad) {
      const cur = queue[head++];
      const curKey = tileKey(cur.gx, cur.gy);
      for (const [dx, dy] of dirs) {
        const nx = cur.gx + dx;
        const ny = cur.gy + dy;
        const nk = tileKey(nx, ny);
        if (!inBounds(nx, ny)) continue;
        if (BASE_ROAD_SET.has(nk) || pathTiles.has(nk)) {
          foundRoad = { gx: nx, gy: ny };
          // Backtrack intermediate grass tiles to add as auto-path
          let trace: string | null = curKey;
          while (trace) {
            pathTiles.add(trace);
            firstStepKey = trace;
            trace = parent.get(trace) ?? null;
          }
          break;
        }
        if (visited.has(nk)) continue;
        if (!isBaseTileBuildable(nx, ny) || occupied.has(nk)) continue;
        visited.add(nk);
        parent.set(nk, curKey);
        queue.push({ gx: nx, gy: ny });
      }
    }

    if (firstStepKey) {
      const [px, py] = firstStepKey.split(',').map(Number);
      buildingDoors.push({
        id,
        doorRoad: { gx: px, gy: py },
        buildingCoord: { gx: bx, gy: by },
        category,
        name,
      });
    } else if (foundRoad) {
      buildingDoors.push({
        id,
        doorRoad: foundRoad,
        buildingCoord: { gx: bx, gy: by },
        category,
        name,
      });
    }
  };

  for (const c of campaigns) {
    if (c.status !== 'active') continue;
    if (typeof c.grid_x !== 'number' || typeof c.grid_y !== 'number') continue;
    connectCoord(
      c.id,
      c.grid_x,
      c.grid_y,
      classifyVisitCategory(c.archetype, `${c.lore_name} ${c.habit_text}`),
      c.lore_name
    );
  }
  for (const m of monuments) {
    if (!m.is_visible_on_map) continue;
    if (typeof m.grid_x !== 'number' || typeof m.grid_y !== 'number') continue;
    connectCoord(
      m.id,
      m.grid_x,
      m.grid_y,
      classifyVisitCategory(m.archetype, `${m.lore_name} ${m.habit_text}`),
      m.lore_name
    );
  }

  return { pathTiles, buildingDoors };
}

/**
 * Shortest-path BFS along road + auto-path tiles (used to route villagers out the Candi Bentar Gate!)
 */
export function findRoadPath(
  from: GridCoord,
  to: GridCoord,
  extraNavSet?: Set<string>
): GridCoord[] {
  const start = { gx: Math.round(from.gx), gy: Math.round(from.gy) };
  const goalKey = tileKey(to.gx, to.gy);
  const startKey = tileKey(start.gx, start.gy);
  if (startKey === goalKey) return [to];

  const visited = new Set<string>([startKey]);
  const parent = new Map<string, string>();
  const queue: GridCoord[] = [start];
  let head = 0;

  while (head < queue.length && head < 260) {
    const cur = queue[head++];
    const curKey = tileKey(cur.gx, cur.gy);
    for (const n of getRoadNeighbors(cur.gx, cur.gy, extraNavSet)) {
      const nk = tileKey(n.gx, n.gy);
      if (visited.has(nk)) continue;
      visited.add(nk);
      parent.set(nk, curKey);
      if (nk === goalKey) {
        const path: GridCoord[] = [n];
        let back: string | undefined = curKey;
        while (back && back !== startKey) {
          const [px, py] = back.split(',').map(Number);
          path.push({ gx: px, gy: py });
          back = parent.get(back);
        }
        path.reverse();
        return path;
      }
      queue.push(n);
    }
  }
  return [];
}

// Scenic default build slots matching the SQL backfill order
export const PREFERRED_BUILD_TILES: GridCoord[] = [
  { gx: 5, gy: 5 },
  { gx: 10, gy: 5 },
  { gx: 5, gy: 9 },
  { gx: 10, gy: 10 },
  { gx: 13, gy: 6 },
  { gx: 10, gy: 3 },
  { gx: 5, gy: 13 },
  { gx: 13, gy: 10 },
  { gx: 4, gy: 6 },
  { gx: 11, gy: 5 },
  { gx: 6, gy: 10 },
  { gx: 11, gy: 9 },
  { gx: 9, gy: 10 },
  { gx: 6, gy: 13 },
  { gx: 13, gy: 8 },
  { gx: 4, gy: 10 },
  { gx: 11, gy: 13 },
  { gx: 8, gy: 13 },
  { gx: 9, gy: 13 },
  { gx: 11, gy: 11 },
];

export function findNextAvailableTile(
  campaigns: Pick<Campaign, 'id' | 'status' | 'grid_x' | 'grid_y'>[],
  monuments: Pick<Monument, 'id' | 'is_visible_on_map' | 'grid_x' | 'grid_y'>[],
  preferred?: GridCoord | null,
  excludeId?: string
): GridCoord | null {
  if (
    preferred &&
    isTileAvailable(preferred.gx, preferred.gy, campaigns, monuments, excludeId)
  ) {
    return preferred;
  }
  const occupied = getOccupiedTileKeys(campaigns, monuments, excludeId);
  for (const c of PREFERRED_BUILD_TILES) {
    if (isBaseTileBuildable(c.gx, c.gy) && !occupied.has(tileKey(c.gx, c.gy))) {
      return c;
    }
  }
  for (let gy = 0; gy < GRID_SIZE; gy++) {
    for (let gx = 0; gx < GRID_SIZE; gx++) {
      if (isBaseTileBuildable(gx, gy) && !occupied.has(tileKey(gx, gy))) {
        return { gx, gy };
      }
    }
  }
  return null;
}

function isTreasuryText(text: string): boolean {
  return /(nabung|tabung|emas|keuangan|hemat|invest|uang|dompet|treasury|gudang emas|koin|rupiah)/i.test(
    text
  );
}

export function getTierFromStage(stage: number): 1 | 2 | 3 {
  if (stage >= 7) return 3;
  if (stage >= 4) return 2;
  return 1;
}

export function getBuildingFamily(
  archetype: Archetype | undefined,
  text: string
): 'surau' | 'treasury' | 'tower' | 'barracks' {
  if (archetype === 'tower') return 'tower';
  if (archetype === 'guild') return 'barracks';
  if (isTreasuryText(text)) return 'treasury';
  if (archetype === 'threat' || archetype === 'fog') return 'barracks';
  return 'surau';
}

export function getSpriteKeyForStage(
  archetype: Archetype | undefined,
  text: string,
  stage: number
): string {
  const family = getBuildingFamily(archetype, text);
  const tier = getTierFromStage(stage);
  return `buildings/${family}_t${tier}`;
}

export function getCampaignSpriteKey(
  campaign: Pick<
    Campaign,
    'archetype' | 'lore_name' | 'habit_text' | 'visual_stage' | 'progress_days' | 'target_days'
  >
): string {
  const stage =
    campaign.visual_stage ??
    Math.min(
      10,
      Math.max(
        1,
        campaign.target_days > 0
          ? Math.ceil((campaign.progress_days / campaign.target_days) * 10)
          : 1
      )
    );
  return getSpriteKeyForStage(
    campaign.archetype,
    `${campaign.lore_name} ${campaign.habit_text}`,
    stage
  );
}

export function getMonumentSpriteKey(
  monument: Pick<Monument, 'archetype' | 'lore_name' | 'habit_text'>
): string {
  const text = `${monument.lore_name} ${monument.habit_text}`;
  const arch = monument.archetype ?? 'garden';
  if (arch === 'tower') return 'buildings/tower_t3';
  if (arch === 'guild') return 'buildings/barracks_t3';
  if (isTreasuryText(text)) return 'buildings/treasury_t3';
  if (arch === 'garden') return 'buildings/surau_t3';
  return 'buildings/treasury_t3';
}

export function getSpritePublicPath(spriteKey: string): string {
  return `/sprites/${spriteKey}.png`;
}

// 10 Unique Nusantara Chibi Villager Profiles with distinctive personalities!
export const VILLAGER_PROFILES: VillagerProfile[] = [
  {
    id: 'hijab',
    spriteKey: 'villagers/hijab',
    label: 'Ibu Berkerudung',
    speeches: ['Alhamdulillah!', 'MasyaAllah, makmur!', 'Adem banget kotanya!'],
  },
  {
    id: 'peci',
    spriteKey: 'villagers/peci',
    label: 'Bapak Pecian',
    speeches: ['Berkah hari ini!', 'Rukun terus ya!', 'Semangat Baginda!'],
  },
  {
    id: 'farmer',
    spriteKey: 'villagers/farmer',
    label: 'Petani Caping',
    speeches: ['Panen melimpah!', 'Sawah subur sekali!', 'Makmur terus!'],
  },
  {
    id: 'merchant',
    spriteKey: 'villagers/merchant',
    label: 'Pedagang Pasar',
    speeches: ['Laris manis!', 'Mampir ke pasar yuk!', 'Rezeki lancar!'],
  },
  {
    id: 'batik_youth',
    spriteKey: 'villagers/batik_youth',
    label: 'Pemuda Batik',
    speeches: ['Keren banget kerajaannya!', 'Semangat berkarya!', 'Maju terus!'],
  },
  {
    id: 'kid',
    spriteKey: 'villagers/kid',
    label: 'Anak Kecil',
    speeches: ['Asyik main!', 'Wah seru banget!', 'Lihat istananya!'],
  },
  {
    id: 'guard',
    spriteKey: 'villagers/guard',
    label: 'Prajurit Penjaga',
    speeches: ['Kerajaan aman!', 'Gerbang terjaga!', 'Siap membela Baginda!'],
  },
  {
    id: 'santri',
    spriteKey: 'villagers/santri',
    label: 'Pelajar Santri',
    speeches: ['Ilmu bermanfaat!', 'Yuk belajar bareng!', 'Tenang sekali!'],
  },
  {
    id: 'artisan',
    spriteKey: 'villagers/artisan',
    label: 'Pengrajin',
    speeches: ['Kayunya kokoh!', 'Siap membangun lagi!', 'Hasil rapi!'],
  },
  {
    id: 'jamu',
    spriteKey: 'villagers/jamu',
    label: 'Penjual Jamu',
    speeches: ['Jamu segar, yuk!', 'Biar badan bugar!', 'Sehat selalu!'],
  },
];

export const VILLAGER_SPRITE_KEYS = VILLAGER_PROFILES.map((v) => v.spriteKey);

export const BUILDING_VISIT_BUBBLES: Record<BuildingVisitCategory, string[]> = {
  water_garden: ['Wah, segar yaa airnya!', 'Adem banget di sini!'],
  worship: ['Tenang di hati!', 'Alhamdulillah, adem!'],
  market_treasury: ['Belanja dulu ah!', 'Laris manis!'],
  fitness: ['Semangat olahraga!', 'Makin bugar!'],
  scholar: ['Nambah ilmu baru!', 'Seru banget bacanya!'],
  gate_enter: ['Permisi, mau mampir!', 'Halo Kerajaan!'],
  gate_exit: ['Pulang dulu ya!', 'Sampai jumpa lagi!'],
};

export const HAPPY_BUBBLES = [
  'Alhamdulillah!',
  'Makmur!',
  'Semangat!',
  'Berkah!',
] as const;

export const SAD_BUBBLES = [
  'Sayang sekali...',
  'Semoga Raja bangkit lagi...',
  'Jangan menyerah, Baginda...',
  'Besok kita bangun lagi...',
] as const;

export const ALL_SPRITE_KEYS = [
  'tiles/grass',
  'tiles/grass_1',
  'tiles/grass_2',
  'tiles/grass_3',
  'tiles/grass_4',
  'tiles/cobble',
  'tiles/path',
  'tiles/flowers',
  'tiles/water',
  'tiles/water_f0',
  'tiles/water_f1',
  'tiles/water_f2',
  'tiles/water_f3',
  'buildings/keraton',
  'buildings/surau_t1',
  'buildings/surau_t2',
  'buildings/surau_t3',
  'buildings/treasury_t1',
  'buildings/treasury_t2',
  'buildings/treasury_t3',
  'buildings/tower_t1',
  'buildings/tower_t2',
  'buildings/tower_t3',
  'buildings/barracks_t1',
  'buildings/barracks_t2',
  'buildings/barracks_t3',
  'decor/bridge_full',
  'decor/wall_ne',
  'decor/wall_se',
  'decor/wall_tower',
  'decor/market_stall',
  'decor/candi_bentar',
  'decor/waterwheel',
  'decor/waterwheel_f0',
  'decor/waterwheel_f1',
  'decor/waterwheel_f2',
  'decor/waterwheel_f3',
  'decor/banyan_tree',
  'decor/palm_tree',
  'decor/lantern',
  'decor/rock',
  'decor/flower_bush',
  'threats/sleepwalker',
  'threats/fog_wisp',
  'villagers/peci',
  'villagers/hijab',
  'villagers/merchant',
  'villagers/guard',
  'villagers/farmer',
  'villagers/kid',
  'villagers/batik_youth',
  'villagers/santri',
  'villagers/artisan',
  'villagers/jamu',
] as const;
