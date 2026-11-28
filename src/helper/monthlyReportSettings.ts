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
  MONTHLY_REPORT_SOCIAL_FIELDS,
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
    facebookUrl: String(data.facebookUrl ?? defaults.facebookUrl),
    instagramUrl: String(data.instagramUrl ?? defaults.instagramUrl),
    linkedinUrl: String(data.linkedinUrl ?? defaults.linkedinUrl),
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
  buildingId: number,
  opts?: {
    companyLogo?: PickedFile | null;
    removeLogo?: boolean;
  },
): Promise<FormData> {
  const fd = new FormData();
  fd.append("buildingId", String(buildingId));
  const role = options.reportRole || DEFAULT_MONTHLY_REPORT_COVER.reportRole;
  fd.append("reportRole", role);
  fd.append("preparedBy", options.preparedBy.trim());

  const companyWebsite =
    options.companyWebsite.trim() ||
    DEFAULT_MONTHLY_REPORT_COVER.companyWebsite;
  fd.append("companyWebsite", companyWebsite);

  // Always send social URLs. Blank keeps the cover icon with no link.
  // The server stores https:// in front when the value has no http:// or https://.
  for (const field of MONTHLY_REPORT_SOCIAL_FIELDS) {
    fd.append(field.key, options[field.key].trim());
  }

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
