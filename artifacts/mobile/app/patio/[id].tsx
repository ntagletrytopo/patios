import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import React, { useLayoutEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import {
  checklistApi,
  evidenceApi,
  patiosApi,
  tasksApi,
  activityApi,
  type ChecklistResult,
} from "@/lib/api";
import { StatusChip } from "@/components/StatusChip";
import { ProgressBar } from "@/components/ProgressBar";
import { TaskCard } from "@/components/TaskCard";
import { ActivityItem } from "@/components/ActivityItem";

const CHECKLIST_RESULTS: { label: string; value: ChecklistResult; icon: string }[] = [
  { label: "Cumple", value: "cumple", icon: "checkmark-circle" },
  { label: "No Cumple", value: "no_cumple", icon: "close-circle" },
  { label: "No Aplica", value: "no_aplica", icon: "remove-circle" },
  { label: "Pendiente", value: "pendiente", icon: "time" },
];

function ChecklistRow({ item, patioId, canEdit }: { item: any; patioId: string; canEdit: boolean }) {
  const C = Colors.light;
  const qc = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [updating, setUpdating] = useState(false);

  const colorFor = (r: ChecklistResult) => ({
    cumple: C.success, no_cumple: C.error, no_aplica: C.textMuted, pendiente: C.warning,
  }[r] ?? C.textMuted);

  const handleSelect = async (resultado: ChecklistResult) => {
    if (!canEdit) return;
    setUpdating(true);
    try {
      await checklistApi.update(patioId, item.id, { resultado });
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      qc.invalidateQueries({ queryKey: ["checklist", patioId] });
      qc.invalidateQueries({ queryKey: ["patio", patioId] });
      qc.invalidateQueries({ queryKey: ["patios"] });
    } finally {
      setUpdating(false);
      setExpanded(false);
    }
  };

  return (
    <View style={styles.checklistItem}>
      <Pressable onPress={() => canEdit && setExpanded(!expanded)} style={styles.checklistRow}>
        <View style={styles.checklistLeft}>
          <View style={[styles.ordenBadge, { backgroundColor: C.backgroundSecondary }]}>
            <Text style={[styles.ordenText, { color: C.textMuted }]}>{item.orden}</Text>
          </View>
          <View style={styles.checklistContent}>
            <Text style={[styles.checklistNombre, { color: C.text }]}>{item.nombre}</Text>
            {item.descripcion && (
              <Text style={[styles.checklistDesc, { color: C.textMuted }]}>{item.descripcion}</Text>
            )}
          </View>
        </View>
        {updating ? (
          <ActivityIndicator size="small" color={C.accent} />
        ) : (
          <View style={[styles.checklistStatus, { borderColor: colorFor(item.resultado) + "40" }]}>
            <Ionicons
              name={CHECKLIST_RESULTS.find(r => r.value === item.resultado)?.icon as any ?? "time"}
              size={18}
              color={colorFor(item.resultado)}
            />
          </View>
        )}
      </Pressable>
      {expanded && canEdit && (
        <View style={[styles.resultPicker, { borderColor: C.border }]}>
          {CHECKLIST_RESULTS.map(r => (
            <TouchableOpacity
              key={r.value}
              onPress={() => handleSelect(r.value)}
              style={[
                styles.resultOption,
                item.resultado === r.value && { backgroundColor: colorFor(r.value) + "15" },
              ]}
            >
              <Ionicons name={r.icon as any} size={16} color={colorFor(r.value)} />
              <Text style={[styles.resultLabel, { color: colorFor(r.value) }]}>{r.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

type Tab = "overview" | "checklist" | "tasks" | "planificacion" | "evidence" | "activity";

export default function PatioDetailScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const qc = useQueryClient();
  const navigation = useNavigation();

  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [submitModal, setSubmitModal] = useState(false);
  const [obsText, setObsText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [reordering, setReordering] = useState(false);

  const patioQ = useQuery({ queryKey: ["patio", id], queryFn: () => patiosApi.get(id) });
  const checklistQ = useQuery({
    queryKey: ["checklist", id],
    queryFn: () => checklistApi.get(id),
    enabled: activeTab === "checklist",
  });
  const tasksQ = useQuery({
    queryKey: ["tasks", "patio", id],
    queryFn: () => tasksApi.list({ patioId: id }),
    enabled: activeTab === "tasks" || activeTab === "planificacion",
  });
  const evidenceQ = useQuery({
    queryKey: ["evidence", "patio", id],
    queryFn: () => evidenceApi.list({ patioId: id }),
    enabled: activeTab === "evidence",
  });
  const activityQ = useQuery({
    queryKey: ["activity", "patio", id],
    queryFn: () => activityApi.list({ patioId: id }),
    enabled: activeTab === "activity",
  });

  const patio = patioQ.data;

  useLayoutEffect(() => {
    navigation.setOptions({ title: patio?.codigo ?? "Patio", headerShown: false });
  }, [patio]);

  const canEdit = isAdmin || patio?.responsableId === user?.id;
  const canSubmitReview = canEdit && ["en_ejecucion", "observado"].includes(patio?.status ?? "");

  const handleSubmitReview = async () => {
    setSubmitting(true);
    try {
      await patiosApi.submitReview(id, obsText || undefined);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSubmitModal(false);
      setObsText("");
      qc.invalidateQueries({ queryKey: ["patio", id] });
      qc.invalidateQueries({ queryKey: ["patios"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePickEvidence = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permiso requerido", "Se necesita acceso a fotos para subir evidencia");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      base64: true,
    });
    if (result.canceled || !result.assets[0].base64) return;

    setUploadingEvidence(true);
    try {
      await evidenceApi.upload({
        imageBase64: result.assets[0].base64,
        patioId: id,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qc.invalidateQueries({ queryKey: ["evidence", "patio", id] });
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleCameraEvidence = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permiso requerido", "Se necesita acceso a cámara");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      base64: true,
    });
    if (result.canceled || !result.assets[0].base64) return;

    setUploadingEvidence(true);
    try {
      await evidenceApi.upload({ imageBase64: result.assets[0].base64, patioId: id });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qc.invalidateQueries({ queryKey: ["evidence", "patio", id] });
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleMoveTask = async (taskId: string, direction: "up" | "down") => {
    const tasks = [...(tasksQ.data ?? [])].sort((a, b) => a.orden - b.orden);
    const idx = tasks.findIndex(t => t.id === taskId);
    if (idx < 0) return;
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= tasks.length) return;
    const newOrder = [...tasks];
    [newOrder[idx], newOrder[swapIdx]] = [newOrder[swapIdx], newOrder[idx]];
    setReordering(true);
    try {
      await tasksApi.reorder(newOrder.map(t => t.id));
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      qc.invalidateQueries({ queryKey: ["tasks", "patio", id] });
    } catch {
    } finally {
      setReordering(false);
    }
  };

  const TABS: { id: Tab; label: string; icon: string }[] = [
    { id: "overview", label: "Resumen", icon: "information-circle-outline" },
    { id: "checklist", label: "Checklist", icon: "checkbox-outline" },
    { id: "tasks", label: "Tareas", icon: "list-outline" },
    { id: "planificacion", label: "Plan", icon: "bar-chart-outline" },
    { id: "evidence", label: "Evidencias", icon: "camera-outline" },
    { id: "activity", label: "Actividad", icon: "time-outline" },
  ];

  if (patioQ.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: C.background }]}>
        <ActivityIndicator color={C.accent} size="large" />
      </View>
    );
  }

  if (!patio) return null;

  const progress = patio.totalTareas > 0 ? patio.tareasCompletadas / patio.totalTareas : 0;

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      {/* Top Bar */}
      <View style={[styles.topBar, { paddingTop: isWeb ? 12 : insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.topBarCenter}>
          <Text style={styles.topBarCode}>{patio.codigo}</Text>
          <StatusChip type="patio" value={patio.status} size="sm" />
        </View>
        {isAdmin && (
          <TouchableOpacity
            onPress={() => router.push({ pathname: "/patio/edit", params: { id: patio.id } })}
            style={styles.editBtn}
          >
            <Ionicons name="pencil-outline" size={20} color="rgba(255,255,255,0.8)" />
          </TouchableOpacity>
        )}
      </View>

      {/* Hero Card */}
      <View style={[styles.heroCard, { backgroundColor: C.primary }]}>
        <Text style={styles.heroName} numberOfLines={2}>{patio.nombre}</Text>
        <View style={styles.heroMeta}>
          <View style={styles.heroMetaItem}>
            <Ionicons name="layers-outline" size={14} color="rgba(255,255,255,0.6)" />
            <Text style={styles.heroMetaText}>{patio.fase}</Text>
          </View>
          <View style={styles.heroMetaDot} />
          <View style={styles.heroMetaItem}>
            <Ionicons name="git-branch-outline" size={14} color="rgba(255,255,255,0.6)" />
            <Text style={styles.heroMetaText}>{patio.banco}</Text>
          </View>
          {patio.responsableNombre && (
            <>
              <View style={styles.heroMetaDot} />
              <View style={styles.heroMetaItem}>
                <Ionicons name="person-outline" size={14} color="rgba(255,255,255,0.6)" />
                <Text style={styles.heroMetaText}>{patio.responsableNombre}</Text>
              </View>
            </>
          )}
        </View>
        <View style={styles.heroProgress}>
          <View style={styles.heroProgressHeader}>
            <Text style={styles.heroProgressLabel}>Progreso Tareas</Text>
            <Text style={styles.heroProgressPct}>{Math.round(progress * 100)}%</Text>
          </View>
          <ProgressBar progress={progress} color={C.accent} backgroundColor="rgba(255,255,255,0.2)" />
        </View>
      </View>

      {/* Tab Bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.tabBar, { borderBottomColor: C.border }]}
        contentContainerStyle={styles.tabBarContent}
      >
        {TABS.map(t => (
          <Pressable
            key={t.id}
            onPress={() => setActiveTab(t.id)}
            style={[
              styles.tab,
              activeTab === t.id && [styles.tabActive, { borderBottomColor: C.accent }],
            ]}
          >
            <Ionicons name={t.icon as any} size={16} color={activeTab === t.id ? C.accent : C.textMuted} />
            <Text style={[styles.tabLabel, { color: activeTab === t.id ? C.accent : C.textMuted }]}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Tab Content */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={{ padding: 16, paddingBottom: isWeb ? 34 : insets.bottom + 30 }}
        showsVerticalScrollIndicator={false}
      >
        {/* OVERVIEW */}
        {activeTab === "overview" && (
          <View style={styles.overview}>
            <View style={[styles.infoCard, { backgroundColor: "#FFFFFF" }]}>
              <InfoRow icon="barcode-outline" label="Código" value={patio.codigo} />
              <InfoRow icon="layers-outline" label="Fase" value={patio.fase} />
              <InfoRow icon="git-branch-outline" label="Banco" value={patio.banco} />
              {patio.poligono && <InfoRow icon="map-outline" label="Polígono" value={patio.poligono} />}
              {patio.fechaPlanificada && (
                <InfoRow
                  icon="calendar-outline"
                  label="Fecha Planificada"
                  value={new Date(patio.fechaPlanificada).toLocaleDateString("es-CL")}
                />
              )}
              {patio.fechaReal && (
                <InfoRow
                  icon="checkmark-circle-outline"
                  label="Fecha Real"
                  value={new Date(patio.fechaReal).toLocaleDateString("es-CL")}
                />
              )}
              {patio.responsableNombre && (
                <InfoRow icon="person-outline" label="Responsable" value={patio.responsableNombre} />
              )}
            </View>

            <View style={styles.statsGrid}>
              <View style={[styles.statBox, { backgroundColor: "#FFFFFF" }]}>
                <Text style={[styles.statVal, { color: C.text }]}>{patio.tareasCompletadas}/{patio.totalTareas}</Text>
                <Text style={[styles.statLbl, { color: C.textMuted }]}>Tareas</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: "#FFFFFF" }]}>
                <Text style={[styles.statVal, { color: C.text }]}>{Math.round(patio.checklistProgress * 100)}%</Text>
                <Text style={[styles.statLbl, { color: C.textMuted }]}>Checklist</Text>
              </View>
            </View>

            {patio.observaciones && (
              <View style={[styles.obsCard, { backgroundColor: C.warningBg }]}>
                <Ionicons name="information-circle-outline" size={16} color={C.warning} />
                <Text style={[styles.obsText, { color: C.text }]}>{patio.observaciones}</Text>
              </View>
            )}

            {canSubmitReview && (
              <TouchableOpacity
                onPress={() => setSubmitModal(true)}
                style={[styles.submitBtn, { backgroundColor: C.accent }]}
              >
                <Ionicons name="send-outline" size={18} color="#FFFFFF" />
                <Text style={styles.submitBtnText}>Enviar a Revisión</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* CHECKLIST */}
        {activeTab === "checklist" && (
          <View style={styles.checklistContainer}>
            {checklistQ.isLoading ? (
              <ActivityIndicator color={C.accent} />
            ) : (
              <View style={[styles.infoCard, { backgroundColor: "#FFFFFF" }]}>
                {(checklistQ.data ?? []).map((item, i) => (
                  <View key={item.id}>
                    <ChecklistRow item={item} patioId={id} canEdit={canEdit} />
                    {i < (checklistQ.data?.length ?? 0) - 1 && (
                      <View style={[styles.divider, { backgroundColor: C.border }]} />
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* TASKS */}
        {activeTab === "tasks" && (
          <View style={styles.tasksList}>
            {isAdmin && (
              <TouchableOpacity
                onPress={() => router.push({ pathname: "/task/new", params: { patioId: id } })}
                style={[styles.addTaskBtn, { backgroundColor: C.accent }]}
              >
                <Ionicons name="add" size={18} color="#FFFFFF" />
                <Text style={styles.addTaskBtnText}>Nueva Tarea</Text>
              </TouchableOpacity>
            )}
            {tasksQ.isLoading ? (
              <ActivityIndicator color={C.accent} />
            ) : (tasksQ.data ?? []).length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="list-outline" size={40} color={C.textMuted} />
                <Text style={[styles.emptyText, { color: C.textMuted }]}>Sin tareas asignadas</Text>
              </View>
            ) : (
              (tasksQ.data ?? []).map(t => (
                <TaskCard
                  key={t.id}
                  task={t}
                  onPress={() => router.push({ pathname: "/task/[id]", params: { id: t.id } })}
                />
              ))
            )}
          </View>
        )}

        {/* PLANIFICACIÓN (Gantt) */}
        {activeTab === "planificacion" && (
          <GanttView
            tasks={tasksQ.data ?? []}
            isLoading={tasksQ.isLoading || reordering}
            isAdmin={isAdmin}
            patioId={id}
            onMove={handleMoveTask}
            onAdd={() => router.push({ pathname: "/task/new", params: { patioId: id } })}
          />
        )}

        {/* EVIDENCE */}
        {activeTab === "evidence" && (
          <View style={styles.evidenceContainer}>
            {canEdit && (
              <View style={styles.evidenceActions}>
                <TouchableOpacity
                  onPress={handleCameraEvidence}
                  disabled={uploadingEvidence}
                  style={[styles.evidenceBtn, { backgroundColor: C.navy }]}
                >
                  {uploadingEvidence ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <>
                      <Ionicons name="camera-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.evidenceBtnText}>Tomar Foto</Text>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handlePickEvidence}
                  disabled={uploadingEvidence}
                  style={[styles.evidenceBtn, { backgroundColor: C.backgroundSecondary }]}
                >
                  <Ionicons name="images-outline" size={18} color={C.textSecondary} />
                  <Text style={[styles.evidenceBtnText, { color: C.textSecondary }]}>Galería</Text>
                </TouchableOpacity>
              </View>
            )}
            {evidenceQ.isLoading ? (
              <ActivityIndicator color={C.accent} />
            ) : (evidenceQ.data ?? []).length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="camera-outline" size={40} color={C.textMuted} />
                <Text style={[styles.emptyText, { color: C.textMuted }]}>Sin evidencias</Text>
              </View>
            ) : (
              <View style={styles.evidenceGrid}>
                {(evidenceQ.data ?? []).map(ev => (
                  <View key={ev.id} style={[styles.evidenceThumb, { backgroundColor: C.backgroundSecondary }]}>
                    <Image source={{ uri: ev.url }} style={styles.evidenceImg} resizeMode="cover" />
                    {ev.comentario && (
                      <Text style={[styles.evidenceCaption, { color: C.textSecondary }]} numberOfLines={2}>
                        {ev.comentario}
                      </Text>
                    )}
                    <Text style={[styles.evidenceTime, { color: C.textMuted }]}>
                      {new Date(ev.createdAt).toLocaleDateString("es-CL")}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* ACTIVITY */}
        {activeTab === "activity" && (
          <View style={[styles.infoCard, { backgroundColor: "#FFFFFF" }]}>
            {activityQ.isLoading ? (
              <ActivityIndicator color={C.accent} />
            ) : (activityQ.data ?? []).length === 0 ? (
              <Text style={[styles.emptyText, { color: C.textMuted, textAlign: "center", padding: 16 }]}>
                Sin actividad
              </Text>
            ) : (
              (activityQ.data ?? []).map((item, i) => (
                <View key={item.id}>
                  <ActivityItem item={item} />
                  {i < (activityQ.data?.length ?? 0) - 1 && (
                    <View style={[styles.divider, { backgroundColor: C.border }]} />
                  )}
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
              El patio será enviado al administrador para su revisión y aprobación.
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
              <TouchableOpacity
                onPress={() => setSubmitModal(false)}
                style={[styles.modalBtn, { backgroundColor: Colors.light.backgroundSecondary }]}
              >
                <Text style={[styles.modalBtnText, { color: Colors.light.text }]}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSubmitReview}
                disabled={submitting}
                style={[styles.modalBtn, { backgroundColor: Colors.light.accent, flex: 1 }]}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>Enviar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function GanttView({
  tasks,
  isLoading,
  isAdmin,
  patioId,
  onMove,
  onAdd,
}: {
  tasks: any[];
  isLoading: boolean;
  isAdmin: boolean;
  patioId: string;
  onMove: (id: string, dir: "up" | "down") => void;
  onAdd: () => void;
}) {
  const C = Colors.light;
  const sorted = [...tasks].sort((a, b) => a.orden - b.orden);
  const totalDias = sorted.reduce((s, t) => s + (t.duracionDias ?? 1), 0);
  const maxDur = Math.max(...sorted.map(t => t.duracionDias ?? 1), 1);

  const STATUS_COLORS: Record<string, string> = {
    pendiente: C.info,
    en_progreso: C.warning,
    bloqueada: C.error,
    completada: C.success,
    en_revision: C.violet,
    aprobada: C.success,
    rechazada: C.error,
  };

  if (isLoading) {
    return (
      <View style={{ padding: 32, alignItems: "center" }}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      {/* Header */}
      <View style={[ganttStyles.header, { backgroundColor: C.navy }]}>
        <View style={ganttStyles.headerLeft}>
          <Ionicons name="bar-chart-outline" size={18} color={C.accent} />
          <Text style={ganttStyles.headerTitle}>Secuencia de Tareas</Text>
        </View>
        <View style={ganttStyles.headerRight}>
          <Text style={ganttStyles.headerStat}>{sorted.length} tareas</Text>
          <Text style={[ganttStyles.headerStat, { color: C.accent }]}>{totalDias} días total</Text>
        </View>
      </View>

      {isAdmin && (
        <TouchableOpacity
          onPress={onAdd}
          style={[ganttStyles.addBtn, { backgroundColor: C.accent }]}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={ganttStyles.addBtnText}>Agregar Tarea</Text>
        </TouchableOpacity>
      )}

      {sorted.length === 0 ? (
        <View style={{ alignItems: "center", padding: 40, gap: 10 }}>
          <Ionicons name="bar-chart-outline" size={44} color={C.textMuted} />
          <Text style={{ color: C.textMuted, fontSize: 14, fontFamily: "Inter_400Regular" }}>
            No hay tareas en este patio
          </Text>
        </View>
      ) : (
        <View style={[ganttStyles.card, { borderColor: C.border }]}>
          {sorted.map((task, idx) => {
            const startDay = sorted.slice(0, idx).reduce((s, t) => s + (t.duracionDias ?? 1), 0) + 1;
            const endDay = startDay + (task.duracionDias ?? 1) - 1;
            const barFill = Math.max((task.duracionDias ?? 1) / maxDur, 0.06);
            const barColor = STATUS_COLORS[task.status] ?? C.info;

            return (
              <View key={task.id}>
                {idx > 0 && <View style={[ganttStyles.divider, { backgroundColor: C.border }]} />}
                <View style={ganttStyles.row}>
                  {/* Order badge */}
                  <View style={[ganttStyles.badge, { backgroundColor: C.navy }]}>
                    <Text style={ganttStyles.badgeText}>{idx + 1}</Text>
                  </View>

                  {/* Content */}
                  <View style={ganttStyles.content}>
                    <Pressable onPress={() => router.push({ pathname: "/task/[id]", params: { id: task.id } })}>
                      <Text style={[ganttStyles.taskName, { color: C.text }]} numberOfLines={1}>
                        {task.nombre}
                      </Text>
                    </Pressable>
                    <Text style={[ganttStyles.dayRange, { color: C.textMuted }]}>
                      Día {startDay} → {endDay}
                    </Text>

                    {/* Bar */}
                    <View style={[ganttStyles.barTrack, { backgroundColor: C.backgroundSecondary }]}>
                      <View
                        style={[
                          ganttStyles.barFill,
                          { width: `${barFill * 100}%` as any, backgroundColor: barColor + "CC" },
                        ]}
                      />
                      <View style={ganttStyles.barLabel}>
                        <Text style={[ganttStyles.barDur, { color: barColor }]}>
                          {task.duracionDias} {task.duracionDias === 1 ? "día" : "días"}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Reorder controls (admin only) */}
                  {isAdmin && (
                    <View style={ganttStyles.controls}>
                      <TouchableOpacity
                        onPress={() => onMove(task.id, "up")}
                        disabled={idx === 0}
                        style={[ganttStyles.arrowBtn, idx === 0 && { opacity: 0.25 }]}
                      >
                        <Ionicons name="chevron-up" size={18} color={C.textSecondary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => onMove(task.id, "down")}
                        disabled={idx === sorted.length - 1}
                        style={[ganttStyles.arrowBtn, idx === sorted.length - 1 && { opacity: 0.25 }]}
                      >
                        <Ionicons name="chevron-down" size={18} color={C.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const ganttStyles = StyleSheet.create({
  header: { borderRadius: 12, padding: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { color: "#FFFFFF", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  headerRight: { gap: 2, alignItems: "flex-end" },
  headerStat: { color: "rgba(255,255,255,0.7)", fontSize: 12, fontFamily: "Inter_400Regular" },
  addBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 13, borderRadius: 12 },
  addBtnText: { color: "#FFFFFF", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  card: { borderRadius: 12, borderWidth: 1, overflow: "hidden", backgroundColor: "#FFFFFF" },
  divider: { height: 1 },
  row: { flexDirection: "row", alignItems: "center", padding: 12, gap: 10 },
  badge: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  badgeText: { color: "#FFFFFF", fontSize: 12, fontFamily: "Inter_700Bold" },
  content: { flex: 1, gap: 4 },
  taskName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  dayRange: { fontSize: 11, fontFamily: "Inter_400Regular" },
  barTrack: { height: 22, borderRadius: 5, overflow: "hidden", position: "relative", justifyContent: "center" },
  barFill: { position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 5 },
  barLabel: { paddingHorizontal: 6 },
  barDur: { fontSize: 11, fontFamily: "Inter_700Bold" },
  controls: { gap: 2, flexShrink: 0 },
  arrowBtn: { width: 28, height: 28, alignItems: "center", justifyContent: "center", borderRadius: 6 },
});

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  const C = Colors.light;
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoRowLeft}>
        <Ionicons name={icon as any} size={16} color={C.textMuted} />
        <Text style={[styles.infoLabel, { color: C.textSecondary }]}>{label}</Text>
      </View>
      <Text style={[styles.infoValue, { color: C.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: Colors.light.primary,
    gap: 12,
  },
  backBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  topBarCenter: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  topBarCode: { color: "#FFFFFF", fontSize: 16, fontFamily: "Inter_700Bold" },
  editBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  heroCard: { padding: 20, gap: 12 },
  heroName: { color: "#FFFFFF", fontSize: 18, fontFamily: "Inter_700Bold", lineHeight: 24 },
  heroMeta: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  heroMetaItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  heroMetaText: { color: "rgba(255,255,255,0.7)", fontSize: 13, fontFamily: "Inter_400Regular" },
  heroMetaDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.3)" },
  heroProgress: { gap: 6 },
  heroProgressHeader: { flexDirection: "row", justifyContent: "space-between" },
  heroProgressLabel: { color: "rgba(255,255,255,0.7)", fontSize: 12, fontFamily: "Inter_400Regular" },
  heroProgressPct: { color: "#FFFFFF", fontSize: 12, fontFamily: "Inter_700Bold" },
  tabBar: { borderBottomWidth: 1, flexGrow: 0, backgroundColor: "#FFFFFF" },
  tabBarContent: { paddingHorizontal: 12 },
  tab: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabActive: {},
  tabLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  content: { flex: 1 },
  overview: { gap: 16 },
  infoCard: { borderRadius: 12, padding: 4, borderWidth: 1, borderColor: "#E9ECEF" },
  infoRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12 },
  infoRowLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  infoLabel: { fontSize: 13, fontFamily: "Inter_400Regular" },
  infoValue: { fontSize: 13, fontFamily: "Inter_600SemiBold", maxWidth: "55%" },
  statsGrid: { flexDirection: "row", gap: 12 },
  statBox: { flex: 1, padding: 16, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: "#E9ECEF" },
  statVal: { fontSize: 24, fontFamily: "Inter_700Bold" },
  statLbl: { fontSize: 12, fontFamily: "Inter_400Regular" },
  obsCard: { flexDirection: "row", gap: 10, padding: 14, borderRadius: 12 },
  obsText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  submitBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, padding: 16, borderRadius: 12 },
  submitBtnText: { color: "#FFFFFF", fontSize: 15, fontFamily: "Inter_700Bold" },
  checklistContainer: { gap: 8 },
  checklistItem: {},
  checklistRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12 },
  checklistLeft: { flex: 1, flexDirection: "row", alignItems: "flex-start", gap: 10 },
  ordenBadge: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  ordenText: { fontSize: 11, fontFamily: "Inter_700Bold" },
  checklistContent: { flex: 1 },
  checklistNombre: { fontSize: 14, fontFamily: "Inter_500Medium" },
  checklistDesc: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  checklistStatus: { width: 32, height: 32, borderRadius: 8, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  resultPicker: { flexDirection: "row", flexWrap: "wrap", gap: 8, padding: 12, paddingTop: 0, borderTopWidth: 1 },
  resultOption: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  resultLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  tasksList: { gap: 0 },
  addTaskBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 14, borderRadius: 12, marginBottom: 12, marginHorizontal: 16 },
  addTaskBtnText: { color: "#FFFFFF", fontSize: 14, fontFamily: "Inter_600SemiBold" },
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
