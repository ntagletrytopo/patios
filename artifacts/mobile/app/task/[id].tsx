import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import * as Location from "expo-location";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import { tasksApi, evidenceApi, activityApi } from "@/lib/api";
import { StatusChip } from "@/components/StatusChip";
import { ActivityItem } from "@/components/ActivityItem";

type Tab = "overview" | "evidence" | "activity";

export default function TaskDetailScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [submitModal, setSubmitModal] = useState(false);
  const [obsText, setObsText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  const taskQ = useQuery({ queryKey: ["task", id], queryFn: () => tasksApi.get(id) });
  const evidenceQ = useQuery({
    queryKey: ["evidence", "task", id],
    queryFn: () => evidenceApi.list({ taskId: id }),
    enabled: activeTab === "evidence",
  });
  const activityQ = useQuery({
    queryKey: ["activity", "task", id],
    queryFn: () => activityApi.list({ taskId: id }),
    enabled: activeTab === "activity",
  });

  const task = taskQ.data;
  const canEdit = isAdmin || task?.responsableId === user?.id;
  const canSubmitReview = canEdit && ["en_progreso", "rechazada"].includes(task?.status ?? "");

  const handleSubmitReview = async () => {
    setSubmitting(true);
    try {
      await tasksApi.submitReview(id, obsText || undefined);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSubmitModal(false);
      setObsText("");
      qc.invalidateQueries({ queryKey: ["task", id] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!canEdit) return;
    try {
      await tasksApi.update(id, { status: newStatus as any });
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      qc.invalidateQueries({ queryKey: ["task", id] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["tasks", "patio", task?.patioId] });
    } catch (err: any) {
      Alert.alert("Error", err.message);
    }
  };

  const handleStartTask = async () => {
    if (!canEdit) return;
    let coords: { lat: number; lng: number } | undefined;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      }
    } catch {
      // Location unavailable — proceed without it
    }
    try {
      await tasksApi.startTask(id, coords);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      qc.invalidateQueries({ queryKey: ["task", id] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["tasks", "patio", task?.patioId] });
    } catch (err: any) {
      Alert.alert("Error", err.message);
    }
  };

  const handleCameraEvidence = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") { Alert.alert("Permiso requerido"); return; }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7, base64: true });
    if (result.canceled || !result.assets[0].base64) return;
    setUploadingEvidence(true);
    try {
      await evidenceApi.upload({ imageBase64: result.assets[0].base64, taskId: id });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qc.invalidateQueries({ queryKey: ["evidence", "task", id] });
    } catch (err: any) { Alert.alert("Error", err.message); }
    finally { setUploadingEvidence(false); }
  };

  const handlePickEvidence = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") { Alert.alert("Permiso requerido"); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.7, base64: true });
    if (result.canceled || !result.assets[0].base64) return;
    setUploadingEvidence(true);
    try {
      await evidenceApi.upload({ imageBase64: result.assets[0].base64, taskId: id });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qc.invalidateQueries({ queryKey: ["evidence", "task", id] });
    } catch (err: any) { Alert.alert("Error", err.message); }
    finally { setUploadingEvidence(false); }
  };

  const TABS: { id: Tab; label: string; icon: string }[] = [
    { id: "overview", label: "Detalle", icon: "information-circle-outline" },
    { id: "evidence", label: "Evidencias", icon: "camera-outline" },
    { id: "activity", label: "Actividad", icon: "time-outline" },
  ];

  if (taskQ.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: C.background }]}>
        <ActivityIndicator color={C.accent} size="large" />
      </View>
    );
  }

  if (!task) return null;

  const isOverdue = task.fechaCompromiso && new Date(task.fechaCompromiso) < new Date() && !["completada", "aprobada"].includes(task.status);

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      {/* Top Bar */}
      <View style={[styles.topBar, { paddingTop: isWeb ? 12 : insets.top + 8, backgroundColor: C.navy }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.topBarTitle} numberOfLines={1}>{task.nombre}</Text>
          {task.patioCodigo && (
            <Text style={styles.topBarSub}>{task.patioCodigo}</Text>
          )}
        </View>
        {isAdmin && (
          <TouchableOpacity
            onPress={() => router.push({ pathname: "/task/edit", params: { id: task.id } })}
            style={styles.editBtn}
          >
            <Ionicons name="pencil-outline" size={20} color="rgba(255,255,255,0.8)" />
          </TouchableOpacity>
        )}
      </View>

      {/* Status Banner */}
      <View style={[styles.statusBanner, { backgroundColor: C.backgroundSecondary }]}>
        <View style={styles.statusBannerLeft}>
          <StatusChip type="task" value={task.status} />
          <StatusChip type="priority" value={task.prioridad} />
          {isOverdue && (
            <View style={[styles.overdueBadge, { backgroundColor: C.errorBg }]}>
              <Ionicons name="time-outline" size={13} color={C.error} />
              <Text style={[styles.overdueText, { color: C.error }]}>Vencida</Text>
            </View>
          )}
        </View>
      </View>

      {/* Tab Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.tabBar, { borderBottomColor: C.border, backgroundColor: "#FFFFFF" }]}
        contentContainerStyle={styles.tabBarContent}
      >
        {TABS.map(t => (
          <Pressable
            key={t.id}
            onPress={() => setActiveTab(t.id)}
            style={[styles.tab, activeTab === t.id && [styles.tabActive, { borderBottomColor: C.accent }]]}
          >
            <Ionicons name={t.icon as any} size={16} color={activeTab === t.id ? C.accent : C.textMuted} />
            <Text style={[styles.tabLabel, { color: activeTab === t.id ? C.accent : C.textMuted }]}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ padding: 16, paddingBottom: isWeb ? 34 : insets.bottom + 30 }}
        showsVerticalScrollIndicator={false}
      >
        {/* OVERVIEW */}
        {activeTab === "overview" && (
          <View style={styles.overview}>
            <View style={[styles.infoCard, { backgroundColor: "#FFFFFF" }]}>
              <InfoRow icon="cube-outline" label="Patio" value={task.patioNombre ?? task.patioCodigo ?? "—"} />
              {task.responsableNombre && <InfoRow icon="person-outline" label="Responsable" value={task.responsableNombre} />}
              {task.fechaCompromiso && (
                <InfoRow
                  icon="calendar-outline"
                  label="Fecha Compromiso"
                  value={new Date(task.fechaCompromiso).toLocaleDateString("es-CL")}
                  valueColor={isOverdue ? Colors.light.error : undefined}
                />
              )}
              <InfoRow icon="time-outline" label="Creada" value={new Date(task.createdAt).toLocaleDateString("es-CL")} />
              <InfoRow icon="refresh-outline" label="Actualizada" value={new Date(task.updatedAt).toLocaleDateString("es-CL")} />
            </View>

            {task.descripcion && (
              <View style={[styles.descCard, { backgroundColor: "#FFFFFF", borderColor: C.border }]}>
                <Text style={[styles.descLabel, { color: C.textSecondary }]}>Descripción</Text>
                <Text style={[styles.descText, { color: C.text }]}>{task.descripcion}</Text>
              </View>
            )}

            {task.observaciones && (
              <View style={[styles.obsCard, { backgroundColor: C.warningBg }]}>
                <Ionicons name="information-circle-outline" size={16} color={C.warning} />
                <Text style={[styles.obsText, { color: C.text }]}>{task.observaciones}</Text>
              </View>
            )}

            {/* Quick status actions for terreno */}
            {canEdit && task.status === "pendiente" && (
              <TouchableOpacity
                onPress={handleStartTask}
                style={[styles.actionBtn, { backgroundColor: C.navy }]}
              >
                <Ionicons name="play-outline" size={18} color="#FFFFFF" />
                <Text style={[styles.actionBtnText, { color: "#FFFFFF" }]}>Iniciar Tarea</Text>
              </TouchableOpacity>
            )}

            {canSubmitReview && (
              <TouchableOpacity
                onPress={() => setSubmitModal(true)}
                style={[styles.actionBtn, { backgroundColor: C.accent }]}
              >
                <Ionicons name="send-outline" size={18} color="#FFFFFF" />
                <Text style={[styles.actionBtnText, { color: "#FFFFFF" }]}>Enviar a Revisión</Text>
              </TouchableOpacity>
            )}

            {canEdit && task.status === "bloqueada" && (
              <TouchableOpacity
                onPress={handleStartTask}
                style={[styles.actionBtn, { backgroundColor: C.warning }]}
              >
                <Ionicons name="lock-open-outline" size={18} color="#FFFFFF" />
                <Text style={[styles.actionBtnText, { color: "#FFFFFF" }]}>Desbloquear</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* EVIDENCE */}
        {activeTab === "evidence" && (
          <View style={styles.evidenceContainer}>
            {canEdit && (
              <View style={styles.evidenceActions}>
                <TouchableOpacity onPress={handleCameraEvidence} disabled={uploadingEvidence} style={[styles.evidenceBtn, { backgroundColor: C.navy }]}>
                  {uploadingEvidence ? <ActivityIndicator size="small" color="#FFF" /> : <>
                    <Ionicons name="camera-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.evidenceBtnText}>Tomar Foto</Text>
                  </>}
                </TouchableOpacity>
                <TouchableOpacity onPress={handlePickEvidence} disabled={uploadingEvidence} style={[styles.evidenceBtn, { backgroundColor: C.backgroundSecondary }]}>
                  <Ionicons name="images-outline" size={18} color={C.textSecondary} />
                  <Text style={[styles.evidenceBtnText, { color: C.textSecondary }]}>Galería</Text>
                </TouchableOpacity>
              </View>
            )}
            {evidenceQ.isLoading ? <ActivityIndicator color={C.accent} /> :
              (evidenceQ.data ?? []).length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Ionicons name="camera-outline" size={40} color={C.textMuted} />
                  <Text style={[styles.emptyText, { color: C.textMuted }]}>Sin evidencias</Text>
                </View>
              ) : (
                <View style={styles.evidenceGrid}>
                  {(evidenceQ.data ?? []).map(ev => (
                    <View key={ev.id} style={[styles.evidenceThumb, { backgroundColor: C.backgroundSecondary }]}>
                      <Image source={{ uri: ev.url }} style={styles.evidenceImg} resizeMode="cover" />
                      {ev.comentario && <Text style={[styles.evidenceCaption, { color: C.textSecondary }]} numberOfLines={2}>{ev.comentario}</Text>}
                      <Text style={[styles.evidenceTime, { color: C.textMuted }]}>{new Date(ev.createdAt).toLocaleDateString("es-CL")}</Text>
                    </View>
                  ))}
                </View>
              )}
          </View>
        )}

        {/* ACTIVITY */}
        {activeTab === "activity" && (
          <View style={[styles.infoCard, { backgroundColor: "#FFFFFF" }]}>
            {activityQ.isLoading ? <ActivityIndicator color={C.accent} /> :
              (activityQ.data ?? []).length === 0 ? (
                <Text style={[styles.emptyText, { color: C.textMuted, textAlign: "center", padding: 16 }]}>Sin actividad</Text>
              ) : (
                (activityQ.data ?? []).map((item, i) => (
                  <View key={item.id}>
                    <ActivityItem item={item} />
                    {i < (activityQ.data?.length ?? 0) - 1 && <View style={[styles.divider, { backgroundColor: C.border }]} />}
                  </View>
                ))
              )}
          </View>
        )}
      </ScrollView>

      {/* Submit Review Modal */}
      <Modal visible={submitModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: "#FFFFFF" }]}>
            <Text style={[styles.modalTitle, { color: Colors.light.text }]}>Enviar a Revisión</Text>
            <Text style={[styles.modalDesc, { color: Colors.light.textSecondary }]}>
              La tarea será enviada al administrador para su aprobación.
            </Text>
            <TextInput
              style={[styles.obsInput, { borderColor: Colors.light.border, color: Colors.light.text }]}
              value={obsText}
              onChangeText={setObsText}
              placeholder="Observaciones (opcional)"
              placeholderTextColor={Colors.light.textMuted}
              multiline
              numberOfLines={3}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setSubmitModal(false)} style={[styles.modalBtn, { backgroundColor: Colors.light.backgroundSecondary }]}>
                <Text style={[styles.modalBtnText, { color: Colors.light.text }]}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSubmitReview} disabled={submitting} style={[styles.modalBtn, { backgroundColor: Colors.light.accent, flex: 1 }]}>
                {submitting ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>Enviar</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function InfoRow({ icon, label, value, valueColor }: { icon: string; label: string; value: string; valueColor?: string }) {
  const C = Colors.light;
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoRowLeft}>
        <Ionicons name={icon as any} size={16} color={C.textMuted} />
        <Text style={[styles.infoLabel, { color: C.textSecondary }]}>{label}</Text>
      </View>
      <Text style={[styles.infoValue, { color: valueColor ?? C.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  topBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
  backBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  topBarTitle: { color: "#FFFFFF", fontSize: 16, fontFamily: "Inter_700Bold" },
  topBarSub: { color: "rgba(255,255,255,0.6)", fontSize: 12, fontFamily: "Inter_400Regular" },
  editBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  statusBanner: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10 },
  statusBannerLeft: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  overdueBadge: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 5 },
  overdueText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  tabBar: { borderBottomWidth: 1, flexGrow: 0 },
  tabBarContent: { paddingHorizontal: 12 },
  tab: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabActive: {},
  tabLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  content: { flex: 1 },
  overview: { gap: 14 },
  infoCard: { borderRadius: 12, padding: 4, borderWidth: 1, borderColor: "#E9ECEF" },
  infoRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12 },
  infoRowLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  infoLabel: { fontSize: 13, fontFamily: "Inter_400Regular" },
  infoValue: { fontSize: 13, fontFamily: "Inter_600SemiBold", maxWidth: "55%" },
  descCard: { borderRadius: 12, padding: 16, gap: 6, borderWidth: 1 },
  descLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.5 },
  descText: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  obsCard: { flexDirection: "row", gap: 10, padding: 14, borderRadius: 12 },
  obsText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  actionBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, padding: 16, borderRadius: 12 },
  actionBtnText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  evidenceContainer: { gap: 16 },
  evidenceActions: { flexDirection: "row", gap: 12 },
  evidenceBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 14, borderRadius: 12 },
  evidenceBtnText: { color: "#FFFFFF", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  evidenceGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  evidenceThumb: { width: "47%", borderRadius: 10, overflow: "hidden" },
  evidenceImg: { width: "100%", height: 120 },
  evidenceCaption: { fontSize: 11, fontFamily: "Inter_400Regular", padding: 8, paddingBottom: 4 },
  evidenceTime: { fontSize: 10, fontFamily: "Inter_400Regular", paddingHorizontal: 8, paddingBottom: 8 },
  emptyContainer: { alignItems: "center", justifyContent: "center", padding: 40, gap: 12 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  divider: { height: 1 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, gap: 14 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  modalDesc: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20 },
  obsInput: { borderWidth: 1.5, borderRadius: 10, padding: 12, fontSize: 14, fontFamily: "Inter_400Regular", minHeight: 80, textAlignVertical: "top" },
  modalActions: { flexDirection: "row", gap: 12 },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  modalBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
