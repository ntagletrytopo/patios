import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Colors from "@/constants/colors";
import type { Task } from "@/lib/api";
import { StatusChip } from "./StatusChip";

interface TaskCardProps {
  task: Task;
  onPress: () => void;
  showPatio?: boolean;
}

export function TaskCard({ task, onPress, showPatio = false }: TaskCardProps) {
  const C = Colors.light;

  const isOverdue =
    task.fechaCompromiso &&
    new Date(task.fechaCompromiso) < new Date() &&
    !["completada", "aprobada"].includes(task.status);

  return (
    <TouchableOpacity onPress={onPress} style={styles.card} activeOpacity={0.75}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <StatusChip type="priority" value={task.prioridad} size="sm" />
          {isOverdue && (
            <View style={[styles.alertBadge, { backgroundColor: C.errorBg }]}>
              <Ionicons name="time-outline" size={11} color={C.error} />
              <Text style={[styles.alertText, { color: C.error }]}>Vencida</Text>
            </View>
          )}
        </View>
        <StatusChip type="task" value={task.status} size="sm" />
      </View>

      <Text style={[styles.nombre, { color: C.text }]} numberOfLines={2}>
        {task.nombre}
      </Text>

      {task.descripcion ? (
        <Text style={[styles.descripcion, { color: C.textSecondary }]} numberOfLines={2}>
          {task.descripcion}
        </Text>
      ) : null}

      <View style={styles.footer}>
        {showPatio && task.patioCodigo && (
          <View style={styles.metaItem}>
            <Ionicons name="grid-outline" size={12} color={C.textMuted} />
            <Text style={[styles.metaText, { color: C.textSecondary }]}>{task.patioCodigo}</Text>
          </View>
        )}
        {task.responsableNombre && (
          <View style={styles.metaItem}>
            <Ionicons name="person-outline" size={12} color={C.textMuted} />
            <Text style={[styles.metaText, { color: C.textSecondary }]}>
              {task.responsableNombre}
            </Text>
          </View>
        )}
        {task.fechaCompromiso && (
          <View style={styles.metaItem}>
            <Ionicons name="calendar-outline" size={12} color={isOverdue ? C.error : C.textMuted} />
            <Text style={[styles.metaText, { color: isOverdue ? C.error : C.textSecondary }]}>
              {new Date(task.fechaCompromiso).toLocaleDateString("es-CL", { day: "2-digit", month: "short" })}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 16,
    marginVertical: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  alertBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  alertText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
  },
  nombre: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 4,
    lineHeight: 20,
  },
  descripcion: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginBottom: 10,
    lineHeight: 16,
  },
  footer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 4,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
});
