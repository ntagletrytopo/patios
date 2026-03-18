import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import { patiosApi, messagesApi, type AdminMessage } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { ActivityItem } from "@/components/ActivityItem";
import { PatioCard } from "@/components/PatioCard";
import { StatusChip } from "@/components/StatusChip";
import { TaskMessagesModal } from "@/components/TaskMessagesModal";

// ────────────────────────────────────────────────────────────────
//  Shared stat card
// ────────────────────────────────────────────────────────────────
function StatCard({ label, value, icon, color, bg }: {
  label: string; value: number; icon: string; color: string; bg: string;
}) {
  const C = Colors.light;
  return (
    <View style={[styles.statCard, { backgroundColor: "#FFFFFF" }]}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon as any} size={20} color={color} />
      </View>
      <Text style={[styles.statValue, { color: C.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: C.textSecondary }]}>{label}</Text>
    </View>
  );
}

// ────────────────────────────────────────────────────────────────
//  KPI card (larger, accent-capable)
// ────────────────────────────────────────────────────────────────
function KpiCard({ label, value, icon, color, bg, accent }: {
  label: string; value: number; icon: string; color: string; bg: string; accent?: boolean;
}) {
  const C = Colors.light;
  return (
    <View style={[
      styles.kpiCard,
      { backgroundColor: "#FFFFFF", borderColor: accent ? color + "40" : "#E9ECEF", borderWidth: accent ? 1.5 : 1 },
    ]}>
      <View style={[styles.kpiIconBox, { backgroundColor: bg }]}>
        <Ionicons name={icon as any} size={22} color={color} />
      </View>
      <Text style={[styles.kpiValue, { color: C.text }]}>{value}</Text>
      <Text style={[styles.kpiLabel, { color: C.textSecondary }]}>{label}</Text>
    </View>
  );
}

