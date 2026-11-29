export const WEEK_DAYS = [
  { key: "MONDAY", label: "Monday" },
  { key: "TUESDAY", label: "Tuesday" },
  { key: "WEDNESDAY", label: "Wednesday" },
  { key: "THURSDAY", label: "Thursday" },
  { key: "FRIDAY", label: "Friday" },
  { key: "SATURDAY", label: "Saturday" },
  { key: "SUNDAY", label: "Sunday" },
] as const;

export type DayOfWeek = (typeof WEEK_DAYS)[number]["key"];

export interface AmenityTimeWindow {
  startTime: string | null;
  endTime: string | null;
}

export interface AmenityRuleDay {
  dayOfWeek: DayOfWeek;
  isAllowed: boolean;
  timeWindows: AmenityTimeWindow[];
}

export interface AmenityRuleSpecialDate {
  id: number;
  date: string;
  isAllowed: boolean;
  timeWindows: AmenityTimeWindow[];
  reason?: string | null;
}

export interface AmenityRule {
  id: number | null;
  buildingId: number;
  amenityId: number;
  amenityName?: string;
  maxAllowedDays: number | null;
  active?: boolean;
  days: AmenityRuleDay[];
  specialDates?: AmenityRuleSpecialDate[];
}

export interface AmenityRuleUpsertRequest {
  buildingId: number;
  amenityId: number;
  maxAllowedDays: number | null;
  active: boolean;
  days: AmenityRuleDay[];
}

export interface AmenityRuleSpecialDateRequest {
  date: string;
  isAllowed: boolean;
  timeWindows: AmenityTimeWindow[];
  reason?: string | null;
}
