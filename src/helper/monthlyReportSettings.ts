import { PickedFile } from "@/src/components/ui/FilePicker";
import { toTaskAttachmentPart } from "@/src/screens/private/TaskManagement/toTaskAttachmentPart";
import {
  MonthlyReportPdfOptions,
  MonthlyReportRole,
  MonthlyReportSettingsResponse,
} from "@/src/types/reporting.types";
import {
  DEFAULT_MONTHLY_REPORT_COVER,
  MONTHLY_REPORT_SIGNATURE_FIELDS,
  REPORT_PDF_SIGNATURE_DEFAULTS,
} from "./reportSignatures";

export function emptyMonthlyReportSettingsForm(): MonthlyReportPdfOptions {
  return {
    ...REPORT_PDF_SIGNATURE_DEFAULTS,
    ...DEFAULT_MONTHLY_REPORT_COVER,
  };
}

function isReportRole(value: unknown): value is MonthlyReportRole {
  return (
    value === "BUILDING_MANAGER" ||
    value === "CONCIERGE" ||
    value === "CARETAKER"
  );
}

export function settingsResponseToForm(
  data: MonthlyReportSettingsResponse | null | undefined,
): MonthlyReportPdfOptions {
  if (!data || data.configured === false) {
    return emptyMonthlyReportSettingsForm();
  }
  const defaults = emptyMonthlyReportSettingsForm();
  return {
    reportRole: isReportRole(data.reportRole)
      ? data.reportRole
      : defaults.reportRole,
    preparedBy: String(data.preparedBy ?? defaults.preparedBy),
    companyWebsite: String(data.companyWebsite ?? defaults.companyWebsite),
    buildingManager: String(data.buildingManager ?? defaults.buildingManager),
    operationsSupervisor: String(
      data.operationsSupervisor ?? defaults.operationsSupervisor,
    ),
    operationsManager: String(
      data.operationsManager ?? defaults.operationsManager,
    ),
    generalManager: String(data.generalManager ?? defaults.generalManager),
    director: String(data.director ?? defaults.director),
  };
}

/** Multipart body for POST/PUT /reporting/monthly/settings */
export async function buildMonthlyReportSettingsFormData(
  options: MonthlyReportPdfOptions,
  opts?: {
    companyLogo?: PickedFile | null;
    removeLogo?: boolean;
  },
): Promise<FormData> {
  const fd = new FormData();
  const role = options.reportRole || DEFAULT_MONTHLY_REPORT_COVER.reportRole;
  fd.append("reportRole", role);
  fd.append("preparedBy", options.preparedBy.trim());

  const companyWebsite =
    options.companyWebsite.trim() ||
    DEFAULT_MONTHLY_REPORT_COVER.companyWebsite;
  fd.append("companyWebsite", companyWebsite);

  for (const field of MONTHLY_REPORT_SIGNATURE_FIELDS) {
    fd.append(field.key, options[field.key].trim());
  }

  if (opts?.removeLogo) {
    fd.append("removeLogo", "true");
  }
  if (opts?.companyLogo?.uri && opts.companyLogo.isLocal) {
    const part = await toTaskAttachmentPart(opts.companyLogo);
    fd.append("companyLogo", part as unknown as Blob);
  }

  return fd;
}
