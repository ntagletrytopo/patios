import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState, useEffect } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { tasksApi, usersApi, type TaskPriority, type TaskStatus } from "@/lib/api";
import { StatusChip } from "@/components/StatusChip";

const PRIORITIES: TaskPriority[] = ["baja", "media", "alta", "critica"];
const STATUSES: TaskStatus[] = ["pendiente", "en_progreso", "bloqueada", "completada", "en_revision", "aprobada", "rechazada"];

export default function EditTaskScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();

  const taskQ = useQuery({ queryKey: ["task", id], queryFn: () => tasksApi.get(id) });
  const usersQ = useQuery({ queryKey: ["users"], queryFn: usersApi.list });

  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [prioridad, setPrioridad] = useState<TaskPriority>("media");
  const [status, setStatus] = useState<TaskStatus>("pendiente");
  const [responsableId, setResponsableId] = useState("");
  const [fechaCompromiso, setFechaCompromiso] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [duracionHoras, setDuracionHoras] = useState("1");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const t = taskQ.data;
    if (!t) return;
    setNombre(t.nombre);
    setDescripcion(t.descripcion ?? "");
    setPrioridad(t.prioridad);
    setStatus(t.status);
    setResponsableId(t.responsableId ?? "");
    setFechaCompromiso(t.fechaCompromiso ? t.fechaCompromiso.split("T")[0] : "");
    setObservaciones(t.observaciones ?? "");
    setDuracionHoras(String(t.duracionDias ?? 1));
  }, [taskQ.data]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await tasksApi.update(id, {
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
        prioridad,
        status,
        responsableId: responsableId || null,
        fechaCompromiso: fechaCompromiso || null,
        observaciones: observaciones.trim(),
        duracionDias: parseInt(duracionHoras) || 1,
      });
      qc.invalidateQueries({ queryKey: ["task", id] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      router.back();
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setSaving(false);
    }
  };

  if (taskQ.isLoading) {
    return <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={Colors.light.accent} size="large" />
    </View>;
  }

  const topPad = isWeb ? 12 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="close" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: C.text }]}>Editar Tarea</Text>
        <TouchableOpacity onPress={handleSave} disabled={saving} style={[styles.saveBtn, { backgroundColor: C.accent }]}>
          {saving ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.saveBtnText}>Guardar</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 16 }} showsVerticalScrollIndicator={false}>
        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Nombre</Text>
          <TextInput
            style={[styles.input, { borderColor: C.border, color: C.text }]}
            value={nombre}
            onChangeText={setNombre}
          />
        </View>
        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Descripción</Text>
          <TextInput
            style={[styles.input, { borderColor: C.border, color: C.text, minHeight: 70, textAlignVertical: "top", paddingTop: 12 }]}
            value={descripcion}
            onChangeText={setDescripcion}
            multiline
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Estado</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {STATUSES.map(s => (
                <Pressable key={s} onPress={() => setStatus(s)} style={[styles.statusOption, status === s && [styles.statusOptionActive, { borderColor: C.accent }]]}>
                  <StatusChip type="task" value={s} size="sm" />
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Prioridad</Text>
          <View style={styles.priorityRow}>
            {PRIORITIES.map(p => (
              <Pressable key={p} onPress={() => setPrioridad(p)} style={[styles.priorityOption, prioridad === p && [styles.priorityOptionActive, { borderColor: C.accent }]]}>
                <StatusChip type="priority" value={p} size="sm" />
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Responsable</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Pressable onPress={() => setResponsableId("")} style={[styles.userChip, !responsableId && { backgroundColor: C.navy }]}>
              <Text style={[styles.userChipText, { color: !responsableId ? "#FFFFFF" : C.textSecondary }]}>Sin asignar</Text>
            </Pressable>
            {(usersQ.data ?? []).map(u => (
              <Pressable key={u.id} onPress={() => setResponsableId(u.id)} style={[styles.userChip, responsableId === u.id && { backgroundColor: C.navy }]}>
                <Text style={[styles.userChipText, { color: responsableId === u.id ? "#FFFFFF" : C.textSecondary }]}>
                  {u.name.split(" ")[0]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Fecha Compromiso</Text>
          <TextInput
            style={[styles.input, { borderColor: C.border, color: C.text }]}
            value={fechaCompromiso}
            onChangeText={setFechaCompromiso}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={C.textMuted}
            keyboardType="numbers-and-punctuation"
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Duración (horas)</Text>
          <TextInput
            style={[styles.input, { borderColor: C.border, color: C.text }]}
            value={duracionHoras}
            onChangeText={setDuracionHoras}
            placeholder="1"
            placeholderTextColor={Colors.light.textMuted}
            keyboardType="numeric"
            maxLength={4}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Observaciones</Text>
          <TextInput
            style={[styles.input, { borderColor: C.border, color: C.text, minHeight: 70, textAlignVertical: "top", paddingTop: 12 }]}
            value={observaciones}
            onChangeText={setObservaciones}
            multiline
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: "#E9ECEF", backgroundColor: "#FFFFFF" },
  backBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontFamily: "Inter_700Bold" },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  field: { gap: 6 },
  label: { fontSize: 13, fontFamily: "Inter_500Medium" },
  input: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, fontFamily: "Inter_400Regular", backgroundColor: "#FFFFFF" },
  userChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: "#F1F3F5", marginRight: 8 },
  userChipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  priorityRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  priorityOption: { padding: 2, borderRadius: 8, borderWidth: 2, borderColor: "transparent" },
  priorityOptionActive: {},
  statusOption: { padding: 2, borderRadius: 8, borderWidth: 2, borderColor: "transparent" },
  statusOptionActive: {},
});
