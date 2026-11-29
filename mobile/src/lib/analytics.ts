import { FocusSession, STUDY_CATEGORIES, StudyLog } from "../types/database";

export interface HeatmapDay {
  dateKey: string;
  label: string;
  minutes: number;
  sessionsCount: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface CategoryStat {
  name: string;
  minutes: number;
  count: number;
  color: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  Algorithm: "#10b981",
  "Project Dev": "#6366f1",
  "System Design": "#38bdf8",
  Security: "#f59e0b",
  Other: "#a1a1aa",
  "Focus Timer": "#34d399",
};

export function formatMinutes(minutes: number): string {
  if (minutes <= 0) return "0 dk";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins} dk`;
  if (mins === 0) return `${hours} sa`;
  return `${hours} sa ${mins} dk`;
}

export function formatShortDate(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function toLocalDateKey(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function computeTodayMinutes(
  studyLogs: Pick<StudyLog, "duration_minutes" | "logged_at">[],
  focusSessions: Pick<FocusSession, "duration_minutes" | "completed_at">[],
  now: Date = new Date()
): number {
  const todayKey = toLocalDateKey(now);
  let total = 0;
  for (const log of studyLogs) {
    if (toLocalDateKey(log.logged_at) === todayKey) {
      total += log.duration_minutes;
    }
  }
  for (const session of focusSessions) {
    if (toLocalDateKey(session.completed_at) === todayKey) {
      total += session.duration_minutes;
    }
  }
  return total;
}

export function buildHeatmapDays(
  studyLogs: Pick<StudyLog, "duration_minutes" | "logged_at">[],
  focusSessions: Pick<FocusSession, "duration_minutes" | "completed_at">[],
  days = 90,
  now: Date = new Date()
): HeatmapDay[] {
  const dailyMap = new Map<string, { minutes: number; count: number }>();

  for (const log of studyLogs) {
    const key = toLocalDateKey(log.logged_at);
    const current = dailyMap.get(key) ?? { minutes: 0, count: 0 };
    dailyMap.set(key, {
      minutes: current.minutes + log.duration_minutes,
      count: current.count + 1,
    });
  }

  for (const session of focusSessions) {
    const key = toLocalDateKey(session.completed_at);
    const current = dailyMap.get(key) ?? { minutes: 0, count: 0 };
    dailyMap.set(key, {
      minutes: current.minutes + session.duration_minutes,
      count: current.count + 1,
    });
  }

  const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const result: HeatmapDay[] = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(endDate);
    d.setDate(endDate.getDate() - offset);
    const key = toLocalDateKey(d);
    const entry = dailyMap.get(key) ?? { minutes: 0, count: 0 };

    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (entry.minutes > 0 && entry.minutes < 30) level = 1;
    else if (entry.minutes >= 30 && entry.minutes < 60) level = 2;
    else if (entry.minutes >= 60 && entry.minutes < 120) level = 3;
    else if (entry.minutes >= 120) level = 4;

    const label = new Intl.DateTimeFormat("tr-TR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(d);

    result.push({
      dateKey: key,
      label,
      minutes: entry.minutes,
      sessionsCount: entry.count,
      level,
    });
  }

  return result;
}

export function buildCategoryDistribution(
  studyLogs: Pick<StudyLog, "category" | "duration_minutes">[],
  focusSessions: Pick<FocusSession, "duration_minutes">[]
): CategoryStat[] {
  const totals = new Map<string, { minutes: number; count: number }>();

  for (const category of STUDY_CATEGORIES) {
    totals.set(category, { minutes: 0, count: 0 });
  }
  totals.set("Focus Timer", { minutes: 0, count: 0 });

  for (const log of studyLogs) {
    const prev = totals.get(log.category) ?? { minutes: 0, count: 0 };
    totals.set(log.category, {
      minutes: prev.minutes + log.duration_minutes,
      count: prev.count + 1,
    });
  }

  for (const session of focusSessions) {
    const prev = totals.get("Focus Timer") ?? { minutes: 0, count: 0 };
    totals.set("Focus Timer", {
      minutes: prev.minutes + session.duration_minutes,
      count: prev.count + 1,
    });
  }

  return Array.from(totals.entries())
    .map(([name, data]) => ({
      name,
      minutes: data.minutes,
      count: data.count,
      color: CATEGORY_COLORS[name] ?? "#a1a1aa",
    }))
    .filter((item) => item.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
}

export function computeStreakFromDates(
  studyLogs: Pick<StudyLog, "logged_at">[],
  focusSessions: Pick<FocusSession, "completed_at">[],
  now: Date = new Date()
): number {
  const activeDates = new Set<string>();
  for (const log of studyLogs) {
    activeDates.add(toLocalDateKey(log.logged_at));
  }
  for (const session of focusSessions) {
    activeDates.add(toLocalDateKey(session.completed_at));
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = toLocalDateKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  let cursor: Date;
  if (activeDates.has(todayKey)) {
    cursor = today;
  } else if (activeDates.has(yesterdayKey)) {
    cursor = yesterday;
  } else {
    return 0;
  }

  let streak = 0;
  while (activeDates.has(toLocalDateKey(cursor))) {
    streak += 1;
    const prev = new Date(cursor);
    prev.setDate(cursor.getDate() - 1);
    cursor = prev;
  }

  return streak;
}
