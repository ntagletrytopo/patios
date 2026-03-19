import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Colors from "@/constants/colors";
import type { Patio } from "@/lib/api";
import { ProgressBar } from "./ProgressBar";
import { StatusChip } from "./StatusChip";

interface PatioCardProps {
  patio: Patio;
  onPress: () => void;
  isAdmin?: boolean;
}

export function PatioCard({ patio, onPress, isAdmin }: PatioCardProps) {
  const C = Colors.light;
  const isDeleted = !!patio.deletedAt;
  const progress = patio.totalTareas > 0 ? patio.tareasCompletadas / patio.totalTareas : 0;

  const isDelayed =
    !isDeleted &&
    patio.fechaPlanificada &&
    new Date(patio.fechaPlanificada) < new Date() &&
    !["entregado", "cerrado"].includes(patio.status);

  return (
    <TouchableOpacity
      onPress={isDeleted ? undefined : onPress}
      style={[styles.card, isDeleted && styles.cardDeleted]}
      activeOpacity={isDeleted ? 1 : 0.75}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={[styles.codigo, { color: isDeleted ? C.textMuted : C.accent }]}>{patio.codigo}</Text>
          {isDelayed && (
            <View style={[styles.delayBadge, { backgroundColor: C.errorBg }]}>
              <Ionicons name="warning-outline" size={11} color={C.error} />
              <Text style={[styles.delayText, { color: C.error }]}>Atrasado</Text>
            </View>
          )}
        </View>
        {isDeleted ? (
          <View style={[styles.deletedChip]}>
            <Ionicons name="trash-outline" size={12} color="#DC2626" />
            <Text style={styles.deletedChipText}>Eliminado</Text>
          </View>
        ) : (
          <StatusChip type="patio" value={patio.status} size="sm" />
        )}
      </View>

      <Text
        style={[styles.nombre, { color: isDeleted ? C.textMuted : C.text }]}
        numberOfLines={2}
      >
        {patio.nombre}
      </Text>

      <View style={styles.meta}>
        <View style={styles.metaItem}>
          <Ionicons name="layers-outline" size={13} color={C.textMuted} />
          <Text style={[styles.metaText, { color: C.textSecondary }]}>{patio.fase || "—"}</Text>
        </View>
        <View style={styles.metaDot} />
        <View style={styles.metaItem}>
          <Ionicons name="git-branch-outline" size={13} color={C.textMuted} />
          <Text style={[styles.metaText, { color: C.textSecondary }]}>{patio.banco || "—"}</Text>
        </View>
        {patio.responsableNombre && (
          <>
            <View style={styles.metaDot} />
            <View style={styles.metaItem}>
              <Ionicons name="person-outline" size={13} color={C.textMuted} />
              <Text style={[styles.metaText, { color: C.textSecondary }]} numberOfLines={1}>
                {patio.responsableNombre.split(" ")[0]}
              </Text>
            </View>
          </>
        )}
      </View>

      {!isDeleted && (
        <View style={styles.footer}>
          <View style={styles.progressSection}>
            <View style={styles.progressHeader}>
              <Text style={[styles.progressLabel, { color: C.textMuted }]}>
                Tareas {patio.tareasCompletadas}/{patio.totalTareas}
              </Text>
              <Text style={[styles.progressPct, { color: C.textSecondary }]}>
                {Math.round(progress * 100)}%
              </Text>
            </View>
            <ProgressBar progress={progress} color={C.accent} />
          </View>
          <View style={[styles.checklistBadge, { backgroundColor: C.backgroundSecondary }]}>
            <Ionicons name="checkmark-circle-outline" size={14} color={C.textMuted} />
            <Text style={[styles.checklistText, { color: C.textSecondary }]}>
              {Math.round(patio.checklistProgress * 100)}%
            </Text>
          </View>
        </View>
      )}

      {isAdmin && (
        <View style={[styles.creatorRow, isDeleted && { marginTop: 8 }]}>
          <Ionicons name="person-circle-outline" size={13} color={C.textMuted} />
          <Text style={[styles.creatorText, { color: C.textMuted }]}>
            {patio.createdByNombre ? `Creado por ${patio.createdByNombre}` : "Creador desconocido"}
            {" · "}
            {new Date(patio.createdAt).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" })}
          </Text>
        </View>
      )}

      {isAdmin && isDeleted && patio.deletedAt && (
        <View style={styles.deletedRow}>
          <Ionicons name="time-outline" size={13} color="#DC2626" />
          <Text style={styles.deletedRowText}>
            Eliminado el {new Date(patio.deletedAt).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" })}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  cardDeleted: {
    opacity: 0.65,
    borderColor: "#FECACA",
    borderStyle: "dashed",
    backgroundColor: "#FFF5F5",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  codigo: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  delayBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  delayText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
  },
  deletedChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    backgroundColor: "#FEE2E2",
  },
  deletedChipText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: "#DC2626",
  },
  nombre: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 8,
    lineHeight: 20,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    flexWrap: "wrap",
    gap: 4,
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
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: "#CED4DA",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  progressSection: {
    flex: 1,
    gap: 4,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  progressLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  progressPct: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  checklistBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  checklistText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  creatorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  creatorText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  deletedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
  },
  deletedRowText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: "#DC2626",
  },
});
