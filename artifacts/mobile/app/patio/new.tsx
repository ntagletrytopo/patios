import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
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
import { catalogoApi, patiosApi } from "@/lib/api";
import { DatePickerModal } from "@/components/DatePickerModal";

export default function NewPatioScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const qc = useQueryClient();

  const [nombre, setNombre] = useState("");
  const [fechaPlanificada, setFechaPlanificada] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [observaciones, setObservaciones] = useState("");
  const [saving, setSaving] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [durations, setDurations] = useState<Record<string, string>>({});

  const catalogoQ = useQuery({
    queryKey: ["catalogo"],
    queryFn: catalogoApi.list,
  });

  const catalogo = catalogoQ.data ?? [];

  useEffect(() => {
    if (catalogo.length > 0 && selectedIds.size === 0) {
      const allIds = new Set(catalogo.map(a => a.id));
      setSelectedIds(allIds);
      const defaultDurations: Record<string, string> = {};
      catalogo.forEach(a => { defaultDurations[a.id] = String(a.duracionHoras ?? 1); });
      setDurations(defaultDurations);
    }
  }, [catalogo]);

  const toggleActivity = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const toggleAll = () => {
    if (selectedIds.size === catalogo.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(catalogo.map(a => a.id)));
      const d: Record<string, string> = { ...durations };
      catalogo.forEach(a => { if (!d[a.id]) d[a.id] = String(a.duracionHoras ?? 1); });
      setDurations(d);
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const totalHoras = catalogo
    .filter(a => selectedIds.has(a.id))
    .reduce((sum, a) => sum + (parseInt(durations[a.id] ?? "1") || 1), 0);

  const handleCreate = async () => {
    if (!nombre.trim()) {
      Alert.alert("Campo requerido", "El nombre del patio es obligatorio");
      return;
    }
    if (selectedIds.size === 0) {
      Alert.alert("Sin actividades", "Debes seleccionar al menos una actividad");
      return;
    }
    const actividadesSeleccionadas = catalogo
      .filter(a => selectedIds.has(a.id))
      .map(a => ({
        catalogoId: a.id,
        nombre: a.nombre,
        descripcion: a.descripcion,
        duracionHoras: parseInt(durations[a.id] ?? "1") || 1,
        orden: a.orden,
      }));

    setSaving(true);
    try {
      await patiosApi.create({
        nombre: nombre.trim(),
        fechaPlanificada: fechaPlanificada.trim() || undefined,
        observaciones: observaciones.trim() || undefined,
        actividades: actividadesSeleccionadas,
      });
      qc.invalidateQueries({ queryKey: ["patios"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setSaving(false);
    }
  };

  const topPad = isWeb ? 12 : insets.top;
  const allSelected = selectedIds.size === catalogo.length && catalogo.length > 0;

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: "#FFFFFF" }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="close" size={24} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: C.text }]}>Nuevo Patio</Text>
        <TouchableOpacity
          onPress={handleCreate}
          disabled={saving}
          style={[styles.saveBtn, { backgroundColor: saving ? C.border : C.accent }]}
        >
          {saving
            ? <ActivityIndicator size="small" color="#FFF" />
            : <Text style={styles.saveBtnText}>Crear</Text>
          }
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: isWeb ? 32 : insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Basic Info */}
        <View style={[styles.section, { backgroundColor: "#FFFFFF", marginTop: 12 }]}>
          <Text style={[styles.sectionTitle, { color: C.textMuted }]}>INFORMACIÓN BÁSICA</Text>

          <Field
            label="Nombre del Patio *"
            value={nombre}
            onChangeText={setNombre}
            placeholder="Ej: Patio Norte Sector A"
          />

          <View style={styles.fieldDivider} />

          <View style={{ gap: 4 }}>
            <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Fecha Planificada</Text>
            <TouchableOpacity
              onPress={() => setShowDatePicker(true)}
              style={[styles.dateBtn, { borderColor: fechaPlanificada ? C.accent : C.border }]}
            >
              <Ionicons
                name="calendar-outline"
                size={18}
                color={fechaPlanificada ? C.accent : C.textMuted}
              />
              <Text style={[styles.dateBtnText, { color: fechaPlanificada ? C.text : C.textMuted }]}>
                {fechaPlanificada
                  ? new Date(fechaPlanificada + "T12:00:00").toLocaleDateString("es-CL", {
                      weekday: "long", day: "numeric", month: "long", year: "numeric",
                    })
                  : "Seleccionar fecha..."}
              </Text>
              {fechaPlanificada ? (
                <TouchableOpacity
                  onPress={e => { e.stopPropagation?.(); setFechaPlanificada(""); }}
                  hitSlop={10}
                >
                  <Ionicons name="close-circle" size={18} color={C.textMuted} />
                </TouchableOpacity>
              ) : (
                <Ionicons name="chevron-forward" size={16} color={C.textMuted} />
              )}
            </TouchableOpacity>
          </View>

          <DatePickerModal
            visible={showDatePicker}
            value={fechaPlanificada}
            onConfirm={date => { setFechaPlanificada(date); setShowDatePicker(false); }}
            onCancel={() => setShowDatePicker(false)}
          />

          <View style={styles.fieldDivider} />

          <Field
            label="Observaciones"
            value={observaciones}
            onChangeText={setObservaciones}
            placeholder="Notas adicionales..."
            multiline
            numberOfLines={3}
          />
        </View>

        {/* Duration Summary */}
        <View style={[styles.summaryBar, { backgroundColor: C.primary }]}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{selectedIds.size}</Text>
            <Text style={styles.summaryLabel}>Actividades</Text>
          </View>
          <View style={[styles.summaryDivider]} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>{totalHoras}</Text>
            <Text style={styles.summaryLabel}>Horas Totales</Text>
          </View>
        </View>

        {/* Activities Section */}
        <View style={[styles.section, { backgroundColor: "#FFFFFF", marginTop: 2 }]}>
          <View style={styles.activitiesHeader}>
            <Text style={[styles.sectionTitle, { color: C.textMuted }]}>ACTIVIDADES</Text>
            <TouchableOpacity onPress={toggleAll} style={[styles.toggleAllBtn, { borderColor: C.border }]}>
              <Ionicons
                name={allSelected ? "checkbox" : "square-outline"}
                size={16}
                color={allSelected ? C.accent : C.textMuted}
              />
              <Text style={[styles.toggleAllText, { color: allSelected ? C.accent : C.textMuted }]}>
                {allSelected ? "Deseleccionar todo" : "Seleccionar todo"}
              </Text>
            </TouchableOpacity>
          </View>

          {catalogoQ.isLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={C.accent} />
              <Text style={[styles.loadingText, { color: C.textMuted }]}>Cargando actividades...</Text>
            </View>
          ) : catalogo.length === 0 ? (
            <Text style={[styles.emptyText, { color: C.textMuted }]}>
              No hay actividades en el catálogo. Agrégalas desde Tareas → Catálogo.
            </Text>
          ) : (
            catalogo.map((act, idx) => {
              const isSelected = selectedIds.has(act.id);
              return (
                <View key={act.id}>
                  {idx > 0 && <View style={[styles.actDivider, { backgroundColor: C.border }]} />}
                  <View style={styles.actRow}>
                    <Pressable
                      onPress={() => toggleActivity(act.id)}
                      style={styles.actCheckbox}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons
                        name={isSelected ? "checkbox" : "square-outline"}
                        size={22}
                        color={isSelected ? C.accent : C.textMuted}
                      />
                    </Pressable>
                    <View style={styles.actInfo}>
                      <View style={[styles.actOrden, { backgroundColor: C.backgroundSecondary }]}>
                        <Text style={[styles.actOrdenText, { color: C.textMuted }]}>{act.orden}</Text>
                      </View>
                      <View style={styles.actNameWrap}>
                        <Text style={[styles.actName, { color: isSelected ? C.text : C.textMuted }]}>
                          {act.nombre}
                        </Text>
                        {act.descripcion ? (
                          <Text style={[styles.actDesc, { color: C.textMuted }]} numberOfLines={1}>
                            {act.descripcion}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    <View style={styles.actDuration}>
                      <TextInput
                        style={[
                          styles.durationInput,
                          {
                            borderColor: isSelected ? C.accent + "60" : C.border,
                            color: isSelected ? C.text : C.textMuted,
                            backgroundColor: isSelected ? "#FFFFFF" : C.backgroundSecondary,
                          },
                        ]}
                        value={durations[act.id] ?? "1"}
                        onChangeText={v => {
                          if (!isSelected) toggleActivity(act.id);
                          setDurations(prev => ({ ...prev, [act.id]: v.replace(/[^0-9]/g, "") }));
                        }}
                        keyboardType="numeric"
                        maxLength={3}
                        editable={isSelected}
                        selectTextOnFocus
                      />
                      <Text style={[styles.durationUnit, { color: C.textMuted }]}>h</Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Field({
  label, value, onChangeText, placeholder, multiline, numberOfLines, autoCapitalize, keyboardType,
}: {
  label: string; value: string; onChangeText: (t: string) => void;
  placeholder?: string; multiline?: boolean; numberOfLines?: number;
  autoCapitalize?: any; keyboardType?: any;
}) {
  const C = Colors.light;
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>{label}</Text>
      <TextInput
        style={[
          styles.fieldInput,
          { color: C.text },
          multiline && { minHeight: 72, textAlignVertical: "top", paddingTop: 10 },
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
  },
  backBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontFamily: "Inter_700Bold" },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  section: { borderRadius: 0, paddingHorizontal: 16, paddingVertical: 14 },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8, marginBottom: 12 },
  field: { gap: 4 },
  fieldLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  dateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
  },
  dateBtnText: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    textTransform: "capitalize",
  },
  fieldInput: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    paddingVertical: 8,
    borderBottomWidth: 0,
  },
  fieldDivider: { height: 1, backgroundColor: "#F1F3F5", marginVertical: 8 },
  summaryBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 0,
  },
  summaryItem: { flex: 1, alignItems: "center", gap: 2 },
  summaryValue: { color: "#FFFFFF", fontSize: 24, fontFamily: "Inter_700Bold" },
  summaryLabel: { color: "rgba(255,255,255,0.6)", fontSize: 11, fontFamily: "Inter_500Medium" },
  summaryDivider: { width: 1, height: 36, backgroundColor: "rgba(255,255,255,0.2)" },
  activitiesHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  toggleAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  toggleAllText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 16 },
  loadingText: { fontSize: 13, fontFamily: "Inter_400Regular" },
  emptyText: { fontSize: 13, fontFamily: "Inter_400Regular", padding: 16, textAlign: "center" },
  actRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, gap: 8 },
  actDivider: { height: 1 },
  actCheckbox: { flexShrink: 0 },
  actInfo: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  actOrden: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  actOrdenText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  actNameWrap: { flex: 1 },
  actName: { fontSize: 13, fontFamily: "Inter_500Medium", lineHeight: 18 },
  actDesc: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
  actDuration: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 0 },
  durationInput: {
    width: 46,
    height: 34,
    borderWidth: 1,
    borderRadius: 8,
    textAlign: "center",
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  durationUnit: { fontSize: 11, fontFamily: "Inter_400Regular" },
});
