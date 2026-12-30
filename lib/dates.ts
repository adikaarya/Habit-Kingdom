import {
  MONUMENT_SLOTS,
  type Campaign,
  type DailyLog,
  type DayPhase,
  type FrequencyType,
  type LogStatus,
  type Monument,
  type MonumentSlotId,
} from './types';

const ID_WEEKDAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

const ID_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

const ID_MONTHS_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export function getLocalDateString(
  timezone = 'Asia/Jakarta',
  date: Date = new Date()
): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  }
}

export function getLocalMonthString(
  timezone = 'Asia/Jakarta',
  date: Date = new Date()
): string {
  return getLocalDateString(timezone, date).slice(0, 7);
}

export function getLocalHour(
  timezone = 'Asia/Jakarta',
  date: Date = new Date()
): number {
  try {
    const hourStr = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      hour12: false,
    }).format(date);
    const parsed = Number.parseInt(hourStr, 10);
    return Number.isNaN(parsed) ? 12 : parsed % 24;
  } catch {
    return 12;
  }
}

export function getPhaseFromHour(hour: number): DayPhase {
  if (hour >= 5 && hour <= 10) return 'morning';
  if (hour >= 11 && hour <= 15) return 'day';
  if (hour >= 16 && hour <= 18) return 'dusk';
  return 'night';
}

export function getPhaseLabel(phase: DayPhase): string {
  switch (phase) {
    case 'morning':
      return 'Pagi';
    case 'day':
      return 'Siang';
    case 'dusk':
      return 'Senja';
    case 'night':
      return 'Malam';
  }
}

function parseIsoDate(dateStr: string): Date {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, delta: number): string {
  const dt = parseIsoDate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return formatUtcDate(dt);
}

export function daysBetween(startDate: string, endDate: string): number {
  const start = parseIsoDate(startDate).getTime();
  const end = parseIsoDate(endDate).getTime();
  return Math.round((end - start) / 86_400_000);
}

export function enumerateDatesRange(
  startInclusive: string,
  endInclusive: string,
  maxDays = 60
): string[] {
  if (startInclusive > endInclusive) return [];
  const dates: string[] = [];
  let cursor = startInclusive.slice(0, 10);
  const end = endInclusive.slice(0, 10);

  while (cursor <= end && dates.length < maxDays) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

export function getWeekStartDate(dateStr: string): string {
  const dt = parseIsoDate(dateStr);
  const day = dt.getUTCDay(); // 0 = Sun, 1 = Mon
  const offsetToMonday = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + offsetToMonday);
  return formatUtcDate(dt);
}

export function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return '-';
  const dt = parseIsoDate(dateStr);
  const d = dt.getUTCDate();
  const m = ID_MONTHS_LONG[dt.getUTCMonth()] ?? 'Januari';
  const y = dt.getUTCFullYear();
  return `${d} ${m} ${y}`;
}

export function formatShortIndonesianDate(dateStr: string): string {
  if (!dateStr) return '-';
  const dt = parseIsoDate(dateStr);
  const d = dt.getUTCDate();
  const m = ID_MONTHS_SHORT[dt.getUTCMonth()] ?? 'Jan';
  const y = dt.getUTCFullYear();
  return `${d} ${m} ${y}`;
}

export function formatIndonesianHeaderDate(dateStr: string): string {
  if (!dateStr) return '-';
  const dt = parseIsoDate(dateStr);
  const weekday = ID_WEEKDAYS[dt.getUTCDay()] ?? 'Senin';
  const d = dt.getUTCDate();
  const m = ID_MONTHS_SHORT[dt.getUTCMonth()] ?? 'Jan';
  const y = dt.getUTCFullYear();
  return `${weekday}, ${d} ${m} ${y}`;
}

export function getCampaignStartDate(
  campaign: Pick<Campaign, 'started_at' | 'created_at'>,
  timezone = 'Asia/Jakarta'
): string {
  if (campaign.started_at && /^\d{4}-\d{2}-\d{2}/.test(campaign.started_at)) {
    return campaign.started_at.slice(0, 10);
  }
  if (campaign.created_at) {
    return getLocalDateString(timezone, new Date(campaign.created_at));
  }
  return getLocalDateString(timezone);
}

export function getRunningDayNumber(startDate: string, today: string): number {
  return Math.max(1, daysBetween(startDate, today) + 1);
}

