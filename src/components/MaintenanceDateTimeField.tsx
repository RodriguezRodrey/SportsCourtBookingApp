import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import { useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

type MaintenanceDateTimeFieldProps = {
  mode: "date" | "time";
  label: string;
  value: string;
  onChange: (value: string) => void;
  timeOptions?: string[];
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function getPickerValue(value: string, mode: "date" | "time"): Date {
  const now = new Date();

  if (mode === "date" && DATE_PATTERN.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(year, month - 1, day, 12);

    if (
      date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
    ) {
      return date;
    }
  }

  if (mode === "time" && TIME_PATTERN.test(value)) {
    const [hours, minutes] = value.split(":").map(Number);
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hours,
      minutes,
    );
  }

  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    12,
  );
}

function formatPickerValue(
  date: Date,
  mode: "date" | "time",
): string {
  if (mode === "time") {
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return `${hours}:${minutes}`;
  }

  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function MaintenanceDateTimeField({
  mode,
  label,
  value,
  onChange,
  timeOptions,
}: MaintenanceDateTimeFieldProps) {
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const pickerValue = getPickerValue(value, mode);
  const placeholder = `Select ${label.toLowerCase()}`;
  const timeValues = timeOptions ?? Array.from({ length: 48 }, (_, index) =>
    `${String(Math.floor(index / 2)).padStart(2, "0")}:${String((index % 2) * 30).padStart(2, "0")}`,
  );
  const timeChoices = timeValues.map((timeValue) => {
    const [hour, minute] = timeValue.split(":").map(Number);
    const displayHour = hour % 12 || 12;
    const period = hour < 12 ? "AM" : "PM";
    return { value: timeValue, label: `${displayHour}:${String(minute).padStart(2, "0")} ${period}` };
  });
  const displayValue = mode === "time" && TIME_PATTERN.test(value)
    ? timeChoices.find((choice) => choice.value === value)?.label ?? value
    : value;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={value ? `${label}: ${displayValue}` : placeholder}
        onPress={() => setIsPickerVisible(true)}
        style={({ pressed }) => [
          styles.field,
          pressed && styles.buttonPressed,
        ]}
      >
        <Text style={[styles.fieldText, !value && styles.placeholder]}>
          {displayValue || placeholder}
        </Text>
      </Pressable>

      {mode === "time" ? (
        <Modal
          visible={isPickerVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setIsPickerVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.pickerCard}>
              <Text style={styles.pickerTitle}>{label}</Text>
              <ScrollView style={styles.timeList}>
                <View style={styles.timeGrid}>
                  {timeChoices.map((choice) => (
                    <Pressable
                      key={choice.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: choice.value === value }}
                      onPress={() => {
                        onChange(choice.value);
                        setIsPickerVisible(false);
                      }}
                      style={[styles.timeOption, choice.value === value && styles.timeOptionActive]}
                    >
                      <Text style={[styles.timeOptionText, choice.value === value && styles.timeOptionTextActive]}>
                        {choice.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {timeChoices.length === 0 ? (
                  <Text style={styles.emptyTimes}>
                    No available times for this date.
                  </Text>
                ) : null}
              </ScrollView>
              <Pressable accessibilityRole="button" onPress={() => setIsPickerVisible(false)} style={styles.doneButton}>
                <Text style={styles.doneButtonText}>Close</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      ) : null}

      {mode === "date" && Platform.OS === "android" && isPickerVisible ? (
        <DateTimePicker
          value={pickerValue}
          mode={mode}
          presentation="dialog"
          display="default"
          accentColor="#059669"
          onValueChange={(_, selectedValue) => {
            onChange(formatPickerValue(selectedValue, mode));
            setIsPickerVisible(false);
          }}
          onDismiss={() => setIsPickerVisible(false)}
        />
      ) : null}

      {mode === "date" && Platform.OS === "ios" ? (
        <Modal
          visible={isPickerVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setIsPickerVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.pickerCard}>
              <DateTimePicker
                value={pickerValue}
                mode={mode}
                display="inline"
                accentColor="#059669"
                onValueChange={(_, selectedValue) => {
                  onChange(formatPickerValue(selectedValue, mode));
                }}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => setIsPickerVisible(false)}
                style={styles.doneButton}
              >
                <Text style={styles.doneButtonText}>Done</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 9,
    backgroundColor: "#FFFFFF",
  },
  fieldText: {
    color: "#0F172A",
    fontSize: 14,
  },
  placeholder: {
    color: "#64748B",
  },
  buttonPressed: {
    opacity: 0.7,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
  },
  pickerCard: {
    width: "100%",
    maxWidth: 400,
    padding: 12,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    gap: 12,
  },
  pickerTitle: {
    color: "#0F172A",
    fontSize: 17,
    fontWeight: "700",
  },
  timeList: {
    maxHeight: 360,
  },
  emptyTimes: {
    paddingVertical: 16,
    color: "#64748B",
    textAlign: "center",
  },
  timeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  timeOption: {
    width: "48%",
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
  },
  timeOptionActive: {
    borderColor: "#059669",
    backgroundColor: "#ECFDF5",
  },
  timeOptionText: {
    color: "#334155",
    fontSize: 14,
    fontWeight: "600",
  },
  timeOptionTextActive: {
    color: "#047857",
  },
  doneButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    backgroundColor: "#059669",
  },
  doneButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
