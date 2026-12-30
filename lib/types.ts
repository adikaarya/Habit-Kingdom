export type Archetype = 'threat' | 'fog' | 'tower' | 'garden' | 'guild';
export type AdvisorId = 'vizier' | 'commander' | 'ustad' | 'scientist';
export type CampaignStatus = 'active' | 'completed' | 'archived';
export type LogStatus = 'done' | 'miss' | 'truce';
export type DayPhase = 'morning' | 'day' | 'dusk' | 'night';
export type DayPhaseMode = 'auto' | DayPhase;
export type FrequencyType = 'daily' | 'every_n_days' | 'weekly';

export const MONUMENT_SLOTS = [
  'd1_monument_1',
  'd1_monument_2',
  'd1_monument_3',
] as const;

export type MonumentSlotId = (typeof MONUMENT_SLOTS)[number];

export const PLOT_ANCHORS = {
  d1_castle_hill: { x: 148, y: 122 },
  d1_tower_hill: { x: 378, y: 124 },
  d1_garden_west: { x: 74, y: 178 },
  d1_guild_north: { x: 256, y: 144 },
  d1_monument_1: { x: 188, y: 178 },
  d1_monument_2: { x: 292, y: 178 },
  d1_monument_3: { x: 240, y: 154 },
  d1_threat_gate: { x: 382, y: 224 },
} as const;

export interface AdvisorMeta {
  id: AdvisorId;
  name: string;
  shortName: string;
  title: string;
  domain: string;
  portrait: string;
  badgeBg: string;
  badgeText: string;
  accentBorder: string;
  accentDot: string;
  initial: string;
  greeting: string;
}

export const ADVISOR_ORDER: AdvisorId[] = [
  'vizier',
  'commander',
  'ustad',
  'scientist',
];

export const ADVISORS: Record<AdvisorId, AdvisorMeta> = {
  vizier: {
    id: 'vizier',
    name: 'Penasihat Aldric',
    shortName: 'Aldric',
    title: 'Penasihat Agung',
    domain: 'Wisdom & Psikologis',
    portrait: '/advisors/vizier.jpg',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-900',
    accentBorder: 'border-amber-500',
    accentDot: 'bg-amber-600',
    initial: 'A',
    greeting:
      'Langkah kecil yang tenang selalu membangun benteng lebih kokoh daripada tergesa-gesa.',
  },
  commander: {
    id: 'commander',
    name: 'Panglima Bram',
    shortName: 'Bram',
    title: 'Panglima Benteng',
    domain: 'Fisik & Tubuh',
    portrait: '/advisors/commander.jpg',
    badgeBg: 'bg-red-100',
    badgeText: 'text-red-900',
    accentBorder: 'border-red-600',
    accentDot: 'bg-red-700',
    initial: 'B',
    greeting:
      'Tubuh yang terjaga adalah perisai utama kerajaan. Jaga tenaga Baginda setiap hari.',
  },
  ustad: {
    id: 'ustad',
    name: 'Ustad Hasan',
    shortName: 'Hasan',
    title: 'Ulama Surau',
    domain: 'Religius & Spiritual',
    portrait: '/advisors/ustad.jpg',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-900',
    accentBorder: 'border-emerald-600',
    accentDot: 'bg-emerald-700',
    initial: 'H',
    greeting:
      'Semoga setiap niat baik hari ini bernilai ibadah dan menghadirkan ketenteraman bagi seluruh rakyat.',
  },
  scientist: {
    id: 'scientist',
    name: 'Ilmuwan Arka',
    shortName: 'Arka',
    title: 'Cendekia Menara',
    domain: 'Logika & Otak',
    portrait: '/advisors/scientist.jpg',
    badgeBg: 'bg-teal-100',
    badgeText: 'text-teal-900',
    accentBorder: 'border-teal-600',
    accentDot: 'bg-teal-700',
    initial: 'R',
    greeting:
      'Pola yang konsisten menghemat daya pikir. Mari kita perkuat jalur kebiasaan Baginda hari ini.',
  },
};

export const ARCHETYPE_META: Record<
  Archetype,
  {
    label: string;
    shortLabel: string;
    zoneName: string;
    accentClass: string;
    zoneCenter: { x: number; y: number };
  }
