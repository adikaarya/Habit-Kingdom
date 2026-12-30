import type { Archetype, Campaign, Monument } from './types';

export const GRID_SIZE = 16;
export const TILE_W = 64;
export const TILE_H = 32;
export const HALF_W = TILE_W / 2; // 32
export const HALF_H = TILE_H / 2; // 16

export type TileType = 'grass' | 'cobble' | 'water' | 'flowers' | 'bridge';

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
}

// Key helper
export function tileKey(gx: number, gy: number): string {
  return `${gx},${gy}`;
}

export function inBounds(gx: number, gy: number): boolean {
  return gx >= 0 && gx < GRID_SIZE && gy >= 0 && gy < GRID_SIZE;
}

// 2:1 Isometric projection: returns center-bottom vertex of tile diamond in world coords
export function isoToScreen(gx: number, gy: number): { x: number; y: number } {
  return {
    x: (gx - gy) * HALF_W,
    y: (gx + gy) * HALF_H,
  };
}

// Convert world coords (relative to map origin (0,0) = top center of tile (0,0)) back to grid tile
export function screenToIso(worldX: number, worldY: number): GridCoord {
  const gx = Math.floor((worldX / HALF_W + worldY / HALF_H) / 2);
  const gy = Math.floor((worldY / HALF_H - worldX / HALF_W) / 2);
  return { gx, gy };
}

// Keraton occupies 3x3 at gx 6..8, gy 1..3 (drawn anchored at (7, 2))
const KERATON_FOOTPRINT: GridCoord[] = [];
for (let x = 6; x <= 8; x++) {
  for (let y = 1; y <= 3; y++) {
    KERATON_FOOTPRINT.push({ gx: x, gy: y });
  }
}

export const FIXED_DECOR: FixedDecorItem[] = [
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
    depthBias: 1.2,
  },
  // Market stalls by the central plaza crossroads
  {
    id: 'market-1',
    spriteKey: 'decor/market_stall',
    gx: 8,
    gy: 8,
    drawW: 72,
    drawH: 66,
    anchorOffsetY: 16,
  },
  {
    id: 'market-2',
    spriteKey: 'decor/market_stall',
    gx: 9,
    gy: 8,
    drawW: 72,
    drawH: 66,
    anchorOffsetY: 16,
  },
  // Classic Candi Bentar split gate at the southern road entrance
  {
    id: 'candi-bentar',
    spriteKey: 'decor/candi_bentar',
    gx: 12,
    gy: 13,
    drawW: 84,
    drawH: 88,
    anchorOffsetY: 18,
  },
  // River waterwheels
  {
    id: 'waterwheel-1',
    spriteKey: 'decor/waterwheel',
    gx: 1,
    gy: 4,
    drawW: 72,
    drawH: 68,
    anchorOffsetY: 18,
  },
  {
    id: 'waterwheel-2',
    spriteKey: 'decor/waterwheel',
    gx: 1,
    gy: 10,
    drawW: 72,
    drawH: 68,
    anchorOffsetY: 18,
  },
  // Tropical palm trees around edges & riverbank
  { id: 'palm-1', spriteKey: 'decor/palm_tree', gx: 0, gy: 1, drawW: 62, drawH: 72, anchorOffsetY: 12 },
  { id: 'palm-2', spriteKey: 'decor/palm_tree', gx: 0, gy: 5, drawW: 62, drawH: 72, anchorOffsetY: 12 },
  { id: 'palm-3', spriteKey: 'decor/palm_tree', gx: 0, gy: 9, drawW: 62, drawH: 72, anchorOffsetY: 12 },
  { id: 'palm-4', spriteKey: 'decor/palm_tree', gx: 0, gy: 13, drawW: 62, drawH: 72, anchorOffsetY: 12 },
  { id: 'palm-5', spriteKey: 'decor/palm_tree', gx: 3, gy: 2, drawW: 62, drawH: 72, anchorOffsetY: 12 },
  { id: 'palm-6', spriteKey: 'decor/palm_tree', gx: 14, gy: 2, drawW: 62, drawH: 72, anchorOffsetY: 12 },
  { id: 'palm-7', spriteKey: 'decor/palm_tree', gx: 14, gy: 13, drawW: 62, drawH: 72, anchorOffsetY: 12 },
  { id: 'palm-8', spriteKey: 'decor/palm_tree', gx: 3, gy: 14, drawW: 62, drawH: 72, anchorOffsetY: 12 },
  // Lush flower bushes framing gardens
  { id: 'bush-1', spriteKey: 'decor/flower_bush', gx: 3, gy: 4, drawW: 42, drawH: 36, anchorOffsetY: 10 },
  { id: 'bush-2', spriteKey: 'decor/flower_bush', gx: 3, gy: 10, drawW: 42, drawH: 36, anchorOffsetY: 10 },
  { id: 'bush-3', spriteKey: 'decor/flower_bush', gx: 10, gy: 1, drawW: 42, drawH: 36, anchorOffsetY: 10 },
  { id: 'bush-4', spriteKey: 'decor/flower_bush', gx: 13, gy: 3, drawW: 42, drawH: 36, anchorOffsetY: 10 },
  { id: 'bush-5', spriteKey: 'decor/flower_bush', gx: 14, gy: 8, drawW: 42, drawH: 36, anchorOffsetY: 10 },
  { id: 'bush-6', spriteKey: 'decor/flower_bush', gx: 5, gy: 14, drawW: 42, drawH: 36, anchorOffsetY: 10 },
];

