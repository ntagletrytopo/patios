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
import { patiosApi, usersApi, type PatioStatus } from "@/lib/api";
import { StatusChip } from "@/components/StatusChip";

const STATUS_OPTIONS: PatioStatus[] = [
  "planificado", "en_ejecucion", "en_revision", "observado", "entrega_parcial", "entregado", "cerrado",
];

export default function EditPatioScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();

  const patioQ = useQuery({ queryKey: ["patio", id], queryFn: () => patiosApi.get(id) });
  const usersQ = useQuery({ queryKey: ["users"], queryFn: usersApi.list });

  const [nombre, setNombre] = useState("");
  const [fase, setFase] = useState("");
  const [banco, setBanco] = useState("");
  const [poligono, setPoligono] = useState("");
  const [fechaPlanificada, setFechaPlanificada] = useState("");
  const [status, setStatus] = useState<PatioStatus>("planificado");
  const [responsableId, setResponsableId] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const p = patioQ.data;
    if (!p) return;
    setNombre(p.nombre);
    setFase(p.fase);
    setBanco(p.banco);
    setPoligono(p.poligono ?? "");
    setFechaPlanificada(p.fechaPlanificada ? p.fechaPlanificada.split("T")[0] : "");
    setStatus(p.status);
    setResponsableId(p.responsableId ?? "");
    setObservaciones(p.observaciones ?? "");
  }, [patioQ.data]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await patiosApi.update(id, {
        nombre: nombre.trim(),
        fase: fase.trim(),
        banco: banco.trim(),
        poligono: poligono.trim() || undefined,
        fechaPlanificada: fechaPlanificada || null,
        status,
        responsableId: responsableId || null,
        observaciones: observaciones.trim(),
      });
      qc.invalidateQueries({ queryKey: ["patio", id] });
      qc.invalidateQueries({ queryKey: ["patios"] });
      router.back();
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setSaving(false);
    }
  };

  if (patioQ.isLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={C.accent} size="large" />
      </View>
    );
  }

  const topPad = isWeb ? 12 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="close" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: C.text }]}>Editar Patio</Text>
        <TouchableOpacity onPress={handleSave} disabled={saving} style={[styles.saveBtn, { backgroundColor: C.accent }]}>
          {saving ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.saveBtnText}>Guardar</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <Field label="Nombre" value={nombre} onChangeText={setNombre} />
        <Field label="Fase" value={fase} onChangeText={setFase} />
        <Field label="Banco" value={banco} onChangeText={setBanco} />
        <Field label="Polígono" value={poligono} onChangeText={setPoligono} placeholder="Opcional" />
        <Field label="Fecha Planificada" value={fechaPlanificada} onChangeText={setFechaPlanificada} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" />

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Estado</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.statusRow}>
              {STATUS_OPTIONS.map(s => (
                <Pressable key={s} onPress={() => setStatus(s)} style={[styles.statusOption, status === s && styles.statusOptionActive]}>
                  <StatusChip type="patio" value={s} size="sm" />
                </Pressable>
              ))}
            </View>
          </ScrollView>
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

        <Field label="Observaciones" value={observaciones} onChangeText={setObservaciones} placeholder="Notas..." multiline numberOfLines={3} />
      </ScrollView>
    </View>
  );
}

function Field({ label, value, onChangeText, placeholder, multiline, numberOfLines, keyboardType }: {
  label: string; value: string; onChangeText: (t: string) => void;
  placeholder?: string; multiline?: boolean; numberOfLines?: number; keyboardType?: any;
}) {
  const C = Colors.light;
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: C.textSecondary }]}>{label}</Text>
      <TextInput
        style={[styles.input, { borderColor: C.border, color: C.text }, multiline && { minHeight: 80, textAlignVertical: "top", paddingTop: 12 }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.textMuted}
        multiline={multiline}
        numberOfLines={numberOfLines}
        keyboardType={keyboardType}
      />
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
  statusRow: { flexDirection: "row", gap: 8 },
  statusOption: { padding: 2, borderRadius: 8, borderWidth: 2, borderColor: "transparent" },
  statusOptionActive: { borderColor: Colors.light.accent },
  userChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: "#F1F3F5", marginRight: 8 },
  userChipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
});