export function computeVisualStage(
  progressPoints: number,
  targetPoints: number
): number {
  if (targetPoints <= 0 || progressPoints <= 0) return 1;
  return Math.min(10, Math.max(1, Math.ceil((progressPoints / targetPoints) * 10)));
}

export function getLogCompletedCount(log: Pick<DailyLog, 'status' | 'completed_count'>): number {
  if (typeof log.completed_count === 'number' && Number.isFinite(log.completed_count)) {
    return Math.max(0, Math.round(log.completed_count));
  }
  return log.status === 'done' ? 1 : 0;
}

export function computeEstimatedEndDate(
  campaign: Pick<
    Campaign,
    | 'started_at'
    | 'created_at'
    | 'target_days'
    | 'frequency_type'
    | 'interval_days'
    | 'weekly_target'
    | 'daily_target'
  >,
  timezone = 'Asia/Jakarta'
): string {
  const startDate = getCampaignStartDate(campaign, timezone);
  const target = Math.max(1, campaign.target_days);
  const freq = campaign.frequency_type || 'daily';

  if (freq === 'every_n_days') {
    const interval = Math.max(1, campaign.interval_days || 1);
    return addDays(startDate, Math.max(0, (target - 1) * interval));
  }
  if (freq === 'weekly') {
    const weeklyTarget = Math.max(1, campaign.weekly_target || 1);
    const weeks = Math.ceil(target / weeklyTarget);
    return addDays(startDate, weeks * 7 - 1);
  }
  const dailyTarget = Math.max(1, campaign.daily_target || 1);
  const totalDays = Math.ceil(target / dailyTarget);
  return addDays(startDate, Math.max(0, totalDays - 1));
}

export function getCampaignCycleWindow(
  campaign: Pick<
    Campaign,
    'started_at' | 'created_at' | 'frequency_type' | 'interval_days' | 'weekly_target'
  >,
  today: string,
  timezone = 'Asia/Jakarta'
): { cycleStart: string; cycleEnd: string; nextDueDate: string } {
  const freq = campaign.frequency_type || 'daily';
  if (freq === 'every_n_days') {
    const startDate = getCampaignStartDate(campaign, timezone);
    const interval = Math.max(1, campaign.interval_days || 1);
    const elapsed = Math.max(0, daysBetween(startDate, today));
    const cycleIdx = Math.floor(elapsed / interval);
    const cycleStart = addDays(startDate, cycleIdx * interval);
    const cycleEnd = addDays(cycleStart, interval - 1);
    return {
      cycleStart,
      cycleEnd,
      nextDueDate: addDays(cycleEnd, 1),
    };
  }
  if (freq === 'weekly') {
    const cycleStart = getWeekStartDate(today);
    const cycleEnd = addDays(cycleStart, 6);
    return {
      cycleStart,
      cycleEnd,
      nextDueDate: addDays(cycleStart, 7),
    };
  }
  return {
    cycleStart: today,
    cycleEnd: today,
    nextDueDate: addDays(today, 1),
  };
}

