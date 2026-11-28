import {
  fetchMonthlyReportSettingsLogo,
  saveMonthlyReportSettings,
  useGetMonthlyReportSettings,
} from "@/src/api/reporting.api";
import PageHeader from "@/src/components/layout/PageHeader";
import AppButton from "@/src/components/ui/AppButton";
import AppInput from "@/src/components/ui/AppInput";
import Card from "@/src/components/ui/Card";
import { FilePicker, PickedFile } from "@/src/components/ui/FilePicker";
import SelectField from "@/src/components/ui/SelectField";
import {
  emptyMonthlyReportSettingsForm,
  settingsResponseToForm,
} from "@/src/helper/monthlyReportSettings";
import {
  MONTHLY_REPORT_ROLE_OPTIONS,
  MONTHLY_REPORT_SIGNATURE_FIELDS,
  MONTHLY_REPORT_SOCIAL_FIELDS,
  monthlyReportRoleLabel,
  validateMonthlyReportLogo,
} from "@/src/helper/reportSignatures";
import { MonthlyReportPdfOptions } from "@/src/types/reporting.types";
import { showToast } from "@/src/utils/toast";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";

function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "response" in error) {
    const data = (error as { response?: { data?: { message?: string } } })
      .response?.data;
    if (data && typeof data.message === "string" && data.message.trim()) {
      return data.message;
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return "Please try again.";
}

export default function ReportSettings() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useGetMonthlyReportSettings(true);
  const settings = data?.data;
  const configured = settings?.configured === true;

  const [draft, setDraft] = useState<MonthlyReportPdfOptions>(
    emptyMonthlyReportSettingsForm,
  );
  const [logoFile, setLogoFile] = useState<PickedFile | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [savedLogoUri, setSavedLogoUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(settingsResponseToForm(settings));
    setLogoFile(null);
    setRemoveLogo(false);
    setLogoError(null);
  }, [settings]);

  useEffect(() => {
    let cancelled = false;
    if (!configured || removeLogo) {
      setSavedLogoUri(null);
      return;
    }
    void (async () => {
      const uri = await fetchMonthlyReportSettingsLogo();
      if (!cancelled) setSavedLogoUri(uri);
    })();
    return () => {
      cancelled = true;
    };
  }, [configured, removeLogo, settings?.companyLogoUrl]);

  const roleLabel = monthlyReportRoleLabel(draft.reportRole);
  const logoValue: PickedFile | null =
    logoFile ??
    (savedLogoUri && !removeLogo
      ? {
          uri: savedLogoUri,
          name: "Company logo",
          mimeType: "image/png",
          isLocal: false,
        }
      : null);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveMonthlyReportSettings(
        draft,
        configured,
        logoFile,
        removeLogo && !logoFile,
      );
      await queryClient.invalidateQueries({
        queryKey: ["/reporting/monthly/settings"],
      });
      setLogoFile(null);
      setRemoveLogo(false);
      showToast(
        "success",
        configured
          ? "Report settings updated. Monthly PDFs will use this setup."
          : "Report settings saved. Monthly PDFs will use this setup.",
      );
    } catch (error) {
      showToast("error", errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 40 }}
      enableOnAndroid
      extraScrollHeight={100}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <PageHeader
        showBackButton
        icon="stats-chart"
        title="Report Settings"
        subtitle="Cover details, logo, and signature names for your monthly PDFs"
      />

      <Card className="p-4 mb-3">
        <Text className="text-base font-semibold text-textPrimary">
          Monthly report setup
        </Text>
        <Text className="text-xs text-textSecondary mt-1">
          {configured
            ? "Saved for your account. PDF downloads only need month and building."
            : "Save once. After that, PDF downloads use this setup automatically."}
        </Text>
      </Card>

      {isLoading ? (
        <View className="py-16 items-center">
          <ActivityIndicator />
          <Text className="text-sm text-textSecondary mt-3">
            Loading report settings…
          </Text>
        </View>
      ) : (
        <>
          <Text className="text-sm font-semibold text-textPrimary mb-2 px-1">
            Cover
          </Text>
          <Card className="p-4 mb-4">
            <SelectField
              label="Report role"
              value={draft.reportRole}
              onChange={(value) =>
                setDraft((prev) => ({
                  ...prev,
                  reportRole: value as MonthlyReportPdfOptions["reportRole"],
                }))
              }
              options={MONTHLY_REPORT_ROLE_OPTIONS}
              placeholder="Select role"
            />
            <Text className="text-[11px] text-textSecondary mt-1 mb-3">
              Shown as the single role line on the cover
            </Text>

            <AppInput
              label="Prepared by"
              value={draft.preparedBy}
              onChangeText={(preparedBy) =>
                setDraft((prev) => ({ ...prev, preparedBy }))
              }
              placeholder={`e.g. ${roleLabel} name`}
            />
            <Text className="text-[11px] text-textSecondary mt-1 mb-3">
              PREPARED BY on page 1 only · blank uses {roleLabel}
            </Text>

            <AppInput
              label="Company website"
              value={draft.companyWebsite}
              onChangeText={(companyWebsite) =>
                setDraft((prev) => ({ ...prev, companyWebsite }))
              }
              placeholder="https://www.alliancemaintenance.ca"
              autoCapitalize="none"
              keyboardType="url"
            />

            <View className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <Text className="text-xs font-semibold text-textPrimary">
                Social links
              </Text>
              <Text className="text-[11px] text-textSecondary mt-1 mb-3">
                Cover icons open these URLs. Leave a field blank to show the
                icon without a link. A value without http:// or https:// is
                saved with https:// in front.
              </Text>
              {MONTHLY_REPORT_SOCIAL_FIELDS.map((field, index) => (
                <View key={field.key} className={index === 0 ? "" : "mt-3"}>
                  <AppInput
                    label={field.label}
                    value={draft[field.key]}
                    onChangeText={(text) =>
                      setDraft((prev) => ({ ...prev, [field.key]: text }))
                    }
                    placeholder={field.placeholder}
                    autoCapitalize="none"
                    keyboardType="url"
                  />
                </View>
              ))}
            </View>

            <View className="mt-3">
              <FilePicker
                accept="images"
                label="Company logo"
                hint="PNG, JPG, WebP, or GIF · max 5MB"
                value={logoValue}
                onChange={async (file) => {
                  if (!file) {
                    setLogoFile(null);
                    setRemoveLogo(true);
                    setLogoError(null);
                    return;
                  }
                  const err = await validateMonthlyReportLogo(file);
                  if (err) {
                    setLogoFile(null);
                    setLogoError(err);
                    return;
                  }
                  setLogoError(null);
                  setRemoveLogo(false);
                  setLogoFile(file);
                }}
              />
              {logoError ? (
                <Text className="text-[11px] text-red-600 mt-1">
                  {logoError}
                </Text>
              ) : null}
            </View>
          </Card>

          <Text className="text-sm font-semibold text-textPrimary mb-2 px-1">
            Signatures
          </Text>
          <Card className="p-4 mb-4">
            {MONTHLY_REPORT_SIGNATURE_FIELDS.map((field, index) => {
              const isRoleLine = field.key === "buildingManager";
              return (
                <View key={field.key} className={index === 0 ? "" : "mt-3"}>
                  <AppInput
                    label={isRoleLine ? roleLabel : field.label}
                    value={draft[field.key]}
                    onChangeText={(text) =>
                      setDraft((prev) => ({ ...prev, [field.key]: text }))
                    }
                  />
                  {isRoleLine ? (
                    <Text className="text-[11px] text-textSecondary mt-1">
                      Leave blank to print an empty signature line.
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </Card>

          <AppButton
            onPress={() => void handleSave()}
            loading={saving}
            disabled={!!logoError}
          >
            {configured ? "Update settings" : "Save settings"}
          </AppButton>
        </>
      )}
    </KeyboardAwareScrollView>
  );
}
