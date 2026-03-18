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
import { patiosApi, type PatioStatus } from "@/lib/api";
import { PatioCard } from "@/components/PatioCard";

const STATUS_FILTERS: { label: string; value: PatioStatus | "all" }[] = [
  { label: "Todos", value: "all" },
  { label: "Planificado", value: "planificado" },
  { label: "Ejecución", value: "en_ejecucion" },
  { label: "Revisión", value: "en_revision" },
  { label: "Observado", value: "observado" },
  { label: "Entregado", value: "entregado" },
];

export default function PatiosScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PatioStatus | "all">("all");

  const { data: patios, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["patios"],
    queryFn: () => patiosApi.list(),
  });

  const filtered = (patios ?? []).filter(p => {
    const matchesStatus = statusFilter === "all" || p.status === statusFilter;
    const q = search.toLowerCase();
    const matchesSearch = !q || p.nombre.toLowerCase().includes(q) || p.codigo.toLowerCase().includes(q) || p.banco.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const topPad = isWeb ? 67 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={[styles.title, { color: C.text }]}>Patios</Text>
        {isAdmin && (
          <TouchableOpacity
            onPress={() => router.push("/patio/new")}
            style={[styles.addBtn, { backgroundColor: C.accent }]}
          >
            <Ionicons name="add" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>

      {/* Search */}
      <View style={[styles.searchWrap, { borderColor: C.border }]}>
        <Ionicons name="search-outline" size={18} color={C.textMuted} />
        <TextInput
          style={[styles.searchInput, { color: C.text }]}
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar por código, nombre, banco..."
          placeholderTextColor={C.textMuted}
        />
        {search ? (
          <Pressable onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={18} color={C.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {/* Filters */}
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
            <Ionicons name="grid-outline" size={48} color={C.textMuted} />
            <Text style={[styles.emptyTitle, { color: C.textSecondary }]}>Sin patios</Text>
            <Text style={[styles.emptyDesc, { color: C.textMuted }]}>
              {search ? "No hay resultados para la búsqueda" : "No hay patios disponibles"}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={p => p.id}
            renderItem={({ item }) => (
              <PatioCard
                patio={item}
                onPress={() => router.push({ pathname: "/patio/[id]", params: { id: item.id } })}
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
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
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
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  filterScroll: { flexGrow: 0, flexShrink: 0 },
  filterList: { paddingHorizontal: 16, gap: 8, paddingBottom: 12 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, alignSelf: "flex-start" },
  filterText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  content: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  emptyDesc: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
});
