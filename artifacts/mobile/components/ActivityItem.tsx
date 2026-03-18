import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Colors from "@/constants/colors";
import type { ActivityLog } from "@/lib/api";

const ACTION_ICONS: Record<string, { icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  PATIO_CREATED: { icon: "add-circle-outline", color: "#2F9E44" },
  PATIO_STATUS_CHANGED: { icon: "swap-horizontal-outline", color: "#1971C2" },
  PATIO_SUBMITTED_REVIEW: { icon: "send-outline", color: "#6741D9" },
  PATIO_APROBADO: { icon: "checkmark-circle-outline", color: "#2F9E44" },
  PATIO_RECHAZADO: { icon: "close-circle-outline", color: "#C92A2A" },
  PATIO_DEVUELTO: { icon: "return-down-back-outline", color: "#E67700" },
  TASK_CREATED: { icon: "add-circle-outline", color: "#2F9E44" },
  TASK_STATUS_CHANGED: { icon: "refresh-outline", color: "#1971C2" },
  TASK_SUBMITTED_REVIEW: { icon: "send-outline", color: "#6741D9" },
  TASK_APROBADO: { icon: "checkmark-circle-outline", color: "#2F9E44" },
  TASK_RECHAZADO: { icon: "close-circle-outline", color: "#C92A2A" },
  CHECKLIST_UPDATED: { icon: "checkbox-outline", color: "#E67700" },
  EVIDENCE_UPLOADED: { icon: "camera-outline", color: "#0C8599" },
};

interface ActivityItemProps {
  item: ActivityLog;
}

export function ActivityItem({ item }: ActivityItemProps) {
  const C = Colors.light;
  const iconConfig = ACTION_ICONS[item.accion] ?? { icon: "ellipse-outline" as any, color: "#868E96" };

  const timeAgo = (date: string) => {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    const days = Math.floor(hrs / 24);
    return `${days}d`;
  };

  return (
    <View style={styles.row}>
      <View style={[styles.iconWrap, { backgroundColor: iconConfig.color + "18" }]}>
        <Ionicons name={iconConfig.icon} size={16} color={iconConfig.color} />
      </View>
      <View style={styles.content}>
        <Text style={[styles.desc, { color: C.text }]} numberOfLines={2}>
          {item.descripcion}
        </Text>
        <View style={styles.meta}>
          {item.userNombre && (
            <Text style={[styles.user, { color: C.textMuted }]}>{item.userNombre}</Text>
          )}
          <Text style={[styles.time, { color: C.textMuted }]}>{timeAgo(item.createdAt)}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 10,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  content: {
    flex: 1,
    gap: 2,
  },
  desc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
  meta: {
    flexDirection: "row",
    gap: 8,
  },
  user: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  time: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
});
