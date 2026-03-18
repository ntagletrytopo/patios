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
import { patiosApi, usersApi } from "@/lib/api";

export default function NewPatioScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const qc = useQueryClient();

  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");
  const [fase, setFase] = useState("");
  const [banco, setBanco] = useState("");
  const [poligono, setPoligono] = useState("");
  const [fechaPlanificada, setFechaPlanificada] = useState("");
  const [responsableId, setResponsableId] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [saving, setSaving] = useState(false);

  const usersQ = useQuery({ queryKey: ["users"], queryFn: usersApi.list });

  const handleCreate = async () => {
    if (!codigo.trim() || !nombre.trim() || !fase.trim() || !banco.trim()) {
      Alert.alert("Campos requeridos", "Código, nombre, fase y banco son obligatorios");
      return;
    }
    setSaving(true);
    try {
      await patiosApi.create({
        codigo: codigo.trim().toUpperCase(),
        nombre: nombre.trim(),
        fase: fase.trim(),
        banco: banco.trim(),
        poligono: poligono.trim() || undefined,
        fechaPlanificada: fechaPlanificada.trim() || undefined,
        responsableId: responsableId || undefined,
        observaciones: observaciones.trim() || undefined,
      });
      qc.invalidateQueries({ queryKey: ["patios"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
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
        <Text style={[styles.title, { color: C.text }]}>Nuevo Patio</Text>
        <TouchableOpacity onPress={handleCreate} disabled={saving} style={[styles.saveBtn, { backgroundColor: C.accent }]}>
          {saving ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={styles.saveBtnText}>Crear</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 24, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <Field label="Código *" value={codigo} onChangeText={setCodigo} placeholder="PLB-001" autoCapitalize="characters" />
        <Field label="Nombre *" value={nombre} onChangeText={setNombre} placeholder="Patio Norte Sector A" />
        <Field label="Fase *" value={fase} onChangeText={setFase} placeholder="Fase 1" />
        <Field label="Banco *" value={banco} onChangeText={setBanco} placeholder="Banco 3A" />
        <Field label="Polígono" value={poligono} onChangeText={setPoligono} placeholder="Ej: P-1234" />
        <Field
          label="Fecha Planificada"
          value={fechaPlanificada}
          onChangeText={setFechaPlanificada}
          placeholder="YYYY-MM-DD"
          keyboardType="numbers-and-punctuation"
        />

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Responsable</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.userList}
          >
            <Pressable
              onPress={() => setResponsableId("")}
              style={[
                styles.userChip,
                !responsableId && { backgroundColor: C.navy },
              ]}
            >
              <Text style={[styles.userChipText, { color: !responsableId ? "#FFFFFF" : C.textSecondary }]}>
                Sin asignar
              </Text>
            </Pressable>
            {(usersQ.data ?? []).map(u => (
              <Pressable
                key={u.id}
                onPress={() => setResponsableId(u.id)}
                style={[
                  styles.userChip,
                  responsableId === u.id && { backgroundColor: C.navy },
                ]}
              >
                <Text style={[styles.userChipText, { color: responsableId === u.id ? "#FFFFFF" : C.textSecondary }]}>
                  {u.name.split(" ")[0]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <Field
          label="Observaciones"
          value={observaciones}
          onChangeText={setObservaciones}
          placeholder="Notas adicionales..."
          multiline
          numberOfLines={3}
        />
      </ScrollView>
    </View>
  );
}

function Field({ label, value, onChangeText, placeholder, multiline, numberOfLines, autoCapitalize, keyboardType }: {
  label: string; value: string; onChangeText: (t: string) => void;
  placeholder?: string; multiline?: boolean; numberOfLines?: number;
  autoCapitalize?: any; keyboardType?: any;
}) {
  const C = Colors.light;
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: C.textSecondary }]}>{label}</Text>
      <TextInput
        style={[
          styles.input,
          { borderColor: C.border, color: C.text },
          multiline && { minHeight: 80, textAlignVertical: "top", paddingTop: 12 },
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.textMuted}
        multiline={multiline}
        numberOfLines={numberOfLines}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E9ECEF",
    backgroundColor: "#FFFFFF",
  },
  backBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontFamily: "Inter_700Bold" },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  field: { gap: 6 },
  label: { fontSize: 13, fontFamily: "Inter_500Medium" },
  input: {
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    backgroundColor: "#FFFFFF",
  },
  userList: { flexGrow: 0 },
  userChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#F1F3F5",
    marginRight: 8,
  },
  userChipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
});
