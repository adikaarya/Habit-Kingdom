import type { Archetype, Campaign, Monument } from './types';

// Kerajaan Habit v2.0 — 2D Side-View Panoramic World (Kingdom Two Crowns Nusantara)
export const PALACE_SLOT = 0;
export const MIN_BUILD_SLOT = -7;
export const MAX_BUILD_SLOT = 7;
export const LEFT_FORT_SLOT = -8;
export const RIGHT_FORT_SLOT = 8;

/** Playable world horizontal boundaries (slightly past left/right Gapura Candi Bentar) */
export const WORLD_LEFT = -1340;
export const WORLD_RIGHT = 1340;

/**
 * World Y coordinate of the flat stone road surface relative to the waterline (y = 0).
 * Embankment spans y = GROUND_Y (-28) down to waterline y = 0.
 * Everything with y <= 0 is reflected in real time below the waterline!
 */
export const GROUND_Y = -28;

/** Spacing between adjacent build slots (-1..-7, +1..+7) */
export const SLOT_SPACING = 138;
/** Offset from central Istana Pendopo (slot 0) to first build slots (-1 / +1) */
export const FIRST_SLOT_OFFSET = 196;
/** Offset from outer build slots (±7) to Fortress Walls & Candi Bentar Gates (±8) */
export const FORT_OFFSET = 1168;

/**
 * Backward-compatibility constants (kept for any legacy references).
 * Logical horizontal coordinates use grid_x in [-7..-1, +1..+7], grid_y = 0.
 */
export const GRID_SIZE = 16;

export type BuildingVisitCategory =
  | 'water_garden'
  | 'worship'
  | 'market_treasury'
  | 'fitness'
  | 'scholar'
  | 'palace'
  | 'gate_enter'
  | 'gate_exit';

export interface GridCoord {
  gx: number;
  gy: number;
}

export interface BuildingDoorInfo {
  id: string;
  worldX: number;
  slot: number;
  category: BuildingVisitCategory;
  name: string;
  kind: 'palace' | 'campaign' | 'monument';
}

export interface VillagerProfile {
  id: string;
  spriteKey: string;
  walkSpriteKey: string;
  label: string;
  speeches: string[];
}

export const PREFERRED_BUILD_SLOTS: number[] = [
  -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6, -7, 7,
];

export const ALL_BUILD_SLOTS: number[] = [
  -7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7,
];

export function slotToWorldX(slot: number): number {
  if (slot === 0) return 0;
  if (slot === LEFT_FORT_SLOT) return -FORT_OFFSET;
  if (slot === RIGHT_FORT_SLOT) return FORT_OFFSET;
  if (slot > 0) return FIRST_SLOT_OFFSET + (slot - 1) * SLOT_SPACING;
  return -FIRST_SLOT_OFFSET + (slot + 1) * SLOT_SPACING;
}

export function worldXToNearestBuildSlot(wx: number, maxDist = 66): number | null {
  let bestSlot: number | null = null;
  let bestDist = maxDist;
  for (const s of ALL_BUILD_SLOTS) {
    const d = Math.abs(wx - slotToWorldX(s));
    if (d <= bestDist) {
      bestDist = d;
      bestSlot = s;
    }
  }
  return bestSlot;
}

export function isValidBuildSlot(
  gx: number | null | undefined,
  gy: number | null | undefined
): boolean {
  return (
    typeof gx === 'number' &&
    typeof gy === 'number' &&
    Number.isInteger(gx) &&
    Number.isInteger(gy) &&
    gy === 0 &&
    gx >= MIN_BUILD_SLOT &&
    gx <= MAX_BUILD_SLOT &&
    gx !== PALACE_SLOT
  );
}

export function inBounds(gx: number, gy: number): boolean {
  return isValidBuildSlot(gx, gy);
}

export function slotKey(gx: number, gy = 0): string {
  return `${gx},${gy}`;
}

export function formatSlotLabel(gx: number | null | undefined): string {
  if (typeof gx !== 'number' || !Number.isInteger(gx)) return 'Belum ditempatkan';
  if (gx === 0) return 'Istana Pusat';
  if (gx < 0) return `Barat ${Math.abs(gx)}`;
  return `Timur ${gx}`;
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
    if (isValidBuildSlot(c.grid_x, c.grid_y)) {
      occupied.add(slotKey(c.grid_x!, c.grid_y!));
    }
  }
  for (const m of monuments) {
    if (!m.is_visible_on_map) continue;
    if (excludeId && m.id === excludeId) continue;
    if (isValidBuildSlot(m.grid_x, m.grid_y)) {
      occupied.add(slotKey(m.grid_x!, m.grid_y!));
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
  if (!isValidBuildSlot(gx, gy)) return false;
  const occupied = getOccupiedTileKeys(campaigns, monuments, excludeId);
  return !occupied.has(slotKey(gx, 0));
}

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
    return { gx: preferred.gx, gy: 0 };
  }
  const occupied = getOccupiedTileKeys(campaigns, monuments, excludeId);
  for (const s of PREFERRED_BUILD_SLOTS) {
    if (!occupied.has(slotKey(s, 0))) {
      return { gx: s, gy: 0 };
    }
  }
  return null;
}

