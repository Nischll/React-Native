import { useGetAmenityByBuilding } from "@/src/api/amenity.api";
import {
  useAddAmenityRuleSpecialDate,
  useDeleteAmenityRuleSpecialDate,
  useDisableAmenityRule,
  useGetAmenityRule,
  useUpdateAmenityRuleSpecialDate,
  useUpsertAmenityRule,
} from "@/src/api/amenitySchedule.api";
import { useGetBuildingById } from "@/src/api/building.api";
import PageHeader from "@/src/components/layout/PageHeader";
import AppButton from "@/src/components/ui/AppButton";
import AppIcon from "@/src/components/ui/AppIcon";
import AppInput from "@/src/components/ui/AppInput";
import Card from "@/src/components/ui/Card";
import SelectField from "@/src/components/ui/SelectField";
import {
  daysForPayload,
  extractAmenityRule,
  isGuestSuiteAmenity,
  weekDayPairError,
} from "@/src/helper/amenityScheduleUtils";
import { useAuth } from "@/src/providers/AuthProvider";
import SpecialDatesSection from "@/src/screens/private/AmenitySchedule/SpecialDatesSection";
import WeeklyScheduleEditor from "@/src/screens/private/AmenitySchedule/WeeklyScheduleEditor";
import {
  AmenityRuleDay,
  AmenityRuleSpecialDateRequest,
} from "@/src/types/amenitySchedule.types";
import { showToast } from "@/src/utils/toast";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";

function buildingShortName(label?: string | null): string {
  if (!label?.trim()) return "No building selected";
  return label.split("(")[0]?.trim() || label.trim();
}

