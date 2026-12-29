import type { Campaign, DayPhase, Monument } from './types';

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
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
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
  try {
    const dt = parseIsoDate(dateStr);
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return dateStr;
  }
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