export function classifyVisitCategory(
  archetype: Archetype | undefined,
  text: string
): BuildingVisitCategory {
  if (
    /(sholat|shalat|dzikir|surau|masjid|mushola|mengaji|doa|ibadah|puasa|tahajud|subuh|quran)/i.test(
      text
    )
  ) {
    return 'worship';
  }
  if (
    /(nabung|tabung|emas|keuangan|hemat|invest|uang|dompet|pasar|gudang|dagang|koin|rupiah)/i.test(
      text
    )
  ) {
    return 'market_treasury';
  }
  if (
    /(air|minum|taman|bunga|embun|mata air|sendang|sehat|vitamin|tidur|istirahat|jamu|herbal)/i.test(
      text
    )
  ) {
    return 'water_garden';
  }
  if (archetype === 'tower') return 'scholar';
  if (archetype === 'guild' || archetype === 'threat' || archetype === 'fog') {
    return 'fitness';
  }
  if (archetype === 'garden') return 'water_garden';
  return 'market_treasury';
}

export function buildHorizontalDoors(
  campaigns: Pick<
    Campaign,
    'id' | 'status' | 'grid_x' | 'grid_y' | 'archetype' | 'lore_name' | 'habit_text'
  >[],
  monuments: Pick<
    Monument,
    'id' | 'is_visible_on_map' | 'grid_x' | 'grid_y' | 'archetype' | 'lore_name' | 'habit_text'
  >[]
): BuildingDoorInfo[] {
  const doors: BuildingDoorInfo[] = [
    {
      id: 'palace-keraton',
      worldX: 0,
      slot: 0,
      category: 'palace',
      name: 'Istana Pendopo',
      kind: 'palace',
    },
  ];

  for (const c of campaigns) {
    if (c.status !== 'active') continue;
    if (!isValidBuildSlot(c.grid_x, c.grid_y)) continue;
    doors.push({
      id: c.id,
      worldX: slotToWorldX(c.grid_x!),
      slot: c.grid_x!,
      category: classifyVisitCategory(c.archetype, `${c.lore_name} ${c.habit_text}`),
      name: c.lore_name,
      kind: 'campaign',
    });
  }

  for (const m of monuments) {
    if (!m.is_visible_on_map) continue;
    if (!isValidBuildSlot(m.grid_x, m.grid_y)) continue;
    doors.push({
      id: m.id,
      worldX: slotToWorldX(m.grid_x!),
      slot: m.grid_x!,
      category: classifyVisitCategory(m.archetype, `${m.lore_name} ${m.habit_text}`),
      name: m.lore_name,
      kind: 'monument',
    });
  }

  return doors;
}

export type BuildingFamily = 'spring' | 'surau' | 'treasury' | 'tower' | 'barracks';

export function getTierFromStage(stage: number): 1 | 2 | 3 {
  if (stage >= 7) return 3;
  if (stage >= 4) return 2;
  return 1;
}

export function getBuildingFamily(
  archetype: Archetype | undefined,
  text: string
): BuildingFamily {
  if (
    /(sholat|shalat|dzikir|surau|masjid|mushola|mengaji|doa|ibadah|puasa|tahajud|subuh|quran)/i.test(
      text
    )
  ) {
    return 'surau';
  }
  if (
    /(nabung|tabung|emas|keuangan|hemat|invest|uang|dompet|treasury|gudang emas|koin|rupiah|pasar|dagang)/i.test(
      text
    )
  ) {
    return 'treasury';
  }
  if (
    /(air|minum|mata air|sendang|embun|taman|bunga|sehat|vitamin|tidur|istirahat|herbal|jamu)/i.test(
      text
    )
  ) {
    return 'spring';
  }
  if (archetype === 'tower') return 'tower';
  if (archetype === 'guild' || archetype === 'threat' || archetype === 'fog') {
    return 'barracks';
  }
  if (archetype === 'garden') return 'spring';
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
  return getSpriteKeyForStage(
    monument.archetype ?? 'garden',
    `${monument.lore_name} ${monument.habit_text}`,
    10
  );
}

export function getSpritePublicPath(spriteKey: string): string {
  return `/sprites/${spriteKey}.png`;
}