// ────────────────────────────────────────────────────────────────
//  Admin message row
// ────────────────────────────────────────────────────────────────
function AdminMsgRow({ msg, onPress }: { msg: AdminMessage; onPress: () => void }) {
  const C = Colors.light;
  const d = new Date(msg.createdAt);
  const label = d.toLocaleDateString("es-CL", { day: "2-digit", month: "short" }) +
    " " + d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.75} style={[styles.msgRow, { borderBottomColor: C.border }]}>
      <View style={[styles.msgAvatar, { backgroundColor: C.accent + "20" }]}>
        <Ionicons name="shield-half-outline" size={16} color={C.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={[styles.msgSender, { color: C.text }]} numberOfLines={1}>
            {msg.senderNombre} <Text style={{ color: C.accent, fontFamily: "Inter_400Regular" }}>· Admin</Text>
          </Text>
          <Text style={[styles.msgTime, { color: C.textMuted }]}>{label}</Text>
        </View>
        {msg.taskNombre && (
          <Text style={[styles.msgTask, { color: C.textMuted }]} numberOfLines={1}>
            Actividad: {msg.taskNombre}
          </Text>
        )}
        <Text style={[styles.msgContent, { color: C.textSecondary }]} numberOfLines={2}>
          {msg.content}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

// ────────────────────────────────────────────────────────────────
//  Main home screen
// ────────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const isWeb = Platform.OS === "web";

  const [replyModal, setReplyModal] = useState<{ taskId: string; taskNombre: string } | null>(null);

  // ── Admin dashboard ──────────────────────────────────────────
  const adminQ = useQuery({
    queryKey: ["dashboard", "admin"],
    queryFn: patiosApi.adminDashboard,
    enabled: !!user && isAdmin,
  });

  // ── Ejecución dashboard ──────────────────────────────────────
  const userQ = useQuery({
    queryKey: ["dashboard", "user", user?.id],
    queryFn: patiosApi.userDashboard,
    enabled: !!user && !isAdmin,
  });

  // ── Admin messages for ejecución ────────────────────────────
  const adminMsgsQ = useQuery({
    queryKey: ["admin-inbox", user?.id],
    queryFn: () => messagesApi.adminInbox(user!.id),
    enabled: !!user && !isAdmin,
    refetchInterval: 30000,
  });

  const q = isAdmin ? adminQ : userQ;
  const topPad = isWeb ? 67 : insets.top;

  if (q.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: C.background }]}>
        <ActivityIndicator color={C.accent} size="large" />
      </View>
    );
  }

  return (
    <>
      <ScrollView
        style={{ backgroundColor: C.background }}
        contentContainerStyle={{ paddingTop: topPad + 16, paddingBottom: isWeb ? 34 : insets.bottom + 90 }}
        refreshControl={
          <RefreshControl
            refreshing={q.isFetching || (!isAdmin && adminMsgsQ.isFetching)}
            onRefresh={() => { q.refetch(); if (!isAdmin) adminMsgsQ.refetch(); }}
            tintColor={C.accent}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.greeting, { color: C.textMuted }]}>
              {new Date().toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" })}
            </Text>
            <Text style={[styles.userName, { color: C.text }]}>
              Hola, {user?.name.split(" ")[0]}
            </Text>
          </View>
          <View style={[styles.roleBadge, { backgroundColor: isAdmin ? C.navy : C.backgroundSecondary }]}>
            <Ionicons
              name={isAdmin ? "shield-outline" : "construct-outline"}
              size={14}
              color={isAdmin ? C.accent : C.textSecondary}
            />
            <Text style={[styles.roleText, { color: isAdmin ? C.accent : C.textSecondary }]}>
              {isAdmin ? "Administrador" : "Ejecución"}
            </Text>
          </View>
        </View>

        {/* ── Admin Dashboard ───────────────────────────────── */}
        {isAdmin && adminQ.data && (
          <>
            <View style={styles.statsGrid}>
              {Object.entries(adminQ.data.patiosPorEstado).slice(0, 4).map(([status, count]) => (
                <View key={status} style={[styles.statusStat, { backgroundColor: "#FFFFFF" }]}>
                  <Text style={[styles.statusStatValue, { color: C.text }]}>{count}</Text>
                  <StatusChip type="patio" value={status as any} size="sm" />
                </View>
              ))}
            </View>

            <View style={styles.statsRow}>
              <StatCard label="Tareas Total" value={adminQ.data.tareasTotal} icon="list-outline" color="#1971C2" bg="#DBE4FF" />
              <StatCard label="Vencidas" value={adminQ.data.tareasVencidas} icon="time-outline" color="#C92A2A" bg="#FFE3E3" />
              <StatCard label="Atrasados" value={adminQ.data.patiosAtrasados} icon="warning-outline" color="#E67700" bg="#FFF3BF" />
              <StatCard label="Revisión" value={adminQ.data.patiosListosRevision} icon="eye-outline" color="#6741D9" bg="#E5DBFF" />
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: C.text }]}>Últimos Movimientos</Text>
              </View>
              <View style={[styles.card, { backgroundColor: "#FFFFFF" }]}>
                {adminQ.data.ultimosMovimientos.length === 0 ? (
                  <Text style={[styles.emptyText, { color: C.textMuted }]}>Sin actividad reciente</Text>
                ) : (
                  adminQ.data.ultimosMovimientos.slice(0, 5).map((item, i) => (
                    <View key={item.id}>
                      <ActivityItem item={item} />
                      {i < Math.min(4, adminQ.data.ultimosMovimientos.length - 1) && (
                        <View style={[styles.divider, { backgroundColor: C.border }]} />
                      )}
                    </View>
                  ))
                )}
              </View>
            </View>
          </>
        )}

        {/* ── Ejecución Dashboard ───────────────────────────── */}
        {!isAdmin && userQ.data && (
          <>
            {/* KPIs */}
            <View style={styles.kpiGrid}>
              <KpiCard
                label="Planificados"
                value={userQ.data.kpis.planificados}
                icon="calendar-outline"
                color="#1971C2"
                bg="#DBE4FF"
              />
              <KpiCard
                label="Activos"
                value={userQ.data.kpis.activos}
                icon="construct-outline"
                color="#E85D04"
                bg="#FFF3BF"
                accent={userQ.data.kpis.activos > 0}
              />
              <KpiCard
                label="Entregados"
                value={userQ.data.kpis.entregados}
                icon="checkmark-circle-outline"
                color="#16A34A"
                bg="#DCFCE7"
              />
              <KpiCard
                label="Atrasados"
                value={userQ.data.kpis.atrasados}
                icon="warning-outline"
                color="#C92A2A"
                bg="#FFE3E3"
                accent={userQ.data.kpis.atrasados > 0}
              />
            </View>

            {/* Mis Patios */}
            {userQ.data.misPatios.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: C.text }]}>Mis Patios</Text>
                  <TouchableOpacity onPress={() => router.push("/(tabs)/patios")}>
                    <Text style={[styles.seeAll, { color: C.accent }]}>Ver todos</Text>
                  </TouchableOpacity>
                </View>
                {userQ.data.misPatios.slice(0, 3).map(p => (
                  <PatioCard
                    key={p.id}
                    patio={p}
                    onPress={() => router.push({ pathname: "/patio/[id]", params: { id: p.id } })}
                  />
                ))}
              </View>
            ) : (
              <View style={[styles.emptyCard, { backgroundColor: "#FFFFFF" }]}>
                <Ionicons name="grid-outline" size={36} color={C.border} />
                <Text style={[styles.emptyCardText, { color: C.textMuted }]}>
                  No tienes patios en tu portafolio.
                </Text>
                <TouchableOpacity onPress={() => router.push("/(tabs)/patios")}>
                  <Text style={[styles.seeAll, { color: C.accent }]}>Agregar patio</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Mensajes del Admin */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: C.text }]}>Mensajes del Administrador</Text>
                <View style={[styles.msgCountBadge, { backgroundColor: C.accent }]}>
                  <Text style={styles.msgCountText}>{(adminMsgsQ.data ?? []).length}</Text>
                </View>
              </View>
              <View style={[styles.card, { backgroundColor: "#FFFFFF" }]}>
                {adminMsgsQ.isLoading ? (
                  <ActivityIndicator color={C.accent} style={{ paddingVertical: 20 }} />
                ) : (adminMsgsQ.data ?? []).length === 0 ? (
                  <View style={styles.emptyMsgs}>
                    <Ionicons name="chatbubble-ellipses-outline" size={32} color={C.border} />
                    <Text style={[styles.emptyText, { color: C.textMuted }]}>
                      Sin mensajes del administrador
                    </Text>
                  </View>
                ) : (
                  (adminMsgsQ.data ?? []).slice(0, 5).map((msg, i) => (
                    <AdminMsgRow
                      key={msg.id}
                      msg={msg}
                      onPress={() => setReplyModal({
                        taskId: msg.taskId,
                        taskNombre: msg.taskNombre ?? "Actividad",
                      })}
                    />
                  ))
                )}
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* Reply modal for admin messages */}
      {replyModal && (
        <TaskMessagesModal
          visible={!!replyModal}
          onClose={() => setReplyModal(null)}
          taskId={replyModal.taskId}
          taskNombre={replyModal.taskNombre}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  greeting: { fontSize: 12, fontFamily: "Inter_400Regular", marginBottom: 2 },
  userName: { fontSize: 20, fontFamily: "Inter_700Bold" },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  roleText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },

  // ── Admin stats ──────────────────────────────────────────────
  statsRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  statIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  statValue: { fontSize: 22, fontFamily: "Inter_700Bold" },
  statLabel: { fontSize: 10, fontFamily: "Inter_500Medium", textAlign: "center" },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  statusStat: {
    width: "47%",
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  statusStatValue: { fontSize: 24, fontFamily: "Inter_700Bold" },

  // ── KPI grid (ejecución) ─────────────────────────────────────
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  kpiCard: {
    width: "47%",
    alignItems: "center",
    padding: 16,
    borderRadius: 14,
    gap: 8,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  kpiIconBox: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  kpiValue: { fontSize: 28, fontFamily: "Inter_700Bold" },
  kpiLabel: { fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "center" },

  // ── Sections ─────────────────────────────────────────────────
  section: { marginBottom: 20, paddingHorizontal: 16 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  seeAll: { fontSize: 13, fontFamily: "Inter_500Medium" },

  // ── Cards ────────────────────────────────────────────────────
  card: { borderRadius: 14, overflow: "hidden", borderWidth: 1, borderColor: "#E9ECEF" },
  divider: { height: 1 },
  emptyText: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", paddingVertical: 20, paddingHorizontal: 16 },

  emptyCard: {
    marginHorizontal: 16,
    marginBottom: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E9ECEF",
    alignItems: "center",
    gap: 10,
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  emptyCardText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },

  // ── Message rows ─────────────────────────────────────────────
  msgCountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  msgCountText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#FFFFFF" },
  msgRow: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    borderBottomWidth: 1,
  },
  msgAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  msgSender: { fontSize: 13, fontFamily: "Inter_600SemiBold", flex: 1 },
  msgTime: { fontSize: 11, fontFamily: "Inter_400Regular" },
  msgTask: { fontSize: 11, fontFamily: "Inter_400Regular" },
  msgContent: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  emptyMsgs: { alignItems: "center", paddingVertical: 24, gap: 8 },
});
