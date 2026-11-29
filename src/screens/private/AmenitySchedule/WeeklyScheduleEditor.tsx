import TimeWindowsEditor from "@/src/screens/private/AmenitySchedule/TimeWindowsEditor";
import {
  AmenityRuleDay,
  WEEK_DAYS,
} from "@/src/types/amenitySchedule.types";
import { Switch, Text, View } from "react-native";

export default function WeeklyScheduleEditor({
  days,
  onChange,
  disabled,
}: {
  days: AmenityRuleDay[];
  onChange: (days: AmenityRuleDay[]) => void;
  disabled?: boolean;
}) {
  const update = (
    key: AmenityRuleDay["dayOfWeek"],
    patch: Partial<AmenityRuleDay>,
  ) => {
    onChange(
      days.map((day) => (day.dayOfWeek === key ? { ...day, ...patch } : day)),
    );
  };

  return (
    <View className="gap-2">
      {WEEK_DAYS.map(({ key, label }) => {
        const day = days.find((row) => row.dayOfWeek === key) ?? {
          dayOfWeek: key,
          isAllowed: false,
          timeWindows: [],
        };
        return (
          <View
            key={key}
            className="rounded-xl border border-slate-200 bg-white px-3 py-3"
          >
            <View className="flex-row items-start justify-between gap-3">
              <Text className="text-sm font-semibold text-textPrimary flex-1 pr-2">
                {label}
              </Text>
              <View className="flex-row items-center gap-2">
                <Text className="text-xs text-textSecondary">Allowed</Text>
                <Switch
                  value={day.isAllowed}
                  disabled={disabled}
                  onValueChange={(checked) =>
                    update(key, {
                      isAllowed: checked,
                      timeWindows: checked ? day.timeWindows : [],
                    })
                  }
                />
              </View>
            </View>
            <View className="mt-2">
              {day.isAllowed ? (
                <TimeWindowsEditor
                  windows={day.timeWindows}
                  disabled={disabled}
                  onChange={(timeWindows) => update(key, { timeWindows })}
                />
              ) : (
                <Text className="text-xs text-textSecondary">Closed</Text>
              )}
            </View>
          </View>
        );
      })}
      <Text className="text-[11px] text-textSecondary leading-4">
        Leave with no time windows for all day (typical for Guest Suite). Add
        multiple windows for split hours. Bookings must fit inside a single
        window.
      </Text>
    </View>
  );
}