// 10 Unique Nusantara Chibi Villager Profiles with distinctive personalities!
export const VILLAGER_PROFILES: VillagerProfile[] = [
  {
    id: 'hijab',
    spriteKey: 'villagers/hijab',
    walkSpriteKey: 'villagers/hijab_walk',
    label: 'Ibu Berkerudung',
    speeches: ['Alhamdulillah!', 'MasyaAllah, makmur!', 'Adem banget kotanya!'],
  },
  {
    id: 'peci',
    spriteKey: 'villagers/peci',
    walkSpriteKey: 'villagers/peci_walk',
    label: 'Bapak Pecian',
    speeches: ['Berkah hari ini!', 'Rukun terus ya!', 'Semangat Baginda!'],
  },
  {
    id: 'farmer',
    spriteKey: 'villagers/farmer',
    walkSpriteKey: 'villagers/farmer_walk',
    label: 'Petani Caping',
    speeches: ['Panen melimpah!', 'Air sungainya jernih!', 'Makmur terus!'],
  },
  {
    id: 'merchant',
    spriteKey: 'villagers/merchant',
    walkSpriteKey: 'villagers/merchant_walk',
    label: 'Pedagang Pasar',
    speeches: ['Laris manis!', 'Mampir ke pasar yuk!', 'Rezeki lancar!'],
  },
  {
    id: 'batik_youth',
    spriteKey: 'villagers/batik_youth',
    walkSpriteKey: 'villagers/batik_youth_walk',
    label: 'Pemuda Batik',
    speeches: ['Keren banget kerajaannya!', 'Semangat berkarya!', 'Maju terus!'],
  },
  {
    id: 'kid',
    spriteKey: 'villagers/kid',
    walkSpriteKey: 'villagers/kid_walk',
    label: 'Anak Kecil',
    speeches: ['Asyik main!', 'Lihat refleksi airnya!', 'Istananya megah!'],
  },
  {
    id: 'guard',
    spriteKey: 'villagers/guard',
    walkSpriteKey: 'villagers/guard_walk',
    label: 'Prajurit Penjaga',
    speeches: ['Kerajaan aman!', 'Gerbang terjaga!', 'Siap membela Baginda!'],
  },
  {
    id: 'santri',
    spriteKey: 'villagers/santri',
    walkSpriteKey: 'villagers/santri_walk',
    label: 'Pelajar Santri',
    speeches: ['Ilmu bermanfaat!', 'Yuk belajar bareng!', 'Tenang sekali!'],
  },
  {
    id: 'artisan',
    spriteKey: 'villagers/artisan',
    walkSpriteKey: 'villagers/artisan_walk',
    label: 'Pengrajin',
    speeches: ['Kayunya kokoh!', 'Siap membangun lagi!', 'Hasil rapi!'],
  },
  {
    id: 'jamu',
    spriteKey: 'villagers/jamu',
    walkSpriteKey: 'villagers/jamu_walk',
    label: 'Penjual Jamu',
    speeches: ['Jamu segar, yuk!', 'Biar badan bugar!', 'Sehat selalu!'],
  },
];

export const VILLAGER_SPRITE_KEYS = VILLAGER_PROFILES.map((v) => v.spriteKey);

export const BUILDING_VISIT_BUBBLES: Record<BuildingVisitCategory, string[]> = {
  water_garden: ['Wah, segar yaa airnya!', 'Adem banget di sini!'],
  worship: ['Tenang di hati!', 'Alhamdulillah, adem!'],
  market_treasury: ['Laris manis!', 'Belanja dulu ah!'],
  fitness: ['Semangat latihan!', 'Makin bugar!'],
  scholar: ['Nambah ilmu baru!', 'Seru banget bacanya!'],
  palace: ['Hidup Baginda!', 'Istananya megah!'],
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

export const ALL_SIDEVIEW_SPRITE_KEYS = [
  'buildings/keraton',
  'buildings/surau_t1',
  'buildings/surau_t2',
  'buildings/surau_t3',
  'buildings/spring_t1',
  'buildings/spring_t2',
  'buildings/spring_t3',
  'buildings/treasury_t1',
  'buildings/treasury_t2',
  'buildings/treasury_t3',
  'buildings/tower_t1',
  'buildings/tower_t2',
  'buildings/tower_t3',
  'buildings/barracks_t1',
  'buildings/barracks_t2',
  'buildings/barracks_t3',
  'decor/fort_gate',
  'decor/market_stall',
  'decor/banyan_tree',
  'decor/palm_tree',
  'decor/lantern',
  'decor/rock',
  'decor/flower_bush',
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
  'villagers/peci_walk',
  'villagers/hijab_walk',
  'villagers/merchant_walk',
  'villagers/guard_walk',
  'villagers/farmer_walk',
  'villagers/kid_walk',
  'villagers/batik_youth_walk',
  'villagers/santri_walk',
  'villagers/artisan_walk',
  'villagers/jamu_walk',
] as const;

export const ALL_SPRITE_KEYS = ALL_SIDEVIEW_SPRITE_KEYS;
