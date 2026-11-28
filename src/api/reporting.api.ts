import { PickedFile } from "../components/ui/FilePicker";
import { buildMonthlyReportSettingsFormData } from "../helper/monthlyReportSettings";
import { postAuthenticatedPdf } from "../helper/savePdfFile";
import { useApiQuery } from "../hooks/api/useApiQuery";
import {
  MonthlyReportPdfOptions,
  MonthlyReportResponse,
  MonthlyReportSettingsResponse,
} from "../types/reporting.types";
import { Buffer } from "buffer";
import { apiService } from "./client";
import { ApiListResponse } from "./auth.api";

export const useGetMonthlyReport = (
  month?: string,
  buildingId?: number,
  enabled = true,
) => {
  const validMonth = !!month && /^\d{4}-\d{2}$/.test(month);
  const shouldFetch = enabled && validMonth && buildingId != null && buildingId > 0;

  return useApiQuery<ApiListResponse<MonthlyReportResponse>>(
    "/reporting/monthly",
    {
      enabled: shouldFetch,
      retry: 0,
      queryParams: shouldFetch
        ? { month: month!, buildingId: buildingId! }
        : undefined,
    },
  );
};

const SETTINGS_PATH = "/reporting/monthly/settings";

export const useGetMonthlyReportSettings = (
  buildingId?: number | null,
  enabled = true,
) => {
  const shouldFetch =
    enabled && buildingId != null && Number.isFinite(buildingId) && buildingId > 0;
  return useApiQuery<ApiListResponse<MonthlyReportSettingsResponse>>(
    SETTINGS_PATH,
    {
      enabled: shouldFetch,
      retry: 0,
      staleTime: 5 * 60 * 1000,
      queryParams: shouldFetch ? { buildingId: buildingId! } : undefined,
      axiosConfig: { skipGlobalLoading: true },
    },
  );
};

function headerContentType(headers: unknown): string {
  if (!headers || typeof headers !== "object") return "";
  const h = headers as Record<string, unknown> & {
    get?: (key: string) => unknown;
  };
  if (typeof h.get === "function") {
    return String(h.get("content-type") ?? h.get("Content-Type") ?? "");
  }
  return String(h["content-type"] ?? h["Content-Type"] ?? "");
}

/** Saved company logo for this building, or null when none is stored. */
export async function fetchMonthlyReportSettingsLogo(
  buildingId: number,
): Promise<string | null> {
  try {
    const response = await apiService.get(`${SETTINGS_PATH}/logo`, {
      params: { buildingId },
      responseType: "arraybuffer",
      transformResponse: [(data: unknown) => data],
      skipGlobalLoading: true,
      headers: { Accept: "image/*,*/*" },
    } as {
      params: { buildingId: number };
      responseType: "arraybuffer";
      transformResponse: ((data: unknown) => unknown)[];
      skipGlobalLoading: boolean;
      headers: { Accept: string };
    });
    const contentType = headerContentType(response.headers).toLowerCase();
    if (contentType.includes("application/json")) return null;
    const base64 = Buffer.from(response.data as ArrayBuffer).toString("base64");
    if (!base64 || base64.length < 16) return null;
    const mime = contentType.split(";")[0]?.trim() || "image/png";
    if (!mime.startsWith("image/")) return null;
    return `data:${mime};base64,${base64}`;
  } catch {
    return null;
  }
}

export async function saveMonthlyReportSettings(
  options: MonthlyReportPdfOptions,
  buildingId: number,
  configured: boolean,
  companyLogo?: PickedFile | null,
  removeLogo?: boolean,
): Promise<void> {
  const formData = await buildMonthlyReportSettingsFormData(
    options,
    buildingId,
    {
      companyLogo,
      removeLogo,
    },
  );
  const config = { skipGlobalLoading: true } as {
    skipGlobalLoading: boolean;
  };
  if (configured) {
    await apiService.put(SETTINGS_PATH, formData, config);
  } else {
    await apiService.post(SETTINGS_PATH, formData, config);
  }
}

/** PDF uses that building’s saved setup. Only month and buildingId are sent. */
export async function fetchMonthlyReportPdf(
  month: string,
  buildingId: number,
): Promise<string> {
  const formData = new FormData();
  formData.append("month", month);
  formData.append("buildingId", String(buildingId));
  return postAuthenticatedPdf("/reporting/monthly/pdf", formData);
}