const RESERVED_DECOR_KEYS = new Set<string>();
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
  // Wooden bridge crossing the river
  if ((gx === 1 || gx === 2) && (gy === 7 || gy === 8)) return 'bridge';
  // Sparkling turquoise river
  if (gx === 1 || gx === 2) return 'water';
  // Main cobblestone roads
  if (gx === 7 && gy >= 4 && gy <= 14) return 'cobble';
  if (gy === 7 && gx >= 3 && gx <= 14) return 'cobble';
  if (gy === 12 && gx >= 4 && gx <= 13) return 'cobble';
  if (gx === 12 && gy >= 4 && gy <= 12) return 'cobble';
  // Flower beds
  if (FLOWER_TILE_KEYS.has(tileKey(gx, gy))) return 'flowers';
  return 'grass';
}

// Precompute connected road tiles for chibi villager pathfinding
export const ROAD_TILES: GridCoord[] = [];
const ROAD_TILE_SET = new Set<string>();
for (let gx = 0; gx < GRID_SIZE; gx++) {
  for (let gy = 0; gy < GRID_SIZE; gy++) {
    const t = getTileType(gx, gy);
    if (t === 'cobble' || t === 'bridge') {
      ROAD_TILES.push({ gx, gy });
      ROAD_TILE_SET.add(tileKey(gx, gy));
    }
  }
}

export function getRoadNeighbors(gx: number, gy: number): GridCoord[] {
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
    if (ROAD_TILE_SET.has(tileKey(nx, ny))) {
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
  campaign: Pick<Campaign, 'archetype' | 'lore_name' | 'habit_text' | 'visual_stage' | 'progress_days' | 'target_days'>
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

export const ALL_SPRITE_KEYS = [
  'tiles/grass',
  'tiles/cobble',
  'tiles/water',
  'tiles/flowers',
  'tiles/bridge',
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
  'decor/market_stall',
  'decor/candi_bentar',
  'decor/waterwheel',
  'decor/palm_tree',
  'decor/flower_bush',
  'threats/sleepwalker',
  'threats/fog_wisp',
  'villagers/peci',
  'villagers/hijab',
  'villagers/merchant',
  'villagers/guard',
  'villagers/farmer',
  'villagers/kid',
] as const;

export const VILLAGER_SPRITE_KEYS = [
  'villagers/peci',
  'villagers/hijab',
  'villagers/merchant',
  'villagers/guard',
  'villagers/farmer',
  'villagers/kid',
] as const;

export const HAPPY_BUBBLES = [
  'Alhamdulillah!',
  'Makmur!',
  'Semangat!',
  'Berkah!',
  'Luar biasa!',
  'Maju terus!',
] as const;

export const SAD_BUBBLES = [
  'Sayang sekali...',
  'Semoga Raja bangkit lagi...',
  'Jangan menyerah, Baginda...',
  'Besok kita bangun lagi...',
] as const;
