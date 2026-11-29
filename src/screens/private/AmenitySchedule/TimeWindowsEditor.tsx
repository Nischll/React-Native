import AppIcon from "@/src/components/ui/AppIcon";
import {
  emptyTimeWindow,
  toHHmm,
} from "@/src/helper/amenityScheduleUtils";
import { AmenityTimeWindow } from "@/src/types/amenitySchedule.types";
import DateTimePicker, {
  DateTimePickerAndroid,
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";

function parseHHmm(value: string | null | undefined): Date {
  const hhmm = toHHmm(value);
  const date = new Date();
  if (!hhmm) {
    date.setHours(9, 0, 0, 0);
    return date;
  }
  const [h, m] = hhmm.split(":").map(Number);
  date.setHours(h, m, 0, 0);
  return date;
}

function formatHHmm(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(
    date.getMinutes(),
  ).padStart(2, "0")}`;
}

function TimeChip({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string | null;
  disabled?: boolean;
  onChange: (next: string | null) => void;
}) {
  const [showIOS, setShowIOS] = useState(false);

  const open = () => {
    if (disabled) return;
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: parseHHmm(value),
        mode: "time",
        is24Hour: true,
        onChange: (event, selected) => {
          if (event.type !== "set" || !selected) return;
          onChange(formatHHmm(selected));
        },
      });
      return;
    }
    setShowIOS(true);
  };

  const onIOSChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (!selected) return;
    onChange(formatHHmm(selected));
  };

  return (
    <View>
      <Pressable
        onPress={open}
        disabled={disabled}
        className="rounded-lg border border-slate-200 bg-white px-2.5 py-2"
      >
        <Text className="text-[10px] text-textSecondary">{label}</Text>
        <Text className="text-sm font-semibold text-textPrimary mt-0.5">
          {toHHmm(value) ?? "—"}
        </Text>
      </Pressable>
      {Platform.OS === "ios" && showIOS ? (
        <View className="mt-2">
          <DateTimePicker
            value={parseHHmm(value)}
            mode="time"
            display="spinner"
            onChange={onIOSChange}
          />
          <Pressable
            onPress={() => setShowIOS(false)}
            className="self-end rounded-lg bg-primary/10 px-3 py-1.5"
          >
            <Text className="text-sm font-semibold text-primary">Done</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export default function TimeWindowsEditor({
  windows,
  onChange,
  disabled,
}: {
  windows: AmenityTimeWindow[];
  onChange: (windows: AmenityTimeWindow[]) => void;
  disabled?: boolean;
}) {
  const updateAt = (index: number, patch: Partial<AmenityTimeWindow>) => {
    onChange(windows.map((w, i) => (i === index ? { ...w, ...patch } : w)));
  };

  return (
    <View className="flex-1 gap-2">
      {windows.length === 0 ? (
        <Text className="text-xs text-textSecondary">All day</Text>
      ) : (
        windows.map((w, index) => (
          <View
            key={index}
            className="flex-row items-end gap-2 rounded-xl border border-slate-100 bg-slate-50 px-2 py-2"
          >
            <View className="flex-1">
              <TimeChip
                label="Start"
                value={w.startTime}
                disabled={disabled}
                onChange={(startTime) => updateAt(index, { startTime })}
              />
            </View>
            <Text className="text-textSecondary mb-3">–</Text>
            <View className="flex-1">
              <TimeChip
                label="End"
                value={w.endTime}
                disabled={disabled}
                onChange={(endTime) => updateAt(index, { endTime })}
              />
            </View>
            {!disabled ? (
              <Pressable
                onPress={() =>
                  onChange(windows.filter((_, i) => i !== index))
                }
                className="mb-1 h-9 w-9 items-center justify-center rounded-full bg-white border border-slate-200"
              >
                <AppIcon name="trash-outline" size={16} color="#EF4444" />
              </Pressable>
            ) : null}
          </View>
        ))
      )}
      {!disabled ? (
        <Pressable
          onPress={() => onChange([...windows, emptyTimeWindow()])}
          className="self-start flex-row items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2"
        >
          <AppIcon name="add" size={16} color="#453956" />
          <Text className="text-sm font-semibold text-primary">Add window</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
