import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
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
import { tasksApi, patiosApi, usersApi, type TaskPriority } from "@/lib/api";
import { StatusChip } from "@/components/StatusChip";

const PRIORITIES: TaskPriority[] = ["baja", "media", "alta", "critica"];

export default function NewTaskScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const qc = useQueryClient();
  const { patioId: preselectedPatioId } = useLocalSearchParams<{ patioId?: string }>();

  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [patioId, setPatioId] = useState(preselectedPatioId ?? "");
  const [prioridad, setPrioridad] = useState<TaskPriority>("media");
  const [responsableId, setResponsableId] = useState("");
  const [fechaCompromiso, setFechaCompromiso] = useState("");
  const [orden, setOrden] = useState("");
  const [duracionDias, setDuracionDias] = useState("1");
  const [saving, setSaving] = useState(false);

  const patiosQ = useQuery({ queryKey: ["patios"], queryFn: () => patiosApi.list() });
  const usersQ = useQuery({ queryKey: ["users"], queryFn: usersApi.list });

  const handleCreate = async () => {
    if (!nombre.trim() || !patioId) {
      Alert.alert("Campos requeridos", "Nombre y patio son obligatorios");
      return;
    }
    const durNum = parseInt(duracionDias, 10);
    if (isNaN(durNum) || durNum < 1) {
      Alert.alert("Duración inválida", "La duración debe ser al menos 1 día");
      return;
    }
    setSaving(true);
    try {
      await tasksApi.create({
        patioId,
        nombre: nombre.trim(),
        prioridad,
        descripcion: descripcion.trim() || undefined,
        responsableId: responsableId || undefined,
        fechaCompromiso: fechaCompromiso.trim() || undefined,
        orden: orden.trim() ? parseInt(orden.trim(), 10) : undefined,
        duracionDias: durNum,
      });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["patio", patioId] });
      router.back();
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setSaving(false);
    }
  };

  const topPad = isWeb ? 12 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="close" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: C.text }]}>Nueva Tarea</Text>
        <TouchableOpacity onPress={handleCreate} disabled={saving} style={[styles.saveBtn, { backgroundColor: C.accent }]}>
          {saving ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.saveBtnText}>Crear</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 16 }} showsVerticalScrollIndicator={false}>
        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Nombre *</Text>
          <TextInput
            style={[styles.input, { borderColor: C.border, color: C.text }]}
            value={nombre}
            onChangeText={setNombre}
            placeholder="Ej: Verificación de barrenos"
            placeholderTextColor={C.textMuted}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Descripción</Text>
          <TextInput
            style={[styles.input, { borderColor: C.border, color: C.text, minHeight: 70, textAlignVertical: "top", paddingTop: 12 }]}
            value={descripcion}
            onChangeText={setDescripcion}
            placeholder="Detalle de la tarea..."
            placeholderTextColor={C.textMuted}
            multiline
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Patio *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {(patiosQ.data ?? []).map(p => (
              <Pressable
                key={p.id}
                onPress={() => setPatioId(p.id)}
                style={[styles.userChip, patioId === p.id && { backgroundColor: C.navy }]}
              >
                <Text style={[styles.userChipText, { color: patioId === p.id ? "#FFFFFF" : C.textSecondary }]}>
                  {p.codigo}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Gantt fields */}
        <View style={[styles.ganttRow]}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={[styles.label, { color: C.textSecondary }]}>Orden en secuencia</Text>
            <View style={[styles.inputRow, { borderColor: C.border }]}>
              <Ionicons name="swap-vertical-outline" size={16} color={C.textMuted} />
              <TextInput
                style={[styles.inputInner, { color: C.text }]}
                value={orden}
                onChangeText={setOrden}
                placeholder="Auto"
                placeholderTextColor={C.textMuted}
                keyboardType="number-pad"
              />
            </View>
          </View>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={[styles.label, { color: C.textSecondary }]}>Duración (días) *</Text>
            <View style={[styles.inputRow, { borderColor: C.border }]}>
              <Ionicons name="time-outline" size={16} color={C.textMuted} />
              <TextInput
                style={[styles.inputInner, { color: C.text }]}
                value={duracionDias}
                onChangeText={setDuracionDias}
                placeholder="1"
                placeholderTextColor={C.textMuted}
                keyboardType="number-pad"
              />
              <Text style={[styles.unit, { color: C.textMuted }]}>días</Text>
            </View>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Prioridad</Text>
          <View style={styles.priorityRow}>
            {PRIORITIES.map(p => (
              <Pressable
                key={p}
                onPress={() => setPrioridad(p)}
                style={[styles.priorityOption, prioridad === p && [styles.priorityOptionActive, { borderColor: C.accent }]]}
              >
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
  inputRow: { flexDirection: "row", alignItems: "center", borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: "#FFFFFF", gap: 8 },
  inputInner: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular" },
  unit: { fontSize: 12, fontFamily: "Inter_400Regular" },
  ganttRow: { flexDirection: "row", gap: 12 },
  userChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: "#F1F3F5", marginRight: 8 },
  userChipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  priorityRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  priorityOption: { padding: 2, borderRadius: 8, borderWidth: 2, borderColor: "transparent" },
  priorityOptionActive: {},
});
