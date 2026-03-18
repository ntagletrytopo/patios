import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import { tasksApi, type TaskStatus } from "@/lib/api";
import { TaskCard } from "@/components/TaskCard";

const STATUS_FILTERS: { label: string; value: TaskStatus | "all" | "mine" }[] = [
  { label: "Todas", value: "all" },
  { label: "Mis tareas", value: "mine" },
  { label: "Pendiente", value: "pendiente" },
  { label: "En progreso", value: "en_progreso" },
  { label: "Revisión", value: "en_revision" },
  { label: "Completada", value: "completada" },
];

export default function TasksScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "all" | "mine">("all");

  const { data: tasks, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => tasksApi.list(),
  });

  const filtered = (tasks ?? []).filter(t => {
    const matchesMine = statusFilter === "mine" ? t.responsableId === user?.id : true;
    const matchesStatus = statusFilter === "all" || statusFilter === "mine" || t.status === statusFilter;
    const q = search.toLowerCase();
    const matchesSearch = !q || t.nombre.toLowerCase().includes(q) || t.patioCodigo?.toLowerCase().includes(q) || t.patioNombre?.toLowerCase().includes(q);
    return matchesMine && matchesStatus && matchesSearch;
  });

  const topPad = isWeb ? 67 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.title, { color: C.text }]}>Tareas</Text>
        {isAdmin && (
          <TouchableOpacity
            onPress={() => router.push("/task/new")}
            style={[styles.addBtn, { backgroundColor: C.accent }]}
          >
            <Ionicons name="add" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>

      <View style={[styles.searchWrap, { borderColor: C.border }]}>
        <Ionicons name="search-outline" size={18} color={C.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: C.text }]}
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar por nombre o patio..."
          placeholderTextColor={C.textMuted}
        />
        {search ? (
          <Pressable onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={18} color={C.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <FlatList
        data={STATUS_FILTERS}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={i => i.value}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterList}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setStatusFilter(item.value)}
            style={[
              styles.filterChip,
              statusFilter === item.value
                ? { backgroundColor: C.navy }
                : { backgroundColor: C.backgroundSecondary, borderColor: C.border, borderWidth: 1 },
            ]}
          >
            <Text
              style={[
                styles.filterText,
                { color: statusFilter === item.value ? "#FFFFFF" : C.textSecondary },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        )}
      />

      <View style={styles.content}>
        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator color={C.accent} size="large" />
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.center}>
            <Ionicons name="checkmark-circle-outline" size={48} color={C.textMuted} />
            <Text style={[styles.emptyTitle, { color: C.textSecondary }]}>Sin tareas</Text>
            <Text style={[styles.emptyDesc, { color: C.textMuted }]}>No hay tareas que coincidan</Text>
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
  addBtn: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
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
  filterScroll: { flexGrow: 0, flexShrink: 0 },
  filterList: { paddingHorizontal: 16, gap: 8, paddingBottom: 12 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, alignSelf: "flex-start" },
  filterText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  content: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  emptyDesc: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
});
