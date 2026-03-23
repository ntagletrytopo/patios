import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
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
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import { patiosApi, type Patio, type PatioStatus } from "@/lib/api";
import { PatioCard } from "@/components/PatioCard";
import { StatusChip } from "@/components/StatusChip";

const STATUS_FILTERS: { label: string; value: PatioStatus | "all" }[] = [
  { label: "Todos", value: "all" },
  { label: "Planificado", value: "planificado" },
  { label: "Ejecución", value: "en_ejecucion" },
  { label: "Observado", value: "observado" },
  { label: "Entregado", value: "entregado" },
];

function AddPatioModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const C = Colors.light;
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState<string | null>(null);

  const { data: available, isLoading } = useQuery({
    queryKey: ["patios-available"],
    queryFn: () => patiosApi.listAvailable(),
    enabled: visible,
  });

  const addMutation = useMutation({
    mutationFn: (patioId: string) => patiosApi.addToPortfolio(patioId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["patios"] });
      qc.invalidateQueries({ queryKey: ["patios-available"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const filtered = (available ?? []).filter(p => {
    const q = search.toLowerCase();
    return !q || p.nombre.toLowerCase().includes(q) || p.codigo.toLowerCase().includes(q);
  });

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.modalContainer, { backgroundColor: C.background }]}>
        {/* Handle bar */}
        <View style={[styles.modalHandle, { backgroundColor: C.border }]} />

        {/* Header */}
        <View style={[styles.modalHeader, { borderBottomColor: C.border }]}>
          <View>
            <Text style={[styles.modalTitle, { color: C.text }]}>Agregar Patio</Text>
            <Text style={[styles.modalSubtitle, { color: C.textMuted }]}>Selecciona un patio para agregar a tu portafolio</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={[styles.modalClose, { backgroundColor: C.backgroundSecondary }]}>
            <Ionicons name="close" size={20} color={C.text} />
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={[styles.modalSearch, { borderColor: C.border }]}>
          <Ionicons name="search-outline" size={18} color={C.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: C.text }]}
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar patio..."
            placeholderTextColor={C.textMuted}
            autoFocus
          />
          {search ? (
            <Pressable onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={18} color={C.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* Content */}
        {isLoading ? (
          <View style={styles.modalCenter}>
            <ActivityIndicator color={C.accent} size="large" />
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.modalCenter}>
            <Ionicons name="checkmark-circle-outline" size={52} color={C.textMuted} />
            <Text style={[styles.emptyTitle, { color: C.textSecondary }]}>
              {search ? "Sin resultados" : "Ya tienes todos los patios"}
            </Text>
            <Text style={[styles.emptyDesc, { color: C.textMuted }]}>
              {search ? "Intenta con otro término" : "No hay más patios planificados disponibles"}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={p => p.id}
            contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 24 }}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const isAdding = adding === item.id || addMutation.isPending;
              return (
                <View style={[styles.availableCard, { backgroundColor: "#FFFFFF", borderColor: C.border }]}>
                  <View style={styles.availableCardInfo}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <Text style={[styles.availableCode, { color: C.textMuted }]}>{item.codigo}</Text>
                      <StatusChip type="patio" value={item.status} size="sm" />
                    </View>
                    <Text style={[styles.availableName, { color: C.text }]}>{item.nombre}</Text>
                    {item.fechaPlanificada && (
                      <Text style={[styles.availableMeta, { color: C.textMuted }]}>
                        <Ionicons name="calendar-outline" size={12} /> {new Date(item.fechaPlanificada).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" })}
                      </Text>
                    )}
                  </View>
                  <TouchableOpacity
                    onPress={async () => {
                      setAdding(item.id);
                      try { await addMutation.mutateAsync(item.id); } finally { setAdding(null); }
                    }}
                    disabled={isAdding}
                    style={[styles.addToPortfolioBtn, { backgroundColor: C.accent, opacity: isAdding ? 0.5 : 1 }]}
                  >
                    {isAdding && adding === item.id ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="add" size={16} color="#FFFFFF" />
                        <Text style={styles.addToPortfolioBtnText}>Agregar</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              );
            }}
          />
        )}
      </View>
    </Modal>
  );
}

