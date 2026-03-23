import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import React, { useEffect, useLayoutEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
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
  type Patio,
} from "@/lib/api";
import { StatusChip } from "@/components/StatusChip";
import { ProgressBar } from "@/components/ProgressBar";
import { TaskCard } from "@/components/TaskCard";
import { TaskMessagesModal } from "@/components/TaskMessagesModal";

async function getBase64FromUri(uri: string): Promise<string> {
  if (Platform.OS === "web") {
    const resp = await fetch(uri);
    const blob = await resp.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = reader.result as string;
        resolve(res.split(",")[1] ?? res);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } else {
    const FS = await import("expo-file-system");
    return (FS as any).readAsStringAsync(uri, { encoding: "base64" });
  }
}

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

// ─── Ejecución Patio View ────────────────────────────────────────────────────

function EjecucionPatioView({ id }: { id: string }) {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const qc = useQueryClient();

  const patioQ = useQuery({ queryKey: ["patio", id], queryFn: () => patiosApi.get(id), staleTime: 0 });
  const tasksQ = useQuery({
    queryKey: ["tasks", "patio", id],
    queryFn: () => tasksApi.list({ patioId: id }),
    staleTime: 0,
    refetchInterval: 30_000,
  });

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["patio", id] }),
      qc.invalidateQueries({ queryKey: ["tasks", "patio", id] }),
    ]);
    setRefreshing(false);
  };

  const patio = patioQ.data;
  const tasks = [...(tasksQ.data ?? [])].sort((a, b) => a.orden - b.orden);
  const total = tasks.length;
  const done = tasks.filter(t => t.status === "completada" || t.status === "aprobada").length;
  const progress = total > 0 ? done / total : 0;

  // Finish task modal state
  const [finishModal, setFinishModal] = useState<{ taskId: string; taskNombre: string } | null>(null);
  const [finishPhoto, setFinishPhoto] = useState<{ base64: string; uri: string } | null>(null);
  const [finishComment, setFinishComment] = useState("");
  const [finishing, setFinishing] = useState(false);
  const [starting, setStarting] = useState<string | null>(null);

  // Keyboard height — manual listener works reliably inside Modal on iOS
  const [kbHeight, setKbHeight] = useState(0);
  useEffect(() => {
    const showEv = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEv = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const onShow = Keyboard.addListener(showEv, e => setKbHeight(e.endCoordinates.height));
    const onHide = Keyboard.addListener(hideEv, () => setKbHeight(0));
    return () => { onShow.remove(); onHide.remove(); };
  }, []);

  // Messages modal state
  const [msgModal, setMsgModal] = useState<{ taskId: string; taskNombre: string } | null>(null);

  // Extra activity modal state
  const [extraModal, setExtraModal] = useState<{ insertAfterOrden: number } | null>(null);
  const [extraNombre, setExtraNombre] = useState("Colación");
  const [extraStartH, setExtraStartH] = useState(12);
  const [extraStartM, setExtraStartM] = useState(0);
  const [extraEndH, setExtraEndH] = useState(13);
  const [extraEndM, setExtraEndM] = useState(0);
  const [savingExtra, setSavingExtra] = useState(false);

  const openExtraModal = (insertAfterOrden: number) => {
    const now = new Date();
    setExtraNombre("Colación");
    setExtraStartH(now.getHours());
    setExtraStartM(Math.floor(now.getMinutes() / 5) * 5);
    setExtraEndH((now.getHours() + 1) % 24);
    setExtraEndM(Math.floor(now.getMinutes() / 5) * 5);
    setExtraModal({ insertAfterOrden });
  };

  const handleSaveExtra = async () => {
    if (!extraModal || !patio) return;
    const today = new Date().toISOString().slice(0, 10);
    const startISO = `${today}T${String(extraStartH).padStart(2, "0")}:${String(extraStartM).padStart(2, "0")}:00`;
    const endISO = `${today}T${String(extraEndH).padStart(2, "0")}:${String(extraEndM).padStart(2, "0")}:00`;
    if (new Date(endISO) <= new Date(startISO)) {
      Alert.alert("Error", "La hora de fin debe ser posterior a la hora de inicio");
      return;
    }
    setSavingExtra(true);
    try {
      await tasksApi.addExtraTask({
        patioId: patio.id,
        nombre: extraNombre.trim() || "Actividad extra",
        fechaInicioReal: startISO,
        fechaFinReal: endISO,
        insertAfterOrden: extraModal.insertAfterOrden,
      });
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      qc.invalidateQueries({ queryKey: ["tasks", "patio", id] });
      setExtraModal(null);
    } catch (err: any) {
      Alert.alert("Error", err.message ?? "No se pudo agregar la actividad");
    } finally {
      setSavingExtra(false);
    }
  };

  const handleStart = async (taskId: string) => {
    setStarting(taskId);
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
      await tasksApi.startTask(taskId, coords);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      qc.invalidateQueries({ queryKey: ["tasks", "patio", id] });
      qc.invalidateQueries({ queryKey: ["patio", id] });
    } catch (err: any) {
      Alert.alert("Error", err.message ?? "No se pudo iniciar");
    } finally {
      setStarting(null);
    }
  };

  const handleToggleEstado = async (task: any) => {
    const next = task.estadoEjecucion === "proceso" ? "detenido" : "proceso";
    try {
      await tasksApi.setEstado(task.id, next);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      qc.invalidateQueries({ queryKey: ["tasks", "patio", id] });
    } catch (err: any) {
      Alert.alert("Error", err.message ?? "No se pudo actualizar estado");
    }
  };

  const handlePickFinishPhoto = async () => {
    Keyboard.dismiss();
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permiso requerido", "Se necesita acceso a fotos");
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      base64: true,
    });
    // iOS re-focuses TextInput after picker closes — dismiss keyboard immediately
    setTimeout(Keyboard.dismiss, 50);
    if (!result.canceled && result.assets[0]) {
      try {
        const asset = result.assets[0];
        const base64 = asset.base64 ?? await getBase64FromUri(asset.uri);
        setFinishPhoto({ base64, uri: asset.uri });
      } catch {
        Alert.alert("Error", "No se pudo cargar la imagen, intenta de nuevo");
      }
    }
  };

  const handleCameraFinishPhoto = async () => {
    Keyboard.dismiss();
    if (Platform.OS !== "web") {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permiso requerido", "Se necesita acceso a cámara");
        return;
      }
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7, base64: true });
    // iOS re-focuses TextInput after picker closes — dismiss keyboard immediately
    setTimeout(Keyboard.dismiss, 50);
    if (!result.canceled && result.assets[0]) {
      try {
        const asset = result.assets[0];
        const base64 = asset.base64 ?? await getBase64FromUri(asset.uri);
        setFinishPhoto({ base64, uri: asset.uri });
      } catch {
        Alert.alert("Error", "No se pudo cargar la imagen, intenta de nuevo");
      }
    }
  };

  const handleConfirmFinish = async () => {
    if (!finishModal) return;
    if (!finishPhoto) {
      Alert.alert("Foto requerida", "Debes adjuntar una foto como evidencia antes de finalizar");
      return;
    }
    setFinishing(true);
    try {
      await evidenceApi.upload({
        imageBase64: finishPhoto.base64,
        taskId: finishModal.taskId,
        patioId: id,
        comentario: finishComment || undefined,
      });
      await tasksApi.update(finishModal.taskId, {
        fechaFinReal: new Date().toISOString(),
        status: "completada",
        comentarioEjecucion: finishComment || null,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qc.invalidateQueries({ queryKey: ["tasks", "patio", id] });
      qc.invalidateQueries({ queryKey: ["patio", id] });
      qc.invalidateQueries({ queryKey: ["patios"] });
      setFinishModal(null);
      setFinishPhoto(null);
      setFinishComment("");
    } catch (err: any) {
      Alert.alert("Error", err.message ?? "No se pudo finalizar");
    } finally {
      setFinishing(false);
    }
  };

  if (patioQ.isLoading) {
    return (
      <View style={[estilos.center, { backgroundColor: C.background }]}>
        <ActivityIndicator color={C.accent} size="large" />
      </View>
    );
  }

  const fmtDate = (iso: string | null | undefined) => {
    if (!iso) return null;
    return new Date(iso).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" });
  };
  const fmtTime = (iso: string | null | undefined) => {
    if (!iso) return null;
    return new Date(iso).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <View style={[estilos.root, { backgroundColor: C.background }]}>
      {/* Header */}
      <View style={[estilos.header, { paddingTop: isWeb ? 16 : insets.top + 12, backgroundColor: C.primary }]}>
        <View style={estilos.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={estilos.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={estilos.headerMid}>
            <Text style={estilos.headerCode}>{patio?.codigo}</Text>
            <Text style={estilos.headerName} numberOfLines={1}>{patio?.nombre}</Text>
          </View>
          <StatusChip type="patio" value={patio?.status ?? "planificado"} size="sm" />
        </View>
        {/* Progress */}
        <View style={estilos.progressSection}>
          <View style={estilos.progressRow}>
            <Text style={estilos.progressLabel}>{done} / {total} actividades</Text>
            <Text style={[estilos.progressPct, { color: progress >= 1 ? "#4ADE80" : C.accent }]}>
              {Math.round(progress * 100)}%
            </Text>
          </View>
          <View style={estilos.progressBar}>
            <View style={[estilos.progressFill, {
              width: `${Math.round(progress * 100)}%` as any,
              backgroundColor: progress >= 1 ? "#4ADE80" : C.accent,
            }]} />
          </View>
        </View>
      </View>

      {/* Tasks List */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: isWeb ? 24 : insets.bottom + 80 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} />}
      >
        {tasksQ.isLoading && (
          <View style={estilos.center}>
            <ActivityIndicator color={C.accent} />
          </View>
        )}
        {tasks.map((task, idx) => {
          const isPending = task.status === "pendiente";
          const isInProgress = task.status === "en_progreso";
          const isCompleted = task.status === "completada" || task.status === "aprobada";
          const isDetenido = task.estadoEjecucion === "detenido";
          const isExtra = task.esExtra;

          // Time display logic
          const showPlannedBlock = isPending && (task.fechaInicioPlanificada || task.fechaFinPlanificada);
          const showActualStart = !!(task.fechaInicioReal);
          const showActualEnd = !!(task.fechaFinReal);
          const showPlannedEnd = isInProgress && !task.fechaFinReal && task.fechaFinPlanificada;

          return (
            <View key={task.id}>
              {/* Card */}
              <View style={[estilos.taskCard, {
                borderColor: isCompleted ? "#4ADE8060" : isExtra ? "#A78BFA60" : C.border,
                borderLeftWidth: isExtra ? 3 : 1,
                borderLeftColor: isExtra ? "#7C3AED" : (isCompleted ? "#4ADE8060" : C.border),
              }]}>
                {/* Extra badge */}
                {isExtra && (
                  <View style={[estilos.extraBadge, { backgroundColor: "#7C3AED20" }]}>
                    <Ionicons name="add-circle-outline" size={12} color="#7C3AED" />
                    <Text style={[estilos.extraBadgeText, { color: "#7C3AED" }]}>Actividad extra</Text>
                  </View>
                )}

                {/* Card Header */}
                <View style={estilos.taskCardHeader}>
                  <View style={[estilos.taskOrden, {
                    backgroundColor: isCompleted ? "#4ADE8020" : isInProgress ? C.accent + "20" : C.backgroundSecondary,
                  }]}>
                    {isCompleted
                      ? <Ionicons name="checkmark" size={14} color="#16A34A" />
                      : isExtra
                        ? <Ionicons name="cafe-outline" size={13} color="#7C3AED" />
                        : <Text style={[estilos.taskOrdenText, { color: isInProgress ? C.accent : C.textMuted }]}>{task.orden}</Text>
                    }
                  </View>
                  <View style={estilos.taskInfo}>
                    <Text style={[estilos.taskNombre, { color: C.text }]}>{task.nombre}</Text>
                    {task.descripcion ? (
                      <Text style={[estilos.taskDesc, { color: C.textMuted }]} numberOfLines={2}>{task.descripcion}</Text>
                    ) : null}
                  </View>
                  {isInProgress && (
                    <View style={[estilos.estadoBadge, { backgroundColor: isDetenido ? C.error + "20" : C.success + "20" }]}>
                      <View style={[estilos.estadoDot, { backgroundColor: isDetenido ? C.error : C.success }]} />
                      <Text style={[estilos.estadoText, { color: isDetenido ? C.error : C.success }]}>
                        {isDetenido ? "Detenido" : "En Proceso"}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Planned time block — for pending activities */}
                {showPlannedBlock && (
                  <View style={[estilos.plannedBlock, { backgroundColor: C.backgroundSecondary, borderColor: C.border }]}>
                    <Ionicons name="time-outline" size={14} color={C.textMuted} />
                    <Text style={[estilos.plannedText, { color: C.textMuted }]}>
                      Planif: {task.fechaInicioPlanificada ? fmtTime(task.fechaInicioPlanificada) : "—"}
                      {" → "}
                      {task.fechaFinPlanificada ? fmtTime(task.fechaFinPlanificada) : "—"}
                      {"  "}
                      <Text style={{ fontFamily: "Inter_400Regular" }}>({task.duracionDias}h)</Text>
                    </Text>
                  </View>
                )}

                {/* Actual timestamps */}
                {(showActualStart || showPlannedEnd) && (
                  <View style={estilos.timestamps}>
                    {showActualStart && (
                      <View style={estilos.tsRow}>
                        <Ionicons name="play-circle-outline" size={13} color="#16A34A" />
                        <Text style={[estilos.tsText, { color: C.text }]}>
                          Inicio: {fmtTime(task.fechaInicioReal!)}
                          <Text style={{ color: C.textMuted }}> ({fmtDate(task.fechaInicioReal!)})</Text>
                        </Text>
                      </View>
                    )}
                    {showActualEnd && (
                      <View style={estilos.tsRow}>
                        <Ionicons name="flag" size={13} color="#00778B" />
                        <Text style={[estilos.tsText, { color: C.text }]}>
                          Fin: {fmtTime(task.fechaFinReal!)}
                          <Text style={{ color: C.textMuted }}> ({fmtDate(task.fechaFinReal!)})</Text>
                        </Text>
                      </View>
                    )}
                    {showPlannedEnd && (
                      <View style={estilos.tsRow}>
                        <Ionicons name="flag-outline" size={13} color={C.textMuted} />
                        <Text style={[estilos.tsText, { color: C.textMuted }]}>
                          Fin estimado: {fmtTime(task.fechaFinPlanificada!)}
                        </Text>
                      </View>
                    )}
                  </View>
                )}

                {task.comentarioEjecucion ? (
                  <Text style={[estilos.tsText, { color: C.textMuted, paddingHorizontal: 12, paddingBottom: 4 }]}>
                    Comentario: {task.comentarioEjecucion}
                  </Text>
                ) : null}

                {/* Actions */}
                {!isExtra && (
                  <View style={[estilos.taskActions, { borderTopColor: C.border }]}>
                    {isPending && (
                      <TouchableOpacity
                        onPress={() => handleStart(task.id)}
                        disabled={starting === task.id}
                        style={[estilos.actionBtn, { backgroundColor: C.accent, flex: 1 }]}
                        activeOpacity={0.8}
                      >
                        {starting === task.id
                          ? <ActivityIndicator size="small" color="#FFF" />
                          : <>
                              <Ionicons name="play" size={15} color="#FFF" />
                              <Text style={[estilos.actionBtnText, { color: "#FFF" }]}>Iniciar Actividad</Text>
                            </>
                        }
                      </TouchableOpacity>
                    )}
                    {isInProgress && (
                      <>
                        <TouchableOpacity
                          onPress={() => handleToggleEstado(task)}
                          style={[
                            estilos.actionBtn,
                            { flex: 1, backgroundColor: isDetenido ? C.success + "20" : C.error + "20" },
                          ]}
                          activeOpacity={0.8}
                        >
                          <Ionicons
                            name={isDetenido ? "play-circle-outline" : "pause-circle-outline"}
                            size={15}
                            color={isDetenido ? C.success : C.error}
                          />
                          <Text style={[estilos.actionBtnText, { color: isDetenido ? C.success : C.error }]}>
                            {isDetenido ? "Reanudar" : "Detener"}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => { setFinishModal({ taskId: task.id, taskNombre: task.nombre }); setFinishPhoto(null); setFinishComment(""); }}
                          style={[estilos.actionBtn, { flex: 1, backgroundColor: "#00778B" + "20" }]}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="flag" size={15} color="#00778B" />
                          <Text style={[estilos.actionBtnText, { color: "#00778B" }]}>Finalizar</Text>
                        </TouchableOpacity>
                      </>
                    )}
                    {isCompleted && (
                      <View style={[estilos.actionBtn, { flex: 1, backgroundColor: "#4ADE80" + "20", justifyContent: "center" }]}>
                        <Ionicons name="checkmark-circle" size={15} color="#16A34A" />
                        <Text style={[estilos.actionBtnText, { color: "#16A34A" }]}>Completada</Text>
                      </View>
                    )}
                  </View>
                )}

                {/* Messages button */}
                <TouchableOpacity
                  style={[estilos.msgBtn, { borderTopColor: C.border }]}
                  onPress={() => setMsgModal({ taskId: task.id, taskNombre: task.nombre })}
                  activeOpacity={0.7}
                >
                  <Ionicons name="chatbubble-ellipses-outline" size={14} color={C.info} />
                  <Text style={[estilos.msgBtnText, { color: C.info }]}>Mensajes</Text>
                </TouchableOpacity>
              </View>

              {/* "+ Agregar actividad extra" between cards */}
              <TouchableOpacity
                onPress={() => openExtraModal(task.orden)}
                style={estilos.addExtraBtn}
                activeOpacity={0.7}
              >
                  <View style={[estilos.addExtraLine, { backgroundColor: C.border }]} />
                  <View style={[estilos.addExtraPill, { backgroundColor: C.backgroundSecondary, borderColor: C.border }]}>
                    <Ionicons name="add" size={13} color={C.textMuted} />
                    <Text style={[estilos.addExtraText, { color: C.textMuted }]}>Agregar actividad extra</Text>
                  </View>
                  <View style={[estilos.addExtraLine, { backgroundColor: C.border }]} />
                </TouchableOpacity>
            </View>
          );
        })}

        {tasks.length === 0 && !tasksQ.isLoading && (
          <View style={estilos.empty}>
            <Ionicons name="list-outline" size={40} color={C.textMuted} />
            <Text style={[estilos.emptyText, { color: C.textMuted }]}>Sin actividades asignadas</Text>
          </View>
        )}
      </ScrollView>

      {/* Finish Task Modal */}
      <Modal
        visible={!!finishModal}
        transparent
        animationType="slide"
        onRequestClose={() => { Keyboard.dismiss(); if (!finishing) setFinishModal(null); }}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }}>
          {/* Dark tap area above modal — flex:1 pushes modal to bottom, tapping here dismisses keyboard */}
          <Pressable style={{ flex: 1 }} onPress={Keyboard.dismiss} />

          {/* Modal box — moves up by keyboard height */}
          <View style={{ marginBottom: kbHeight }}>
            {/* iOS-style "Listo" toolbar, visible only when keyboard is open */}
            {kbHeight > 0 && (
              <View style={estilos.kbToolbar}>
                <TouchableOpacity onPress={Keyboard.dismiss} hitSlop={12}>
                  <Text style={estilos.kbToolbarBtn}>Listo</Text>
                </TouchableOpacity>
              </View>
            )}

            <ScrollView
              style={{ backgroundColor: C.background, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}
              contentContainerStyle={{ padding: 20, paddingBottom: 32, gap: 14 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              <View style={estilos.modalHeader}>
                <Text style={[estilos.modalTitle, { color: C.text }]}>Finalizar Actividad</Text>
                <TouchableOpacity onPress={() => { Keyboard.dismiss(); if (!finishing) setFinishModal(null); }}>
                  <Ionicons name="close" size={22} color={C.textMuted} />
                </TouchableOpacity>
              </View>
              <Text style={[estilos.modalSub, { color: C.textMuted }]} numberOfLines={2}>
                {finishModal?.taskNombre}
              </Text>

              {/* Photo */}
              <Text style={[estilos.fieldLabel, { color: C.text }]}>Evidencia fotográfica *</Text>
              {finishPhoto ? (
                <View style={estilos.photoPreviewWrap}>
                  <Image source={{ uri: finishPhoto.uri }} style={estilos.photoPreview} />
                  <TouchableOpacity style={estilos.removePhoto} onPress={() => setFinishPhoto(null)}>
                    <Ionicons name="close-circle" size={22} color={C.error} />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={estilos.photoRow}>
                  <TouchableOpacity style={[estilos.photoPicker, { borderColor: C.border }]} onPress={handleCameraFinishPhoto} activeOpacity={0.8}>
                    <Ionicons name="camera-outline" size={22} color={C.textMuted} />
                    <Text style={[estilos.photoPickerText, { color: C.textMuted }]}>Cámara</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[estilos.photoPicker, { borderColor: C.border }]} onPress={handlePickFinishPhoto} activeOpacity={0.8}>
                    <Ionicons name="image-outline" size={22} color={C.textMuted} />
                    <Text style={[estilos.photoPickerText, { color: C.textMuted }]}>Galería</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Comment */}
              <Text style={[estilos.fieldLabel, { color: C.text }]}>Comentario (opcional)</Text>
              <TextInput
                style={[estilos.commentInput, { borderColor: C.border, color: C.text, backgroundColor: C.backgroundSecondary }]}
                placeholder="Observaciones o novedades..."
                placeholderTextColor={C.textMuted}
                value={finishComment}
                onChangeText={setFinishComment}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                autoFocus={false}
                onBlur={Keyboard.dismiss}
              />

              {/* Confirm */}
              <TouchableOpacity
                onPress={handleConfirmFinish}
                disabled={finishing || !finishPhoto}
                style={[estilos.confirmBtn, { backgroundColor: finishing || !finishPhoto ? C.border : "#00778B" }]}
                activeOpacity={0.8}
              >
                {finishing
                  ? <ActivityIndicator color="#FFF" size="small" />
                  : <>
                      <Ionicons name="flag" size={16} color="#FFF" />
                      <Text style={estilos.confirmBtnText}>Confirmar Finalización</Text>
                    </>
                }
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Extra Activity Modal */}
      <Modal
        visible={!!extraModal}
        transparent
        animationType="fade"
        onRequestClose={() => !savingExtra && setExtraModal(null)}
      >
        <Pressable style={estilos.modalOverlay} onPress={() => !savingExtra && setExtraModal(null)}>
          <Pressable style={[estilos.modalBox, { backgroundColor: C.background }]} onPress={e => e.stopPropagation()}>
            <View style={estilos.modalHeader}>
              <Text style={[estilos.modalTitle, { color: C.text }]}>Actividad Extra</Text>
              <TouchableOpacity onPress={() => !savingExtra && setExtraModal(null)}>
                <Ionicons name="close" size={22} color={C.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={[estilos.modalSub, { color: C.textMuted }]}>
              Registra una actividad no planificada (ej: colación, espera)
            </Text>

            {/* Name */}
            <Text style={[estilos.fieldLabel, { color: C.text }]}>Nombre *</Text>
            <TextInput
              style={[estilos.commentInput, { borderColor: C.border, color: C.text, backgroundColor: C.backgroundSecondary, height: 44, textAlignVertical: "center" }]}
              value={extraNombre}
              onChangeText={setExtraNombre}
              placeholder="Ej: Colación, Espera equipos..."
              placeholderTextColor={C.textMuted}
            />

            {/* Time selectors */}
            <View style={{ flexDirection: "row", gap: 12, marginTop: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={[estilos.fieldLabel, { color: C.text, marginBottom: 4 }]}>Hora inicio</Text>
                <View style={[estilos.timeSelector, { borderColor: C.border, backgroundColor: C.backgroundSecondary }]}>
                  <TouchableOpacity onPress={() => setExtraStartH(h => (h + 23) % 24)} style={estilos.timeArrow}>
                    <Ionicons name="chevron-back" size={16} color={C.text} />
                  </TouchableOpacity>
                  <Text style={[estilos.timeValue, { color: C.text }]}>
                    {String(extraStartH).padStart(2, "0")}:{String(extraStartM).padStart(2, "0")}
                  </Text>
                  <TouchableOpacity onPress={() => setExtraStartH(h => (h + 1) % 24)} style={estilos.timeArrow}>
                    <Ionicons name="chevron-forward" size={16} color={C.text} />
                  </TouchableOpacity>
                </View>
                <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 6 }}>
                  {[0, 15, 30, 45].map(m => (
                    <TouchableOpacity key={m} onPress={() => setExtraStartM(m)}
                      style={[estilos.minuteChip, { backgroundColor: extraStartM === m ? C.accent : C.backgroundSecondary, borderColor: C.border }]}>
                      <Text style={[estilos.minuteChipText, { color: extraStartM === m ? "#FFF" : C.textMuted }]}>{String(m).padStart(2, "0")}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={[estilos.fieldLabel, { color: C.text, marginBottom: 4 }]}>Hora fin</Text>
                <View style={[estilos.timeSelector, { borderColor: C.border, backgroundColor: C.backgroundSecondary }]}>
                  <TouchableOpacity onPress={() => setExtraEndH(h => (h + 23) % 24)} style={estilos.timeArrow}>
                    <Ionicons name="chevron-back" size={16} color={C.text} />
                  </TouchableOpacity>
                  <Text style={[estilos.timeValue, { color: C.text }]}>
                    {String(extraEndH).padStart(2, "0")}:{String(extraEndM).padStart(2, "0")}
                  </Text>
                  <TouchableOpacity onPress={() => setExtraEndH(h => (h + 1) % 24)} style={estilos.timeArrow}>
                    <Ionicons name="chevron-forward" size={16} color={C.text} />
                  </TouchableOpacity>
                </View>
                <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 6 }}>
                  {[0, 15, 30, 45].map(m => (
                    <TouchableOpacity key={m} onPress={() => setExtraEndM(m)}
                      style={[estilos.minuteChip, { backgroundColor: extraEndM === m ? C.accent : C.backgroundSecondary, borderColor: C.border }]}>
                      <Text style={[estilos.minuteChipText, { color: extraEndM === m ? "#FFF" : C.textMuted }]}>{String(m).padStart(2, "0")}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            {/* Confirm */}
            <TouchableOpacity
              onPress={handleSaveExtra}
              disabled={savingExtra || !extraNombre.trim()}
              style={[estilos.confirmBtn, { backgroundColor: savingExtra || !extraNombre.trim() ? C.border : "#7C3AED", marginTop: 16 }]}
              activeOpacity={0.8}
            >
              {savingExtra
                ? <ActivityIndicator color="#FFF" size="small" />
                : <>
                    <Ionicons name="add-circle" size={16} color="#FFF" />
                    <Text style={estilos.confirmBtnText}>Agregar Actividad</Text>
                  </>
              }
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Messages modal */}
      {msgModal && (
        <TaskMessagesModal
          visible={!!msgModal}
          onClose={() => setMsgModal(null)}
          taskId={msgModal.taskId}
          taskNombre={msgModal.taskNombre}
        />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  header: { paddingHorizontal: 16, paddingBottom: 16 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  backBtn: { padding: 4 },
  headerMid: { flex: 1 },
  headerCode: { color: "rgba(255,255,255,0.6)", fontSize: 12, fontFamily: "Inter_500Medium" },
  headerName: { color: "#FFFFFF", fontSize: 17, fontFamily: "Inter_700Bold" },
  progressSection: { gap: 6 },
  progressRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  progressLabel: { color: "rgba(255,255,255,0.7)", fontSize: 12, fontFamily: "Inter_400Regular" },
  progressPct: { fontSize: 14, fontFamily: "Inter_700Bold" },
  progressBar: { height: 6, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  banner: { flexDirection: "row", alignItems: "center", gap: 8, margin: 12, padding: 12, borderRadius: 10, borderWidth: 1 },
  bannerText: { fontSize: 13, fontFamily: "Inter_500Medium", flex: 1 },
  taskCard: {
    backgroundColor: "#FFFFFF", borderRadius: 12, marginBottom: 12,
    borderWidth: 1, overflow: "hidden",
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 1,
  },
  taskCardHeader: { flexDirection: "row", gap: 10, padding: 12, alignItems: "flex-start" },
  taskOrden: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  taskOrdenText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  taskInfo: { flex: 1 },
  taskNombre: { fontSize: 14, fontFamily: "Inter_600SemiBold", lineHeight: 20 },
  taskDesc: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2, lineHeight: 16 },
  estadoBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, flexShrink: 0 },
  estadoDot: { width: 6, height: 6, borderRadius: 3 },
  estadoText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  timestamps: { paddingHorizontal: 12, paddingBottom: 6, gap: 4 },
  tsText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  tsRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  plannedBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  plannedText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  extraBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderTopLeftRadius: 4,
    borderBottomRightRadius: 8,
    marginBottom: -2,
  },
  extraBadgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  addExtraBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 4,
    paddingVertical: 4,
  },
  addExtraLine: { flex: 1, height: 1 },
  addExtraPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  addExtraText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  timeSelector: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    overflow: "hidden",
  },
  timeArrow: { paddingHorizontal: 10, paddingVertical: 10 },
  timeValue: { flex: 1, textAlign: "center", fontSize: 18, fontFamily: "Inter_700Bold" },
  minuteChip: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  minuteChipText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  taskActions: { flexDirection: "row", borderTopWidth: 1, gap: 1 },
  actionBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 10, paddingHorizontal: 12 },
  actionBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  msgBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 8, borderTopWidth: 1 },
  msgBtnText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  empty: { alignItems: "center", gap: 10, paddingTop: 60 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalBox: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32, gap: 14 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  modalTitle: { fontSize: 17, fontFamily: "Inter_700Bold" },
  modalSub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: -8 },
  fieldLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  photoRow: { flexDirection: "row", gap: 12 },
  photoPicker: { flex: 1, height: 80, borderWidth: 1.5, borderStyle: "dashed", borderRadius: 10, alignItems: "center", justifyContent: "center", gap: 6 },
  photoPickerText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  photoPreviewWrap: { position: "relative", alignSelf: "center" },
  photoPreview: { width: 200, height: 140, borderRadius: 10 },
  removePhoto: { position: "absolute", top: -8, right: -8 },
  commentInput: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 13, fontFamily: "Inter_400Regular", minHeight: 72 },
  confirmBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, padding: 14, borderRadius: 12 },
  confirmBtnText: { color: "#FFF", fontSize: 15, fontFamily: "Inter_600SemiBold" },
  kbToolbar: { backgroundColor: "#F2F2F7", borderTopWidth: StyleSheet.hairlineWidth, borderColor: "#C8C8CC", paddingHorizontal: 16, paddingVertical: 10, alignItems: "flex-end" },
  kbToolbarBtn: { color: "#007AFF", fontSize: 17, fontFamily: "Inter_600SemiBold" },
});

// ─── Admin Patio View ─────────────────────────────────────────────────────────

type Tab = "overview" | "tasks";

function AdminPatioDetailScreen({ id }: { id: string }) {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const qc = useQueryClient();
  const navigation = useNavigation();

  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [deleting, setDeleting] = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);
  const [adminMsgModal, setAdminMsgModal] = useState<{ taskId: string; taskNombre: string } | null>(null);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["patio", id] }),
      qc.invalidateQueries({ queryKey: ["tasks", "patio", id] }),
    ]);
    setRefreshing(false);
  };

  const patioQ = useQuery({ queryKey: ["patio", id], queryFn: () => patiosApi.get(id), staleTime: 0 });
  const tasksQ = useQuery({
    queryKey: ["tasks", "patio", id],
    queryFn: () => tasksApi.list({ patioId: id }),
    staleTime: 0,
    refetchInterval: 30_000,
  });

  const patio = patioQ.data;

  useLayoutEffect(() => {
    navigation.setOptions({ title: patio?.codigo ?? "Patio", headerShown: false });
  }, [patio]);

  const canEdit = isAdmin || patio?.responsableId === user?.id;

  const handleDelete = () => setDeleteModal(true);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await patiosApi.delete(id);
      setDeleteModal(false);
      qc.invalidateQueries({ queryKey: ["patios"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      router.back();
    } catch (err: any) {
      setDeleteModal(false);
      Alert.alert("Error", err.message ?? "No se pudo eliminar el patio");
      setDeleting(false);
    }
  };

  const TABS: { id: Tab; label: string; icon: string }[] = [
    { id: "overview", label: "Resumen", icon: "information-circle-outline" },
    { id: "tasks", label: "Tareas", icon: "list-outline" },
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
          <View style={{ flexDirection: "row", gap: 4 }}>
            <TouchableOpacity
              onPress={() => router.push({ pathname: "/patio/edit", params: { id: patio.id } })}
              style={styles.editBtn}
            >
              <Ionicons name="pencil-outline" size={20} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleDelete}
              disabled={deleting}
              style={styles.editBtn}
            >
              {deleting
                ? <ActivityIndicator size="small" color="rgba(255,255,255,0.8)" />
                : <Ionicons name="trash-outline" size={20} color="rgba(255,100,100,0.9)" />
              }
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Hero Card */}
      <View style={[styles.heroCard, { backgroundColor: C.primary }]}>
        <Text style={styles.heroName} numberOfLines={2}>{patio.nombre}</Text>
        <View style={styles.heroMeta}>
          {patio.fase ? (
            <>
              <View style={styles.heroMetaItem}>
                <Ionicons name="layers-outline" size={14} color="rgba(255,255,255,0.6)" />
                <Text style={styles.heroMetaText}>{patio.fase}</Text>
              </View>
              {patio.banco ? <View style={styles.heroMetaDot} /> : null}
            </>
          ) : null}
          {patio.banco ? (
            <View style={styles.heroMetaItem}>
              <Ionicons name="git-branch-outline" size={14} color="rgba(255,255,255,0.6)" />
              <Text style={styles.heroMetaText}>{patio.banco}</Text>
            </View>
          ) : null}
          {patio.responsableNombre && (
            <>
              {(patio.fase || patio.banco) && <View style={styles.heroMetaDot} />}
              <View style={styles.heroMetaItem}>
                <Ionicons name="person-outline" size={14} color="rgba(255,255,255,0.6)" />
                <Text style={styles.heroMetaText}>{patio.responsableNombre}</Text>
              </View>
            </>
          )}
          {patio.fechaPlanificada && (
            <>
              {(patio.fase || patio.banco || patio.responsableNombre) && <View style={styles.heroMetaDot} />}
              <View style={styles.heroMetaItem}>
                <Ionicons name="calendar-outline" size={14} color="rgba(255,255,255,0.6)" />
                <Text style={styles.heroMetaText}>
                  {new Date(patio.fechaPlanificada).toLocaleDateString("es-CL", { day: "2-digit", month: "short", year: "numeric" })}
                </Text>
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.light.accent} />}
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
                <View key={t.id} style={{ marginBottom: 2 }}>
                  <TaskCard
                    task={t}
                    onPress={() => router.push({ pathname: "/task/[id]", params: { id: t.id } })}
                  />
                  <TouchableOpacity
                    style={[estilos.msgBtn, { borderTopColor: Colors.light.border }]}
                    onPress={() => setAdminMsgModal({ taskId: t.id, taskNombre: t.nombre })}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="chatbubble-ellipses-outline" size={14} color={Colors.light.info} />
                    <Text style={[estilos.msgBtnText, { color: Colors.light.info }]}>Mensajes</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        )}

      </ScrollView>

      {/* Delete Confirmation Modal */}
      <Modal visible={deleteModal} transparent animationType="fade" onRequestClose={() => setDeleteModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: "#FFFFFF", borderRadius: 16 }]}>
            <View style={{ alignItems: "center", marginBottom: 4 }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "#FEE2E2", alignItems: "center", justifyContent: "center", marginBottom: 10 }}>
                <Ionicons name="trash-outline" size={24} color="#DC2626" />
              </View>
              <Text style={[styles.modalTitle, { color: Colors.light.text, textAlign: "center" }]}>Eliminar Patio</Text>
            </View>
            <Text style={[styles.modalDesc, { color: Colors.light.textSecondary, textAlign: "center" }]}>
              ¿Estás seguro que deseas eliminar el patio{"\n"}
              <Text style={{ fontFamily: "Inter_700Bold", color: Colors.light.text }}>"{patio.nombre}"</Text>?{"\n"}
              Esta acción no se puede deshacer.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setDeleteModal(false)}
                style={[styles.modalBtn, { backgroundColor: Colors.light.backgroundSecondary }]}
                disabled={deleting}
              >
                <Text style={[styles.modalBtnText, { color: Colors.light.text }]}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirmDelete}
                style={[styles.modalBtn, { backgroundColor: "#DC2626" }]}
                disabled={deleting}
              >
                {deleting
                  ? <ActivityIndicator size="small" color="#FFFFFF" />
                  : <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>Eliminar</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Admin messages modal */}
      {adminMsgModal && (
        <TaskMessagesModal
          visible={!!adminMsgModal}
          onClose={() => setAdminMsgModal(null)}
          taskId={adminMsgModal.taskId}
          taskNombre={adminMsgModal.taskNombre}
        />
      )}
    </View>
  );
}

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

// ─── Route Wrapper ────────────────────────────────────────────────────────────

export default function PatioDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  if (!user) return null;
  if (user.role !== "admin") return <EjecucionPatioView id={id} />;
  return <AdminPatioDetailScreen id={id} />;
}
