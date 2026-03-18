import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { STATUS_PATIO, STATUS_TASK, PRIORITY_TASK, STATUS_CHECKLIST } from "@/constants/colors";
import type { PatioStatus, TaskStatus, TaskPriority, ChecklistResult } from "@/lib/api";

interface StatusChipProps {
  type: "patio" | "task" | "priority" | "checklist";
  value: PatioStatus | TaskStatus | TaskPriority | ChecklistResult;
  size?: "sm" | "md";
}

export function StatusChip({ type, value, size = "md" }: StatusChipProps) {
  let config = { label: value, color: "#495057", bg: "#F1F3F5" };

  if (type === "patio") {
    config = STATUS_PATIO[value as PatioStatus] ?? config;
  } else if (type === "task") {
    config = STATUS_TASK[value as TaskStatus] ?? config;
  } else if (type === "priority") {
    config = PRIORITY_TASK[value as TaskPriority] ?? config;
  } else if (type === "checklist") {
    config = STATUS_CHECKLIST[value as ChecklistResult] ?? config;
  }

  const isSmall = size === "sm";

  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: config.bg },
        isSmall && styles.chipSm,
      ]}
    >
      <Text
        style={[
          styles.label,
          { color: config.color },
          isSmall && styles.labelSm,
        ]}
      >
        {config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  chipSm: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  label: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  labelSm: {
    fontSize: 11,
  },
});
