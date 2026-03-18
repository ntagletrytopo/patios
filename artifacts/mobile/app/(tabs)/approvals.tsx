import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { approvalsApi, type Approval, type ApprovalStatus } from "@/lib/api";

function ApprovalCard({ item, onDecide }: { item: Approval; onDecide: (id: string, decision: ApprovalStatus) => void }) {
  const C = Colors.light;
  const [showObs, setShowObs] = useState(false);
  const [obs, setObs] = useState("");
  const [pendingDecision, setPendingDecision] = useState<ApprovalStatus | null>(null);

  const handleDecide = (decision: ApprovalStatus) => {
    if (decision === "rechazado" || decision === "devuelto") {
      setPendingDecision(decision);
      setShowObs(true);
    } else {
      onDecide(item.id, decision);
    }
  };

  const confirmDecision = () => {
    if (pendingDecision) {
      onDecide(item.id, pendingDecision, obs);
      setShowObs(false);
      setObs("");
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: "#FFFFFF" }]}>
      <View style={styles.cardHeader}>
        <View style={[
          styles.typeBadge,
          { backgroundColor: item.targetType === "patio" ? C.infoBg : C.violetBg ?? "#E5DBFF" }
        ]}>
          <Ionicons
            name={item.targetType === "patio" ? "grid-outline" : "checkbox-outline"}
            size={14}
            color={item.targetType === "patio" ? C.info : C.violet ?? "#6741D9"}
          />
          <Text style={[styles.typeText, { color: item.targetType === "patio" ? C.info : C.violet ?? "#6741D9" }]}>
            {item.targetType === "patio" ? "Patio" : "Tarea"}
          </Text>
        </View>
        <Text style={[styles.time, { color: C.textMuted }]}>
          {new Date(item.createdAt).toLocaleDateString("es-CL")}
        </Text>
      </View>

      {item.targetNombre && (
        <Text style={[styles.targetNombre, { color: C.text }]} numberOfLines={2}>
          {item.targetNombre}
        </Text>
      )}

      <View style={styles.meta}>
        <Ionicons name="person-outline" size={13} color={C.textMuted} />
        <Text style={[styles.metaText, { color: C.textSecondary }]}>
          Solicitado por {item.requesterNombre ?? "—"}
        </Text>
      </View>

      {item.observaciones && (
        <View style={[styles.obsBox, { backgroundColor: C.backgroundSecondary }]}>
          <Text style={[styles.obsText, { color: C.textSecondary }]}>{item.observaciones}</Text>
        </View>
      )}

      {item.status === "pendiente" && (
        <View style={styles.actions}>
          <TouchableOpacity
            onPress={() => handleDecide("rechazado")}
            style={[styles.actionBtn, { backgroundColor: C.errorBg }]}
          >
            <Ionicons name="close-outline" size={18} color={C.error} />
            <Text style={[styles.actionText, { color: C.error }]}>Rechazar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleDecide("devuelto")}
            style={[styles.actionBtn, { backgroundColor: C.warningBg }]}
          >
            <Ionicons name="return-down-back-outline" size={18} color={C.warning} />
            <Text style={[styles.actionText, { color: C.warning }]}>Devolver</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleDecide("aprobado")}
            style={[styles.actionBtn, { backgroundColor: C.successBg, flex: 1 }]}
          >
            <Ionicons name="checkmark-outline" size={18} color={C.success} />
            <Text style={[styles.actionText, { color: C.success }]}>Aprobar</Text>
          </TouchableOpacity>
        </View>
      )}

      {item.status !== "pendiente" && (
        <View style={[styles.decidedBadge, {
          backgroundColor: item.status === "aprobado" ? C.successBg : item.status === "rechazado" ? C.errorBg : C.warningBg
        }]}>
          <Ionicons
            name={item.status === "aprobado" ? "checkmark-circle" : item.status === "rechazado" ? "close-circle" : "return-down-back"}
            size={16}
            color={item.status === "aprobado" ? C.success : item.status === "rechazado" ? C.error : C.warning}
          />
          <Text style={[styles.decidedText, {
            color: item.status === "aprobado" ? C.success : item.status === "rechazado" ? C.error : C.warning
          }]}>
            {item.status === "aprobado" ? "Aprobado" : item.status === "rechazado" ? "Rechazado" : "Devuelto"} por {item.reviewerNombre ?? "Admin"}
          </Text>
        </View>
      )}

      <Modal visible={showObs} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: "#FFFFFF" }]}>
            <Text style={[styles.modalTitle, { color: C.text }]}>
              {pendingDecision === "rechazado" ? "Rechazar" : "Devolver con observaciones"}
            </Text>
            <TextInput
              style={[styles.obsInput, { borderColor: C.border, color: C.text }]}
              value={obs}
              onChangeText={setObs}
              placeholder="Observaciones (opcional)"
              placeholderTextColor={C.textMuted}
              multiline
              numberOfLines={3}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowObs(false)} style={[styles.modalBtn, { backgroundColor: C.backgroundSecondary }]}>
                <Text style={[styles.modalBtnText, { color: C.text }]}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={confirmDecision} style={[styles.modalBtn, {
                backgroundColor: pendingDecision === "rechazado" ? C.error : C.warning, flex: 1
              }]}>
                <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export default function ApprovalsScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"pendiente" | "all">("pendiente");

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["approvals", filter],
    queryFn: () => approvalsApi.list(filter === "pendiente" ? "pendiente" : undefined),
  });

  const handleDecide = async (id: string, decision: ApprovalStatus, obs?: string) => {
    try {
      await approvalsApi.decide(id, decision, obs);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qc.invalidateQueries({ queryKey: ["approvals"] });
      qc.invalidateQueries({ queryKey: ["patios"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err: any) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const topPad = isWeb ? 67 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.title, { color: C.text }]}>Bandeja Revisión</Text>
        {(data?.filter(a => a.status === "pendiente").length ?? 0) > 0 && (
          <View style={[styles.badge, { backgroundColor: C.accent }]}>
            <Text style={styles.badgeText}>
              {data?.filter(a => a.status === "pendiente").length}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.toggleRow}>
        <Pressable
          onPress={() => setFilter("pendiente")}
          style={[styles.toggleBtn, filter === "pendiente" && { backgroundColor: C.navy }]}
        >
          <Text style={[styles.toggleText, { color: filter === "pendiente" ? "#FFFFFF" : C.textSecondary }]}>
            Pendientes
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setFilter("all")}
          style={[styles.toggleBtn, filter === "all" && { backgroundColor: C.navy }]}
        >
          <Text style={[styles.toggleText, { color: filter === "all" ? "#FFFFFF" : C.textSecondary }]}>
            Historial
          </Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.accent} size="large" />
        </View>
      ) : !data?.length ? (
        <View style={styles.center}>
          <Ionicons name="shield-checkmark-outline" size={48} color={C.textMuted} />
          <Text style={[styles.emptyTitle, { color: C.textSecondary }]}>Sin pendientes</Text>
          <Text style={[styles.emptyDesc, { color: C.textMuted }]}>No hay solicitudes de revisión</Text>
        </View>
      ) : (
        <FlatList
          data={data}
          keyExtractor={i => i.id}
          renderItem={({ item }) => <ApprovalCard item={item} onDecide={handleDecide} />}
          onRefresh={refetch}
          refreshing={isFetching}
          contentContainerStyle={{ padding: 16, paddingBottom: isWeb ? 34 : insets.bottom + 90, gap: 12 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  badgeText: { color: "#FFF", fontSize: 12, fontFamily: "Inter_700Bold" },
  toggleRow: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E9ECEF",
    backgroundColor: "#F1F3F5",
  },
  toggleBtn: { flex: 1, paddingVertical: 8, alignItems: "center", borderRadius: 8 },
  toggleText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  card: {
    borderRadius: 12,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: "#E9ECEF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  typeBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  typeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  time: { fontSize: 12, fontFamily: "Inter_400Regular" },
  targetNombre: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  meta: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  obsBox: { padding: 10, borderRadius: 8 },
  obsText: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 16 },
  actions: { flexDirection: "row", gap: 8 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 10, borderRadius: 8 },
  actionText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  decidedBadge: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10, borderRadius: 8 },
  decidedText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  emptyDesc: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, gap: 16 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  obsInput: { borderWidth: 1.5, borderRadius: 10, padding: 12, fontSize: 14, fontFamily: "Inter_400Regular", minHeight: 80, textAlignVertical: "top" },
  modalActions: { flexDirection: "row", gap: 12 },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: "center" },
  modalBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
