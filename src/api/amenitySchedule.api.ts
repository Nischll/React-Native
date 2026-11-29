import {
  AmenityRule,
  AmenityRuleSpecialDateRequest,
  AmenityRuleUpsertRequest,
} from "../types/amenitySchedule.types";
import { useApiMutation } from "../hooks/api/useApiMutation";
import { useApiQuery } from "../hooks/api/useApiQuery";
import { ApiListResponse } from "./auth.api";

const RULES_PATH = "/amenity-rules";

export const useGetAmenityRule = (
  buildingId?: number,
  amenityId?: number,
  enabled = true,
) =>
  useApiQuery<ApiListResponse<AmenityRule | AmenityRule[]>>(RULES_PATH, {
    enabled: enabled && buildingId != null && amenityId != null,
    retry: 0,
    queryParams:
      buildingId != null && amenityId != null
        ? { buildingId, amenityId }
        : undefined,
  });

export const useUpsertAmenityRule = () =>
  useApiMutation<AmenityRuleUpsertRequest>("put", RULES_PATH);

export const useAddAmenityRuleSpecialDate = () =>
  useApiMutation<
    AmenityRuleSpecialDateRequest,
    unknown,
    { ruleId: number }
  >("post", (pathVars) => `${RULES_PATH}/${pathVars?.ruleId}/special-dates`);

export const useUpdateAmenityRuleSpecialDate = () =>
  useApiMutation<
    AmenityRuleSpecialDateRequest,
    unknown,
    { ruleId: number; specialDateId: number }
  >(
    "put",
    (pathVars) =>
      `${RULES_PATH}/${pathVars?.ruleId}/special-dates/${pathVars?.specialDateId}`,
  );

export const useDeleteAmenityRuleSpecialDate = () =>
  useApiMutation<unknown, unknown, { ruleId: number; specialDateId: number }>(
    "delete",
    (pathVars) =>
      `${RULES_PATH}/${pathVars?.ruleId}/special-dates/${pathVars?.specialDateId}`,
  );

export const useDisableAmenityRule = () =>
  useApiMutation<unknown, unknown, { id: number }>(
    "delete",
    (pathVars) => `${RULES_PATH}/${pathVars?.id}`,
  );
