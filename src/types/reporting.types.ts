export interface MonthlyRevenueSummary {
  total?: number;
  breakdownByType?: Record<string, number>;
}

export interface MonthlyReportResponse {
  month?: string;
  buildingId?: number;
  generatedForUsername?: string;
  building?: { name?: string; address?: string } | null;
  tasks?: unknown[];
  bookings?: unknown[];
  revenueSummary?: MonthlyRevenueSummary | null;
  purchaseRecords?: unknown[];
  parcelLogs?: unknown[];
  visitorPassLogs?: unknown[];
  visitorParkingLogs?: unknown[];
  tradeServiceLogs?: unknown[];
  residents?: unknown[];
}

export interface ReportPdfSignatures {
  buildingManager: string;
  operationsSupervisor: string;
  operationsManager: string;
  generalManager: string;
  director: string;
}

export type MonthlyReportRole = "BUILDING_MANAGER" | "CONCIERGE" | "CARETAKER";

export type MonthlyReportCoverOptions = {
  reportRole: MonthlyReportRole;
  preparedBy: string;
  companyWebsite: string;
  /** Blank keeps the cover icon with no link. */
  facebookUrl: string;
  instagramUrl: string;
  linkedinUrl: string;
};

export type MonthlyReportPdfOptions = ReportPdfSignatures &
  MonthlyReportCoverOptions;

export type MonthlyReportSettingsResponse = {
  configured?: boolean;
  buildingId?: number | null;
  reportRole?: MonthlyReportRole | string | null;
  preparedBy?: string | null;
  companyWebsite?: string | null;
  facebookUrl?: string | null;
  instagramUrl?: string | null;
  linkedinUrl?: string | null;
  companyLogoUrl?: string | null;
  buildingManager?: string | null;
  operationsSupervisor?: string | null;
  operationsManager?: string | null;
  generalManager?: string | null;
  director?: string | null;
};