export function hydrateCampaignState(
  campaign: Campaign,
  campaignLogs: DailyLog[],
  today: string,
  timezone = 'Asia/Jakarta'
): Campaign {
  const startedAt = getCampaignStartDate(campaign, timezone);
  const frequencyType: FrequencyType =
    campaign.frequency_type === 'every_n_days' || campaign.frequency_type === 'weekly'
      ? campaign.frequency_type
      : 'daily';
  const intervalDays = Math.max(1, Number(campaign.interval_days) || 1);
  const weeklyTarget = Math.min(14, Math.max(1, Number(campaign.weekly_target) || 1));
  const dailyTarget = Math.min(10, Math.max(1, Number(campaign.daily_target) || 1));

  const normalized: Campaign = {
    ...campaign,
    started_at: startedAt,
    frequency_type: frequencyType,
    interval_days: intervalDays,
    weekly_target: weeklyTarget,
    daily_target: dailyTarget,
    grid_x: typeof campaign.grid_x === 'number' ? campaign.grid_x : null,
    grid_y: typeof campaign.grid_y === 'number' ? campaign.grid_y : null,
    evolution_stages: Array.isArray(campaign.evolution_stages)
      ? campaign.evolution_stages
      : [],
  };

  const { cycleStart, cycleEnd, nextDueDate } = getCampaignCycleWindow(
    normalized,
    today,
    timezone
  );

  const relevantLogs = campaignLogs.filter((l) => l.campaign_id === campaign.id);
  const todayLog = relevantLogs.find((l) => l.log_date.slice(0, 10) === today);
  const todayStatus: LogStatus | null = todayLog?.status ?? null;
  const todayCount = todayLog ? getLogCompletedCount(todayLog) : 0;

  const cycleLogs = relevantLogs.filter((l) => {
    const d = l.log_date.slice(0, 10);
    return d >= cycleStart && d <= cycleEnd;
  });
  const cycleDoneCount = cycleLogs
    .filter((l) => l.status === 'done')
    .reduce((sum, l) => sum + getLogCompletedCount(l), 0);

  let cycleTarget = 1;
  let cycleCompleted = false;
  if (frequencyType === 'daily') {
    cycleTarget = dailyTarget;
    cycleCompleted =
      todayStatus === 'miss' ||
      todayStatus === 'truce' ||
      todayCount >= dailyTarget;
  } else if (frequencyType === 'every_n_days') {
    cycleTarget = 1;
    cycleCompleted =
      todayStatus === 'miss' ||
      todayStatus === 'truce' ||
      cycleDoneCount >= 1;
  } else {
    cycleTarget = weeklyTarget;
    // Allow >1x per day for weekly habits until weekly quota is reached!
    cycleCompleted =
      todayStatus === 'miss' ||
      todayStatus === 'truce' ||
      cycleDoneCount >= weeklyTarget;
  }

  let lastLogDate: string | null = null;
  for (const log of relevantLogs) {
    const d = log.log_date.slice(0, 10);
    if (!lastLogDate || d > lastLogDate) {
      lastLogDate = d;
    }
  }

  return {
    ...normalized,
    today_status: todayStatus,
    today_count: todayCount,
    cycle_completed: cycleCompleted,
    cycle_done_count: cycleDoneCount,
    cycle_target: cycleTarget,
    cycle_start_date: cycleStart,
    cycle_end_date: cycleEnd,
    next_due_date: nextDueDate,
    visual_stage: computeVisualStage(campaign.progress_days, campaign.target_days),
    last_log_date: lastLogDate,
  };
}

export function getFrequencyBadgeLabel(
  campaign: Pick<Campaign, 'frequency_type' | 'interval_days' | 'weekly_target' | 'daily_target'>
): string {
  if (campaign.frequency_type === 'every_n_days') {
    return `Tiap ${Math.max(1, campaign.interval_days)} Hari`;
  }
  if (campaign.frequency_type === 'weekly') {
    return `${Math.max(1, campaign.weekly_target)}x / Minggu`;
  }
  if ((campaign.daily_target || 1) > 1) {
    return `Harian ${campaign.daily_target}x/hari`;
  }
  return 'Harian';
}

export function getProgressUnitLabel(
  frequencyType: FrequencyType,
  dailyTarget = 1
): string {
  if (frequencyType === 'daily') {
    return dailyTarget > 1 ? 'poin' : 'hari';
  }
  return 'sesi';
}

export function allocateMonumentSlot(
  existingMonuments: Monument[],
  preferredSlot?: string | null,
  excludeMonumentId?: string
): MonumentSlotId | null {
  const occupied = new Set<string>();
  for (const m of existingMonuments) {
    if (excludeMonumentId && m.id === excludeMonumentId) continue;
    if (m.is_visible_on_map && m.slot_id) {
      occupied.add(m.slot_id);
    }
  }

  if (
    preferredSlot &&
    (MONUMENT_SLOTS as readonly string[]).includes(preferredSlot) &&
    !occupied.has(preferredSlot)
  ) {
    return preferredSlot as MonumentSlotId;
  }

  for (const slot of MONUMENT_SLOTS) {
    if (!occupied.has(slot)) return slot;
  }
  return null;
}

export function computeCastleLevel(
  campaigns: Campaign[],
  monuments: Monument[]
): number {
  const totalProgress = campaigns
    .filter((c) => c.status !== 'archived')
    .reduce((sum, c) => sum + Math.max(0, c.progress_days), 0);
  const score = monuments.length * 35 + totalProgress;

  if (score >= 160) return 5;
  if (score >= 100) return 4;
  if (score >= 55) return 3;
  if (score >= 20) return 2;
  return 1;
}

export function sanitizeIndonesianText(text: string): string {
  return text
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s+,/g, ',')
    .replace(/,{2,}/g, ',')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
