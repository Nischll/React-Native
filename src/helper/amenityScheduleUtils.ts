import {
  WEEK_DAYS,
  type AmenityRule,
  type AmenityRuleDay,
  type AmenityRuleSpecialDate,
  type AmenityTimeWindow,
  type DayOfWeek,
} from "@/src/types/amenitySchedule.types";

export function isGuestSuiteAmenity(name?: string | null): boolean {
  return (name ?? "").toLowerCase().includes("guest suite");
}

export function toHHmm(value: string | null | undefined): string | null {
  if (value == null || String(value).trim() === "") return null;
  const match = String(value).trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

export function emptyTimeWindow(): AmenityTimeWindow {
  return { startTime: null, endTime: null };
}

export function normalizeTimeWindows(
  raw: unknown,
  legacyStart?: unknown,
  legacyEnd?: unknown,
): AmenityTimeWindow[] {
  if (Array.isArray(raw)) {
    const windows = raw
      .filter(
        (item): item is Record<string, unknown> =>
          !!item && typeof item === "object",
      )
      .map((item) => ({
        startTime: toHHmm(item.startTime as string | null),
        endTime: toHHmm(item.endTime as string | null),
      }))
      .filter((w) => w.startTime || w.endTime);
    if (windows.length > 0) return windows;
  }
  const start = toHHmm(legacyStart as string | null);
  const end = toHHmm(legacyEnd as string | null);
  if (start || end) return [{ startTime: start, endTime: end }];
  return [];
}

export function sanitizeTimeWindows(
  windows: AmenityTimeWindow[],
): AmenityTimeWindow[] {
  return windows
    .map((w) => ({
      startTime: toHHmm(w.startTime),
      endTime: toHHmm(w.endTime),
    }))
    .filter((w) => w.startTime || w.endTime);
}

export function formatTimeWindows(windows: AmenityTimeWindow[]): string {
  const clean = sanitizeTimeWindows(windows);
  if (clean.length === 0) return "all day";
  return clean.map((w) => `${w.startTime}–${w.endTime}`).join(", ");
}

export function timeWindowsPairError(
  windows: AmenityTimeWindow[],
  label: string,
): string | null {
  for (const w of windows) {
    const start = toHHmm(w.startTime);
    const end = toHHmm(w.endTime);
    if ((start && !end) || (!start && end)) {
      return `Enter both start and end for ${label}, or leave both empty for all day.`;
    }
    if (start && end && start >= end) {
      return `End time must be after start for ${label}.`;
    }
  }
  return null;
}

export function emptyWeekDays(): AmenityRuleDay[] {
  return WEEK_DAYS.map(({ key }) => ({
    dayOfWeek: key,
    isAllowed: false,
    timeWindows: [],
  }));
}

export function mergeWeekDays(days?: AmenityRuleDay[] | null): AmenityRuleDay[] {
  const byKey = new Map<string, AmenityRuleDay>();
  for (const day of days ?? []) {
    const key = String(day.dayOfWeek || "").toUpperCase();
    const raw = day as AmenityRuleDay & {
      startTime?: string | null;
      endTime?: string | null;
    };
    byKey.set(key, {
      dayOfWeek: key as DayOfWeek,
      isAllowed: !!day.isAllowed,
      timeWindows: normalizeTimeWindows(
        day.timeWindows,
        raw.startTime,
        raw.endTime,
      ),
    });
  }
  return WEEK_DAYS.map(({ key }) => {
    const existing = byKey.get(key);
    if (!existing) {
      return { dayOfWeek: key, isAllowed: false, timeWindows: [] };
    }
    return existing;
  });
}

export function normalizeSpecialDates(list: unknown): AmenityRuleSpecialDate[] {
  if (!Array.isArray(list)) return [];
  const out: AmenityRuleSpecialDate[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const id = Number(row.id);
    const date = String(row.date ?? "").slice(0, 10);
    if (!Number.isFinite(id) || !date) continue;
    out.push({
      id,
      date,
      isAllowed: !!row.isAllowed,
      timeWindows: normalizeTimeWindows(
        row.timeWindows,
        row.startTime,
        row.endTime,
      ),
      reason: (row.reason as string | null | undefined) ?? null,
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export function extractAmenityRule(
  data: unknown,
  buildingId: number,
  amenityId: number,
): AmenityRule {
  const empty: AmenityRule = {
    id: null,
    buildingId,
    amenityId,
    maxAllowedDays: null,
    active: true,
    days: emptyWeekDays(),
    specialDates: [],
  };
  if (data == null) return empty;

  const raw = Array.isArray(data)
    ? (data.find(
        (row) => Number((row as AmenityRule)?.amenityId) === amenityId,
      ) ?? data[0])
    : data;
  if (!raw || typeof raw !== "object") return empty;

  const row = raw as Record<string, unknown>;
  const idRaw = row.id;
  const id =
    idRaw == null || idRaw === ""
      ? null
      : Number.isFinite(Number(idRaw))
        ? Number(idRaw)
        : null;

  return {
    id: id && id > 0 ? id : null,
    buildingId: Number(row.buildingId ?? buildingId),
    amenityId: Number(row.amenityId ?? amenityId),
    amenityName:
      typeof row.amenityName === "string" ? row.amenityName : undefined,
    maxAllowedDays:
      row.maxAllowedDays == null || row.maxAllowedDays === ""
        ? null
        : Number(row.maxAllowedDays),
    active: row.active !== false,
    days: mergeWeekDays(row.days as AmenityRuleDay[] | undefined),
    specialDates: normalizeSpecialDates(
      row.specialDates ?? row.specialDateList ?? row.special_dates,
    ),
  };
}

export function daysForPayload(days: AmenityRuleDay[]): AmenityRuleDay[] {
  return days.map((day) => {
    if (!day.isAllowed) {
      return { dayOfWeek: day.dayOfWeek, isAllowed: false, timeWindows: [] };
    }
    return {
      dayOfWeek: day.dayOfWeek,
      isAllowed: true,
      timeWindows: sanitizeTimeWindows(day.timeWindows),
    };
  });
}

export function weekDayPairError(days: AmenityRuleDay[]): string | null {
  for (const day of days) {
    if (!day.isAllowed) continue;
    const label = `${day.dayOfWeek.slice(0, 1)}${day.dayOfWeek.slice(1).toLowerCase()}`;
    const err = timeWindowsPairError(day.timeWindows, label);
    if (err) return err;
  }
  return null;
}

export function formatSpecialDateSummary(row: AmenityRuleSpecialDate): string {
  if (!row.isAllowed) return "Closed";
  const windows = formatTimeWindows(row.timeWindows);
  return windows === "all day" ? "Open all day" : windows;
}
