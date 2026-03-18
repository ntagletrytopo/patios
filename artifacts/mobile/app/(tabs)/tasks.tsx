import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import { catalogoApi, tasksApi, type CatalogoActividad } from "@/lib/api";
import { TaskCard } from "@/components/TaskCard";

function AdminCatalogoView() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [newNombre, setNewNombre] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newHoras, setNewHoras] = useState("1");
  const [editItem, setEditItem] = useState<CatalogoActividad | null>(null);
  const [editNombre, setEditNombre] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editHoras, setEditHoras] = useState("1");
  const [excelBusy, setExcelBusy] = useState(false);

  const { data: actividades, isLoading } = useQuery({
    queryKey: ["catalogo"],
    queryFn: () => catalogoApi.list(),
  });

  const createMut = useMutation({
    mutationFn: (data: { nombre: string; descripcion?: string; duracionHoras: number }) => catalogoApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["catalogo"] });
      setShowAdd(false);
      setNewNombre("");
      setNewDesc("");
      setNewHoras("1");
    },
    onError: (e: any) => Alert.alert("Error", e.message),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { nombre?: string; descripcion?: string; duracionHoras?: number } }) =>
      catalogoApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["catalogo"] });
      setEditItem(null);
    },
    onError: (e: any) => Alert.alert("Error", e.message),
  });

  const openEdit = (item: CatalogoActividad) => {
    setEditItem(item);
    setEditNombre(item.nombre);
    setEditDesc(item.descripcion ?? "");
    setEditHoras(String(item.duracionHoras ?? 1));
  };

  const deleteMut = useMutation({
    mutationFn: (id: string) => catalogoApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["catalogo"] }),
    onError: (e: any) => Alert.alert("Error", e.message),
  });

  const filtered = (actividades ?? []).filter(a =>
    !search || a.nombre.toLowerCase().includes(search.toLowerCase())
  );

  const handleDownload = async () => {
    if (excelBusy) return;
    setExcelBusy(true);
    try {
      const res = await catalogoApi.downloadExcel();
      if (!res.ok) throw new Error("Error al descargar");
      const blob = await res.blob();

      if (isWeb) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "Actividades_Pelambres.xlsx";
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 200);
      } else {
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const base64 = (reader.result as string).split(",")[1];
            const uri = FileSystem.cacheDirectory + "Actividades_Pelambres.xlsx";
            await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
            if (await Sharing.isAvailableAsync()) {
              await Sharing.shareAsync(uri, {
                mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                dialogTitle: "Guardar Excel de Actividades",
              });
            } else {
              Alert.alert("Descargado", "Archivo guardado en caché del dispositivo.");
            }
          } catch (e: any) {
            Alert.alert("Error", e.message);
          } finally {
            setExcelBusy(false);
          }
        };
        reader.readAsDataURL(blob);
        return;
      }
    } catch (e: any) {
      Alert.alert("Error", e.message);
    } finally {
      setExcelBusy(false);
    }
  };

  const handleUpload = async () => {
    if (excelBusy) return;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel"],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      setExcelBusy(true);
      const res = await catalogoApi.importExcel(asset.uri, asset.name ?? "actividades.xlsx");
      qc.invalidateQueries({ queryKey: ["catalogo"] });
      Alert.alert("Importado", `Se importaron ${res.imported} actividades.`);
    } catch (e: any) {
      Alert.alert("Error al importar", e.message);
    } finally {
      setExcelBusy(false);
    }
  };

  const confirmDelete = (item: CatalogoActividad) => {
    Alert.alert(
      "Eliminar actividad",
      `¿Eliminar "${item.nombre}"?`,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Eliminar", style: "destructive", onPress: () => deleteMut.mutate(item.id) },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.title, { color: C.text }]}>Tareas</Text>
        <View style={styles.headerActions}>
          {excelBusy ? (
            <ActivityIndicator color={C.accent} size="small" style={{ marginRight: 8 }} />
          ) : (
            <>
              <TouchableOpacity
                onPress={handleDownload}
                style={[styles.iconBtn, { backgroundColor: C.info + "20" }]}
              >
                <Ionicons name="download-outline" size={20} color={C.info} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleUpload}
                style={[styles.iconBtn, { backgroundColor: C.info + "20" }]}
              >
                <Ionicons name="cloud-upload-outline" size={20} color={C.info} />
              </TouchableOpacity>
            </>
          )}
          <TouchableOpacity
            onPress={() => setShowAdd(true)}
            style={[styles.addBtn, { backgroundColor: C.accent }]}
          >
            <Ionicons name="add" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.searchWrap, { borderColor: C.border }]}>
        <Ionicons name="search-outline" size={18} color={C.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: C.text }]}
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar actividad..."
          placeholderTextColor={C.textMuted}
        />
        {search ? (
          <Pressable onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={18} color={C.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <View style={[styles.countBar, { borderBottomColor: C.border }]}>
        <Text style={[styles.countText, { color: C.textMuted }]}>
          {filtered.length} actividades disponibles
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.accent} size="large" />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="list-outline" size={48} color={C.textMuted} />
          <Text style={[styles.emptyTitle, { color: C.textSecondary }]}>Sin actividades</Text>
          <Text style={[styles.emptyDesc, { color: C.textMuted }]}>
            {search ? "No hay resultados" : "Agrega actividades al catálogo"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={a => a.id}
          contentContainerStyle={{ paddingTop: 4, paddingBottom: isWeb ? 34 : insets.bottom + 90 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={[styles.actividadCard, { backgroundColor: "#FFFFFF", borderColor: C.border }]}>
              <View style={[styles.ordenBadge, { backgroundColor: C.navy }]}>
                <Text style={styles.ordenText}>{item.orden}</Text>
              </View>
              <View style={styles.actividadInfo}>
                <Text style={[styles.actividadNombre, { color: C.text }]} numberOfLines={2}>
                  {item.nombre}
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
                  <View style={{ backgroundColor: C.info + "18", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
                    <Text style={{ fontSize: 11, color: C.info, fontFamily: "Inter_600SemiBold" }}>
                      {item.duracionHoras ?? 1} h
                    </Text>
                  </View>
                  {item.descripcion ? (
                    <Text style={[styles.actividadDesc, { color: C.textMuted, flex: 1 }]} numberOfLines={1}>
                      {item.descripcion}
                    </Text>
                  ) : null}
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: 2 }}>
                <TouchableOpacity
                  onPress={() => openEdit(item)}
                  style={styles.deleteBtn}
                  hitSlop={10}
                >
                  <Ionicons name="pencil-outline" size={17} color={C.info} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => confirmDelete(item)}
                  style={styles.deleteBtn}
                  hitSlop={10}
                >
                  <Ionicons name="trash-outline" size={18} color="#E53E3E" />
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      <Modal visible={showAdd} animationType="slide" transparent onRequestClose={() => setShowAdd(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: C.background, borderColor: C.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: C.text }]}>Nueva actividad</Text>
              <Pressable onPress={() => setShowAdd(false)}>
                <Ionicons name="close" size={22} color={C.textMuted} />
              </Pressable>
            </View>
            <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Nombre *</Text>
            <TextInput
              style={[styles.input, { borderColor: C.border, color: C.text }]}
              value={newNombre}
              onChangeText={setNewNombre}
              placeholder="Nombre de la actividad"
              placeholderTextColor={C.textMuted}
              autoFocus
            />
            <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Duración por defecto (horas)</Text>
            <TextInput
              style={[styles.input, { borderColor: C.border, color: C.text }]}
              value={newHoras}
              onChangeText={setNewHoras}
              placeholder="1"
              placeholderTextColor={C.textMuted}
              keyboardType="numeric"
            />
            <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Descripción (opcional)</Text>
            <TextInput
              style={[styles.input, styles.inputMulti, { borderColor: C.border, color: C.text }]}
              value={newDesc}
              onChangeText={setNewDesc}
              placeholder="Descripción breve..."
              placeholderTextColor={C.textMuted}
              multiline
              numberOfLines={3}
            />
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: C.accent, opacity: createMut.isPending ? 0.6 : 1 }]}
              onPress={() => {
                if (!newNombre.trim()) return Alert.alert("Error", "El nombre es obligatorio");
                const h = parseInt(newHoras) || 1;
                createMut.mutate({ nombre: newNombre.trim(), descripcion: newDesc.trim() || undefined, duracionHoras: h });
              }}
              disabled={createMut.isPending}
            >
              {createMut.isPending ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <Text style={styles.saveBtnText}>Agregar actividad</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={!!editItem} animationType="slide" transparent onRequestClose={() => setEditItem(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: C.background, borderColor: C.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: C.text }]}>Editar actividad</Text>
              <Pressable onPress={() => setEditItem(null)}>
                <Ionicons name="close" size={22} color={C.textMuted} />
              </Pressable>
            </View>
            <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Nombre *</Text>
            <TextInput
              style={[styles.input, { borderColor: C.border, color: C.text }]}
              value={editNombre}
              onChangeText={setEditNombre}
              placeholder="Nombre de la actividad"
              placeholderTextColor={C.textMuted}
            />
            <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Duración por defecto (horas)</Text>
            <TextInput
              style={[styles.input, { borderColor: C.border, color: C.text }]}
              value={editHoras}
              onChangeText={setEditHoras}
              placeholder="1"
              placeholderTextColor={C.textMuted}
              keyboardType="numeric"
            />
            <Text style={[styles.fieldLabel, { color: C.textSecondary }]}>Descripción (opcional)</Text>
            <TextInput
              style={[styles.input, styles.inputMulti, { borderColor: C.border, color: C.text }]}
              value={editDesc}
              onChangeText={setEditDesc}
              placeholder="Descripción breve..."
              placeholderTextColor={C.textMuted}
              multiline
              numberOfLines={3}
            />
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: C.accent, opacity: updateMut.isPending ? 0.6 : 1 }]}
              onPress={() => {
                if (!editNombre.trim()) return Alert.alert("Error", "El nombre es obligatorio");
                if (!editItem) return;
                const h = parseInt(editHoras) || 1;
                updateMut.mutate({ id: editItem.id, data: { nombre: editNombre.trim(), descripcion: editDesc.trim() || undefined, duracionHoras: h } });
              }}
              disabled={updateMut.isPending}
            >
              {updateMut.isPending ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <Text style={styles.saveBtnText}>Guardar cambios</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function TerrenoTasksView() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const topPad = isWeb ? 67 : insets.top;
  const { user } = useAuth();

  const [search, setSearch] = useState("");

  const { data: tasks, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["tasks", "mine"],
    queryFn: () => tasksApi.list({ assignedTo: user?.id }),
    enabled: !!user,
  });

  const filtered = (tasks ?? []).filter(t => {
    const q = search.toLowerCase();
    return !q || t.nombre.toLowerCase().includes(q) || (t.patioNombre ?? "").toLowerCase().includes(q);
  });

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.title, { color: C.text }]}>Mis Tareas</Text>
      </View>

      <View style={[styles.searchWrap, { borderColor: C.border }]}>
        <Ionicons name="search-outline" size={18} color={C.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: C.text }]}
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar tarea o patio..."
          placeholderTextColor={C.textMuted}
        />
        {search ? (
          <Pressable onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={18} color={C.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <View style={{ flex: 1 }}>
        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator color={C.accent} size="large" />
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.center}>
            <Ionicons name="checkmark-circle-outline" size={48} color={C.textMuted} />
            <Text style={[styles.emptyTitle, { color: C.textSecondary }]}>Sin tareas asignadas</Text>
            <Text style={[styles.emptyDesc, { color: C.textMuted }]}>No tienes tareas pendientes</Text>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={t => t.id}
            renderItem={({ item }) => (
              <TaskCard
                task={item}
                showPatio
                onPress={() => router.push({ pathname: "/task/[id]", params: { id: item.id } })}
              />
            )}
            onRefresh={refetch}
            refreshing={isFetching}
            contentContainerStyle={{ paddingTop: 8, paddingBottom: isWeb ? 34 : insets.bottom + 90 }}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </View>
  );
}

export default function TasksScreen() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  return isAdmin ? <AdminCatalogoView /> : <TerrenoTasksView />;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconBtn: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  addBtn: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    backgroundColor: "#FFFFFF",
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  countBar: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  countText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  emptyDesc: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
  actividadCard: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  ordenBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  ordenText: { color: "#FFFFFF", fontSize: 13, fontFamily: "Inter_700Bold" },
  actividadInfo: { flex: 1 },
  actividadNombre: { fontSize: 13, fontFamily: "Inter_600SemiBold", lineHeight: 18 },
  actividadDesc: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2, lineHeight: 16 },
  deleteBtn: { padding: 4 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalBox: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    padding: 24,
    paddingBottom: 40,
    gap: 8,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  fieldLabel: { fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 2 },
  input: {
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginBottom: 12,
  },
  inputMulti: { height: 80, textAlignVertical: "top" },
  saveBtn: {
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  saveBtnText: { color: "#FFF", fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
