import FormSheetModal from "@/src/components/domain/FormSheetModal";
import AppButton from "@/src/components/ui/AppButton";
import AppIcon from "@/src/components/ui/AppIcon";
import AppInput from "@/src/components/ui/AppInput";
import DatePickerField from "@/src/components/ui/DatePickerField";
import {
  formatSpecialDateSummary,
  sanitizeTimeWindows,
  timeWindowsPairError,
} from "@/src/helper/amenityScheduleUtils";
import TimeWindowsEditor from "@/src/screens/private/AmenitySchedule/TimeWindowsEditor";
import {
  AmenityRuleSpecialDate,
  AmenityRuleSpecialDateRequest,
} from "@/src/types/amenitySchedule.types";
import { useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";

const emptyDraft = (): AmenityRuleSpecialDateRequest => ({
  date: "",
  isAllowed: false,
  timeWindows: [],
  reason: "",
});

export default function SpecialDatesSection({
  dates,
  disabled,
  canEdit,
  onSave,
  onDelete,
  saving,
}: {
  dates: AmenityRuleSpecialDate[];
  disabled?: boolean;
  canEdit: boolean;
  onSave: (
    payload: AmenityRuleSpecialDateRequest,
    specialDateId?: number,
  ) => void;
  onDelete: (specialDateId: number) => void;
  saving?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<AmenityRuleSpecialDateRequest>(emptyDraft);
  const [formError, setFormError] = useState("");

  const openCreate = () => {
    setEditingId(null);
    setDraft(emptyDraft());
    setFormError("");
    setOpen(true);
  };

  const openEdit = (row: AmenityRuleSpecialDate) => {
    setEditingId(row.id);
    setDraft({
      date: row.date,
      isAllowed: row.isAllowed,
      timeWindows: row.timeWindows.map((w) => ({ ...w })),
      reason: row.reason ?? "",
    });
    setFormError("");
    setOpen(true);
  };

  const handleSave = () => {
    if (!draft.date) {
      setFormError("Choose a date.");
      return;
    }
    if (draft.isAllowed) {
      const err = timeWindowsPairError(draft.timeWindows, "this special date");
      if (err) {
        setFormError(err);
        return;
      }
    }
    setFormError("");
    const closed = !draft.isAllowed;
    onSave(
      {
        date: draft.date,
        isAllowed: !closed,
        timeWindows: closed ? [] : sanitizeTimeWindows(draft.timeWindows),
        reason: draft.reason?.trim() || null,
      },
      editingId ?? undefined,
    );
    setOpen(false);
  };

  return (
    <View>
      <View className="flex-row items-start justify-between gap-3 mb-3">
        <Text className="flex-1 text-sm text-textSecondary">
          Special dates always override the weekly schedule.
        </Text>
        {canEdit ? (
          <AppButton
            size="sm"
            fullWidth={false}
            onPress={openCreate}
            disabled={disabled}
            leftIcon="add"
          >
            Add
          </AppButton>
        ) : null}
      </View>

      {dates.length === 0 ? (
        <View className="rounded-xl border border-dashed border-slate-300 px-4 py-6">
          <Text className="text-sm text-textSecondary text-center">
            No special dates yet. Example: Christmas closed, Boxing Day
            10:00–14:00.
          </Text>
        </View>
      ) : (
        <View className="overflow-hidden rounded-xl border border-slate-200">
          {dates.map((row, index) => (
            <View
              key={row.id}
              className={`flex-row items-center gap-3 px-3 py-3 ${
                index > 0 ? "border-t border-slate-100" : ""
              }`}
            >
              <View className="flex-1 min-w-0">
                <Text className="text-sm font-semibold text-textPrimary">
                  {row.date}
                </Text>
                <Text className="text-xs text-textSecondary mt-0.5">
                  {formatSpecialDateSummary(row)}
                  {row.reason ? ` · ${row.reason}` : ""}
                </Text>
              </View>
              {canEdit ? (
                <View className="flex-row gap-2">
                  <Pressable
                    onPress={() => openEdit(row)}
                    disabled={disabled}
                    className="h-9 w-9 items-center justify-center rounded-full bg-slate-100"
                  >
                    <AppIcon name="create-outline" size={16} color="#453956" />
                  </Pressable>
                  <Pressable
                    onPress={() => onDelete(row.id)}
                    disabled={disabled}
                    className="h-9 w-9 items-center justify-center rounded-full bg-red-50"
                  >
                    <AppIcon name="trash-outline" size={16} color="#EF4444" />
                  </Pressable>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      )}

      <FormSheetModal
        visible={open}
        title={editingId ? "Edit special date" : "Add special date"}
        submitLabel="Save"
        loading={saving}
        submitDisabled={!draft.date || !!saving}
        onClose={() => setOpen(false)}
        onSubmit={handleSave}
      >
        <Text className="text-xs font-semibold text-textSecondary mb-2">
          Date
        </Text>
        <DatePickerField
          value={draft.date || undefined}
          onChange={(date) => setDraft((prev) => ({ ...prev, date }))}
          placeholder="Select date"
          clearable
        />

        <View className="flex-row items-center justify-between mt-4 mb-2">
          <Text className="text-sm font-medium text-textPrimary">
            Closed all day
          </Text>
          <Switch
            value={!draft.isAllowed}
            disabled={!!saving}
            onValueChange={(closed) =>
              setDraft((prev) => ({
                ...prev,
                isAllowed: !closed,
                timeWindows: closed ? [] : prev.timeWindows,
              }))
            }
          />
        </View>

        {draft.isAllowed ? (
          <View className="mt-2">
            <Text className="text-xs font-semibold text-textSecondary mb-2">
              Time windows
            </Text>
            <TimeWindowsEditor
              windows={draft.timeWindows}
              onChange={(timeWindows) =>
                setDraft((prev) => ({ ...prev, timeWindows }))
              }
            />
          </View>
        ) : null}

        <View className="mt-3">
          <AppInput
            label="Reason (optional)"
            value={draft.reason ?? ""}
            onChangeText={(reason) => setDraft((prev) => ({ ...prev, reason }))}
            placeholder="Christmas"
          />
        </View>
        {formError ? (
          <Text className="text-sm text-red-600 mt-2">{formError}</Text>
        ) : null}
      </FormSheetModal>
    </View>
  );
}