> = {
  threat: {
    label: 'Ancaman Gerbang',
    shortLabel: 'Ancaman',
    zoneName: 'Gerbang Selatan',
    accentClass: 'bg-violet-100 text-violet-900 border-violet-300',
    zoneCenter: { x: 382, y: 212 },
  },
  fog: {
    label: 'Kabut Timur',
    shortLabel: 'Kabut',
    zoneName: 'Gerbang & Tepian Sungai',
    accentClass: 'bg-slate-200 text-slate-900 border-slate-400',
    zoneCenter: { x: 382, y: 204 },
  },
  tower: {
    label: 'Menara Cendekia',
    shortLabel: 'Menara',
    zoneName: 'Bukit Menara Timur',
    accentClass: 'bg-teal-100 text-teal-900 border-teal-300',
    zoneCenter: { x: 378, y: 108 },
  },
  garden: {
    label: 'Taman & Surau',
    shortLabel: 'Taman',
    zoneName: 'Taman & Surau Barat',
    accentClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    zoneCenter: { x: 74, y: 164 },
  },
  guild: {
    label: 'Barak Pengawal',
    shortLabel: 'Barak',
    zoneName: 'Balai Ksatria Utara',
    accentClass: 'bg-red-100 text-red-900 border-red-300',
    zoneCenter: { x: 256, y: 132 },
  },
};

export interface DialogueEntry {
  done: [string, string];
  miss: [string, string];
  monument: string;
}

export type DialoguePool = Record<AdvisorId, DialogueEntry>;

export interface Kingdom {
  id: string;
  user_id: string;
  kingdom_name: string;
  timezone: string;
  truce_tokens: number;
  truce_reset_month: string;
  active_truce_date: string | null;
  last_rollover_date: string;
  created_at?: string;
  updated_at?: string;
}

export interface Campaign {
  id: string;
  user_id: string;
  kingdom_id: string;
  habit_text: string;
  counter_bad_habit: string | null;
  archetype: Archetype;
  lead_advisor: AdvisorId;
  lore_name: string;
  lore_desc: string;
  visual_change_done: string;
  visual_change_miss: string;
  progress_days: number;
  target_days: number;
  status: CampaignStatus;
  dialogue_pool: DialoguePool;
  completed_at: string | null;
  started_at: string;
  frequency_type: FrequencyType;
  interval_days: number;
  weekly_target: number;
  daily_target: number;
  grid_x: number | null;
  grid_y: number | null;
  evolution_stages: string[];
  created_at?: string;
  updated_at?: string;
  // Hydrated runtime fields from API / demo hydrator
  today_status?: LogStatus | null;
  today_count?: number;
  cycle_completed?: boolean;
  cycle_done_count?: number;
  cycle_target?: number;
  cycle_start_date?: string;
  cycle_end_date?: string;
  next_due_date?: string;
  visual_stage?: number;
  last_log_date?: string | null;
}

export interface DailyLog {
  id: string;
  user_id: string;
  campaign_id: string;
  log_date: string;
  status: LogStatus;
  delta_days: number;
  completed_count?: number;
  created_at?: string;
}

export interface Monument {
  id: string;
  user_id: string;
  kingdom_id: string;
  campaign_id: string;
  lore_name: string;
  habit_text: string;
  target_days: number;
  completed_date: string;
  started_date: string | null;
  slot_id: string | null;
  is_visible_on_map: boolean;
  grid_x: number | null;
  grid_y: number | null;
  archetype?: Archetype;
  evolution_stages?: string[];
  created_at?: string;
}

export interface CouncilSummaryData {
  headline: string;
  focus_recommendation: string;
  stats: {
    done: number;
    miss: number;
    truce: number;
    active_campaigns: number;
  };
  perspectives: Record<AdvisorId, string>;
}

export interface CouncilSummaryRow {
  id: string;
  user_id: string;
  kingdom_id: string;
  week_start: string;
  summary_json: CouncilSummaryData;
  created_at?: string;
}

export interface HabitInterpretation {
  archetype: Archetype;
  lead_advisor: AdvisorId;
  lore_name: string;
  lore_desc: string;
  counter_bad_habit: string | null;
  visual_change_done: string;
  visual_change_miss: string;
  evolution_stages: string[];
  dialogue_pool: DialoguePool;
  source?: 'gemini' | 'fallback';
}

export interface RolloverSummary {
  skippedDays: number;
  appliedPenaltyDays: number;
  affectedCampaigns: number;
  truceProtectedDays: number;
}

export interface KingdomStateResponse {
  kingdom: Kingdom;
  campaigns: Campaign[];
  todayLogs: DailyLog[];
  recentLogs: DailyLog[];
  monuments: Monument[];
  latestCouncilSummary: CouncilSummaryRow | null;
  today: string;
  castleLevel: number;
  rolloverSummary: RolloverSummary | null;
}

export interface StageUpInfo {
  fromStage: number;
  toStage: number;
  stageDesc: string;
}

export interface VisualFeedbackEvent {
  id: string;
  kind: 'done' | 'miss' | 'truce' | 'monument' | 'create' | 'bulldoze';
  archetype: Archetype | 'castle';
  leadAdvisor: AdvisorId;
  campaignTitle: string;
  calloutText: string;
  visualLine: string;
  statusLine: string;
  variantIndex: 0 | 1;
  dialoguePool: DialoguePool;
  stageUp?: StageUpInfo | null;
  gridCoords?: { gx: number; gy: number } | null;
  timestamp: number;
}