function RemovePortfolioModal({
  patio,
  visible,
  onClose,
}: {
  patio: Patio | null;
  visible: boolean;
  onClose: () => void;
}) {
  const C = Colors.light;
  const qc = useQueryClient();
  const [loading, setLoading] = useState(false);

  if (!patio) return null;

  const handleRemove = async () => {
    setLoading(true);
    try {
      await patiosApi.removeFromPortfolio(patio.id);
      qc.invalidateQueries({ queryKey: ["patios"] });
      qc.invalidateQueries({ queryKey: ["patios-available"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.confirmSheet, { backgroundColor: "#FFFFFF" }]} onPress={e => e.stopPropagation()}>
          <View style={[styles.confirmIconWrap, { backgroundColor: "#FFF0F0" }]}>
            <Ionicons name="folder-open-outline" size={32} color="#E53E3E" />
          </View>
          <Text style={[styles.confirmTitle, { color: C.text }]}>Quitar del portafolio</Text>
          <Text style={[styles.confirmDesc, { color: C.textMuted }]}>
            ¿Quitar <Text style={{ fontFamily: "Inter_600SemiBold", color: C.text }}>{patio.nombre}</Text> de tu portafolio?
            Podrás volver a agregarlo cuando quieras.
          </Text>
          <View style={styles.confirmActions}>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.confirmBtn, { backgroundColor: C.backgroundSecondary }]}
            >
              <Text style={[styles.confirmBtnText, { color: C.textSecondary }]}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleRemove}
              disabled={loading}
              style={[styles.confirmBtn, { backgroundColor: "#E53E3E", opacity: loading ? 0.6 : 1 }]}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={[styles.confirmBtnText, { color: "#FFF" }]}>Quitar</Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function PatiosScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const isEjecucion = user?.role === "ejecucion" || user?.role === "terreno";

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PatioStatus | "all">("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<Patio | null>(null);
  const [softDeleteTarget, setSoftDeleteTarget] = useState<Patio | null>(null);
  const [hardDeleteTarget, setHardDeleteTarget] = useState<Patio | null>(null);
  const qc = useQueryClient();

  const { data: patios, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["patios"],
    queryFn: () => patiosApi.list(),
  });

  const softDeleteMutation = useMutation({
    mutationFn: (id: string) => patiosApi.softDelete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["patios"] });
      setSoftDeleteTarget(null);
    },
  });

  const hardDeleteMutation = useMutation({
    mutationFn: (id: string) => patiosApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["patios"] });
      setHardDeleteTarget(null);
    },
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
        <View>
          <Text style={[styles.title, { color: C.text }]}>Patios</Text>
          {isEjecucion && (
            <Text style={[styles.subtitle, { color: C.textMuted }]}>Mi portafolio</Text>
          )}
        </View>
        {isAdmin && (
          <TouchableOpacity
            onPress={() => router.push("/patio/new")}
            style={[styles.addBtn, { backgroundColor: C.accent }]}
          >
            <Ionicons name="add" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        )}
        {isEjecucion && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <TouchableOpacity
              onPress={() => refetch()}
              style={styles.refreshBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              {isFetching ? (
                <ActivityIndicator size="small" color={C.accent} />
              ) : (
                <Ionicons name="refresh-outline" size={20} color={C.textSecondary} />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowAddModal(true)}
              style={[styles.addBtn, { backgroundColor: C.accent }]}
            >
              <Ionicons name="add" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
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
        ) : filtered.length === 0 && isEjecucion && !search && statusFilter === "all" && (patios ?? []).length === 0 ? (
          /* Ejecución-specific empty portfolio state */
          <View style={styles.center}>
            <View style={[styles.emptyIconWrap, { backgroundColor: C.backgroundSecondary }]}>
              <Ionicons name="folder-open-outline" size={40} color={C.textMuted} />
            </View>
            <Text style={[styles.emptyTitle, { color: C.textSecondary }]}>Portafolio vacío</Text>
            <Text style={[styles.emptyDesc, { color: C.textMuted }]}>
              Agrega los patios en los que trabajarás para comenzar a registrar actividades
            </Text>
            <TouchableOpacity
              onPress={() => setShowAddModal(true)}
              style={[styles.emptyAddBtn, { backgroundColor: C.accent }]}
            >
              <Ionicons name="add" size={20} color="#FFFFFF" />
              <Text style={styles.emptyAddBtnText}>Agregar patios</Text>
            </TouchableOpacity>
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
            renderItem={({ item }) => {
              const isDeleted = !!item.deletedAt;
              const isSoftConfirming = softDeleteTarget?.id === item.id;
              const isHardConfirming = hardDeleteTarget?.id === item.id;
              return (
                <View style={{ position: "relative" }}>
                  <PatioCard
                    patio={item}
                    isAdmin={isAdmin}
                    onPress={() => router.push({ pathname: "/patio/[id]", params: { id: item.id } })}
                  />

                  {/* Admin soft-delete action — only on non-deleted patios */}
                  {isAdmin && !isDeleted && (
                    isSoftConfirming ? (
                      <View style={[styles.confirmRow, { backgroundColor: C.backgroundSecondary, borderColor: C.border }]}>
                        <Text style={[styles.confirmText, { color: C.text }]}>¿Marcar como eliminado?</Text>
                        <TouchableOpacity
                          onPress={() => softDeleteMutation.mutate(item.id)}
                          disabled={softDeleteMutation.isPending}
                          style={[styles.confirmBtn, { backgroundColor: "#FEE2E2" }]}
                        >
                          {softDeleteMutation.isPending
                            ? <ActivityIndicator size="small" color="#DC2626" />
                            : <Text style={[styles.confirmBtnText, { color: "#DC2626" }]}>Eliminar</Text>
                          }
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setSoftDeleteTarget(null)}
                          style={[styles.confirmBtn, { backgroundColor: C.backgroundSecondary, borderWidth: 1, borderColor: C.border }]}
                        >
                          <Text style={[styles.confirmBtnText, { color: C.textSecondary }]}>Cancelar</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity
                        onPress={() => setSoftDeleteTarget(item)}
                        style={[styles.removeChip, { backgroundColor: "#FEF2F2", borderColor: "#FECACA" }]}
                        hitSlop={6}
                      >
                        <Ionicons name="trash-outline" size={13} color="#DC2626" />
                        <Text style={[styles.removeChipText, { color: "#DC2626" }]}>Eliminar</Text>
                      </TouchableOpacity>
                    )
                  )}

                  {/* Admin hard-delete action — only on soft-deleted patios */}
                  {isAdmin && isDeleted && (
                    isHardConfirming ? (
                      <View style={[styles.confirmRow, { backgroundColor: "#FEF2F2", borderColor: "#FECACA" }]}>
                        <Text style={[styles.confirmText, { color: "#991B1B" }]}>Esto eliminará todos los datos permanentemente.</Text>
                        <TouchableOpacity
                          onPress={() => hardDeleteMutation.mutate(item.id)}
                          disabled={hardDeleteMutation.isPending}
                          style={[styles.confirmBtn, { backgroundColor: "#DC2626" }]}
                        >
                          {hardDeleteMutation.isPending
                            ? <ActivityIndicator size="small" color="#FFFFFF" />
                            : <Text style={[styles.confirmBtnText, { color: "#FFFFFF" }]}>Eliminar definitivo</Text>
                          }
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setHardDeleteTarget(null)}
                          style={[styles.confirmBtn, { backgroundColor: C.backgroundSecondary, borderWidth: 1, borderColor: C.border }]}
                        >
                          <Text style={[styles.confirmBtnText, { color: C.textSecondary }]}>Cancelar</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <TouchableOpacity
                        onPress={() => setHardDeleteTarget(item)}
                        style={[styles.removeChip, { backgroundColor: "#FEF2F2", borderColor: "#FECACA" }]}
                        hitSlop={6}
                      >
                        <Ionicons name="skull-outline" size={13} color="#991B1B" />
                        <Text style={[styles.removeChipText, { color: "#991B1B" }]}>Eliminar definitivo</Text>
                      </TouchableOpacity>
                    )
                  )}

                  {isEjecucion && (
                    <>
                      {/* Delete — only if ejecución created this patio */}
                      {item.createdBy === user?.id && (
                        isSoftConfirming ? (
                          <View style={[styles.confirmRow, { backgroundColor: C.backgroundSecondary, borderColor: C.border }]}>
                            <Text style={[styles.confirmText, { color: C.text }]}>¿Eliminar este patio?</Text>
                            <TouchableOpacity
                              onPress={() => softDeleteMutation.mutate(item.id)}
                              disabled={softDeleteMutation.isPending}
                              style={[styles.confirmBtn, { backgroundColor: "#FEE2E2" }]}
                            >
                              {softDeleteMutation.isPending
                                ? <ActivityIndicator size="small" color="#DC2626" />
                                : <Text style={[styles.confirmBtnText, { color: "#DC2626" }]}>Eliminar</Text>
                              }
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => setSoftDeleteTarget(null)}
                              style={[styles.confirmBtn, { backgroundColor: C.backgroundSecondary, borderWidth: 1, borderColor: C.border }]}
                            >
                              <Text style={[styles.confirmBtnText, { color: C.textSecondary }]}>Cancelar</Text>
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <TouchableOpacity
                            onPress={() => setSoftDeleteTarget(item)}
                            style={[styles.removeChip, { backgroundColor: "#FEF2F2", borderColor: "#FECACA" }]}
                            hitSlop={6}
                          >
                            <Ionicons name="trash-outline" size={13} color="#DC2626" />
                            <Text style={[styles.removeChipText, { color: "#DC2626" }]}>Eliminar</Text>
                          </TouchableOpacity>
                        )
                      )}
                      {/* Remove from portfolio — hidden while delete confirm is showing */}
                      {!isSoftConfirming && (
                        <TouchableOpacity
                          onPress={() => setRemoveTarget(item)}
                          style={[styles.removeChip, { backgroundColor: C.backgroundSecondary, borderColor: C.border }]}
                          hitSlop={6}
                        >
                          <Ionicons name="folder-open-outline" size={13} color={C.textMuted} />
                          <Text style={[styles.removeChipText, { color: C.textMuted }]}>Quitar</Text>
                        </TouchableOpacity>
                      )}
                    </>
                  )}
                </View>
              );
            }}
            onRefresh={refetch}
            refreshing={isFetching}
            contentContainerStyle={{ paddingTop: 8, paddingBottom: isWeb ? 34 : insets.bottom + 90 }}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>

      {/* Add Patio Modal */}
      <AddPatioModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
      />

      {/* Remove from Portfolio Modal */}
      <RemovePortfolioModal
        patio={removeTarget}
        visible={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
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
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  subtitle: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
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
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  emptyIconWrap: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  emptyDesc: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  emptyAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 4,
  },
  emptyAddBtnText: { color: "#FFFFFF", fontSize: 15, fontFamily: "Inter_600SemiBold" },
  removeChip: {
    position: "absolute",
    top: 12,
    right: 28,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  removeChipText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  confirmRow: {
    marginHorizontal: 16,
    marginTop: -2,
    marginBottom: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    flexWrap: "wrap",
  },
  confirmText: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1, minWidth: 120 },
  confirmBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 70,
  },
  confirmBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  // Modal styles
  modalContainer: { flex: 1, paddingTop: 12 },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  modalSubtitle: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  modalSearch: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    margin: 16,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    backgroundColor: "#FFFFFF",
  },
  modalCenter: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  availableCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  availableCardInfo: { flex: 1, gap: 4 },
  availableCode: { fontSize: 12, fontFamily: "Inter_500Medium" },
  availableName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  availableMeta: { fontSize: 12, fontFamily: "Inter_400Regular" },
  addToPortfolioBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addToPortfolioBtnText: { color: "#FFFFFF", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  // Confirm modal styles
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  confirmSheet: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },
  confirmIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  confirmTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  confirmDesc: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  confirmActions: { flexDirection: "row", gap: 10, width: "100%", marginTop: 4 },
  confirmBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