export default function AmenitySchedule() {
  const queryClient = useQueryClient();
  const {
    buildingId,
    selectedBuilding,
    openBuildingSelectDialog,
    user,
  } = useAuth();
  const canSwitchBuilding = (user?.buildingList?.length ?? 0) > 1;

  const { data: buildingData, isLoading: buildingLoading } = useGetBuildingById(
    buildingId ?? undefined,
    buildingId != null,
  );
  const { data: amenitiesByBuilding, isLoading: amenitiesByBuildingLoading } =
    useGetAmenityByBuilding(buildingId ?? undefined, buildingId != null);

  const amenities = useMemo(() => {
    const fromBuilding = [...(buildingData?.data?.amenities ?? [])];
    const fromApi = [...(amenitiesByBuilding?.data ?? [])];
    const list = fromBuilding.length > 0 ? fromBuilding : fromApi;
    list.sort(
      (a, b) =>
        (a.id ?? 0) - (b.id ?? 0) ||
        String(a.name ?? "").localeCompare(String(b.name ?? "")),
    );
    return list;
  }, [buildingData?.data, amenitiesByBuilding?.data]);

  const amenitiesLoading = buildingLoading || amenitiesByBuildingLoading;
  const [amenityId, setAmenityId] = useState<number | null>(null);
  const [days, setDays] = useState<AmenityRuleDay[]>([]);
  const [maxAllowedDays, setMaxAllowedDays] = useState("");
  const [ruleId, setRuleId] = useState<number | null>(null);

  const selectedAmenity = amenities.find((amenity) => amenity.id === amenityId);
  const guestSuite = isGuestSuiteAmenity(selectedAmenity?.name);
  const canEdit = amenities.length > 0;

  const { data: ruleResponse, isLoading: ruleLoading } = useGetAmenityRule(
    buildingId ?? undefined,
    amenityId ?? undefined,
    buildingId != null && amenityId != null,
  );

  const upsertRule = useUpsertAmenityRule();
  const addSpecial = useAddAmenityRuleSpecialDate();
  const updateSpecial = useUpdateAmenityRuleSpecialDate();
  const deleteSpecial = useDeleteAmenityRuleSpecialDate();
  const disableRule = useDisableAmenityRule();

  const lastSyncedKey = useRef("");

  const invalidateRules = () =>
    queryClient.invalidateQueries({ queryKey: ["/amenity-rules"] });

  useEffect(() => {
    if (amenities.length === 0) {
      setAmenityId(null);
      return;
    }
    setAmenityId((prev) =>
      prev != null && amenities.some((amenity) => amenity.id === prev)
        ? prev
        : (amenities[0]?.id ?? null),
    );
  }, [amenities]);

  useEffect(() => {
    lastSyncedKey.current = "";
  }, [buildingId, amenityId]);

  useEffect(() => {
    if (buildingId == null || amenityId == null) return;
    if (ruleResponse == null) return;
    const rule = extractAmenityRule(ruleResponse.data, buildingId, amenityId);
    if (rule.amenityId !== amenityId) return;
    const key = `${buildingId}-${amenityId}`;
    if (lastSyncedKey.current === key) {
      if (rule.id != null) setRuleId(rule.id);
      return;
    }
    lastSyncedKey.current = key;
    setRuleId(rule.id);
    setDays(rule.days);
    setMaxAllowedDays(
      rule.maxAllowedDays != null && Number.isFinite(rule.maxAllowedDays)
        ? String(rule.maxAllowedDays)
        : "",
    );
  }, [ruleResponse, buildingId, amenityId]);

  const specialDates = useMemo(() => {
    if (buildingId == null || amenityId == null) return [];
    return (
      extractAmenityRule(ruleResponse?.data, buildingId, amenityId)
        .specialDates ?? []
    );
  }, [ruleResponse?.data, buildingId, amenityId]);

  const amenityOptions = amenities.map((amenity) => ({
    label: amenity.name,
    value: String(amenity.id),
  }));

  const saveWeekly = (after?: (savedId: number | null) => void) => {
    if (buildingId == null || amenityId == null) return;
    const pairError = weekDayPairError(days);
    if (pairError) {
      showToast("error", pairError);
      return;
    }
    upsertRule.mutate(
      {
        buildingId,
        amenityId,
        maxAllowedDays: (() => {
          if (!guestSuite) return null;
          const raw = maxAllowedDays.trim();
          if (!raw) return null;
          const parsed = Number(raw);
          return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
        })(),
        active: true,
        days: daysForPayload(days),
      },
      {
        onSuccess: (response) => {
          const saved = extractAmenityRule(
            response.data?.data ?? response.data,
            buildingId,
            amenityId,
          );
          if (saved.id) setRuleId(saved.id);
          void invalidateRules();
          after?.(saved.id);
        },
      },
    );
  };

  const saveSpecialDate = (
    payload: AmenityRuleSpecialDateRequest,
    specialDateId?: number,
  ) => {
    const postOrPut = (id: number) => {
      if (specialDateId) {
        updateSpecial.mutate(
          {
            ...payload,
            pathVars: { ruleId: id, specialDateId },
          },
          { onSuccess: () => void invalidateRules() },
        );
        return;
      }
      addSpecial.mutate(
        { ...payload, pathVars: { ruleId: id } },
        { onSuccess: () => void invalidateRules() },
      );
    };

    if (ruleId) {
      postOrPut(ruleId);
      return;
    }

    saveWeekly((savedId) => {
      if (!savedId) {
        showToast(
          "error",
          "The weekly schedule must be saved before adding special dates.",
        );
        return;
      }
      postOrPut(savedId);
    });
  };

  if (buildingId == null) {
    return (
      <View className="flex-1 px-4 pt-2">
        <PageHeader
          showBackButton
          icon="calendar"
          title="Amenity Schedule"
          subtitle="Weekly hours and special dates for amenities."
        />
        <Card className="p-5 mt-2">
          <Text className="text-sm text-textSecondary text-center">
            Select a building to configure amenity hours.
          </Text>
          <View className="mt-4">
            <AppButton onPress={openBuildingSelectDialog}>
              Choose building
            </AppButton>
          </View>
        </Card>
      </View>
    );
  }

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 40 }}
      enableOnAndroid
      extraScrollHeight={80}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <PageHeader
        showBackButton
        icon="calendar"
        title="Amenity Schedule"
        subtitle="One weekly schedule per building amenity. Special dates override weekly hours."
      />

      <Card className="px-4 py-3 mb-3">
        <View className="flex-row items-center gap-3">
          <View className="h-8 w-8 items-center justify-center rounded-lg bg-slate-100">
            <AppIcon name="business-outline" size={16} color="#64748B" />
          </View>
          <View className="flex-1 min-w-0">
            <Text className="text-[11px] font-medium uppercase tracking-wider text-textSecondary">
              Building
            </Text>
            <Text
              className="text-sm font-semibold text-textPrimary"
              numberOfLines={1}
            >
              {buildingShortName(
                buildingData?.data?.name || selectedBuilding?.label,
              )}
            </Text>
          </View>
          {canSwitchBuilding ? (
            <AppButton
              variant="outline"
              size="sm"
              fullWidth={false}
              onPress={openBuildingSelectDialog}
            >
              Switch
            </AppButton>
          ) : null}
        </View>
      </Card>

      <Card className="p-4 mb-3">
        <Text className="text-base font-semibold text-textPrimary mb-1">
          Building and amenity
        </Text>
        <Text className="text-xs text-textSecondary mb-3">
          Choose which amenity schedule to edit.
        </Text>
        <SelectField
          label="Amenity"
          value={amenityId != null ? String(amenityId) : ""}
          onChange={(value) => setAmenityId(Number(value))}
          options={amenityOptions}
          placeholder={amenitiesLoading ? "Loading…" : "Select amenity"}
          mode="inline"
        />
        {guestSuite ? (
          <View className="mt-3">
            <AppInput
              label="Maximum allowed days"
              value={maxAllowedDays}
              onChangeText={setMaxAllowedDays}
              placeholder="Optional"
              keyboardType="number-pad"
            />
          </View>
        ) : null}
      </Card>

      <Card className="p-4 mb-3">
        <Text className="text-base font-semibold text-textPrimary mb-1">
          Weekly hours
        </Text>
        <Text className="text-xs text-textSecondary mb-3">
          Monday–Sunday allowed hours. Unchecked days are closed.
        </Text>
        {ruleLoading && amenityId != null ? (
          <View className="py-8 items-center">
            <ActivityIndicator />
            <Text className="text-sm text-textSecondary mt-2">
              Loading schedule…
            </Text>
          </View>
        ) : amenityId == null ? (
          <Text className="text-sm text-textSecondary">
            Choose an amenity to edit hours.
          </Text>
        ) : (
          <WeeklyScheduleEditor days={days} onChange={setDays} />
        )}
        {amenityId != null ? (
          <View className="mt-4 gap-2">
            <AppButton
              onPress={() => saveWeekly()}
              loading={upsertRule.isPending}
              disabled={!canEdit}
            >
              Save weekly schedule
            </AppButton>
            {ruleId ? (
              <AppButton
                variant="outline"
                loading={disableRule.isPending}
                disabled={!canEdit}
                onPress={() =>
                  disableRule.mutate(
                    { pathVars: { id: ruleId } },
                    {
                      onSuccess: () => {
                        setRuleId(null);
                        void invalidateRules();
                      },
                    },
                  )
                }
              >
                Disable schedule
              </AppButton>
            ) : null}
          </View>
        ) : null}
      </Card>

      <Card className="p-4 mb-3">
        <Text className="text-base font-semibold text-textPrimary mb-1">
          Special dates
        </Text>
        <Text className="text-xs text-textSecondary mb-3">
          {ruleId
            ? "Overrides for holidays and exceptions."
            : "Save the weekly schedule first, then add special dates."}
        </Text>
        <SpecialDatesSection
          dates={specialDates}
          canEdit={canEdit}
          disabled={
            addSpecial.isPending ||
            updateSpecial.isPending ||
            deleteSpecial.isPending
          }
          saving={
            addSpecial.isPending ||
            updateSpecial.isPending ||
            upsertRule.isPending
          }
          onSave={saveSpecialDate}
          onDelete={(specialDateId) => {
            if (!ruleId) return;
            deleteSpecial.mutate(
              { pathVars: { ruleId, specialDateId } },
              { onSuccess: () => void invalidateRules() },
            );
          }}
        />
      </Card>
    </KeyboardAwareScrollView>
  );
}
