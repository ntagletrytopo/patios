import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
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
import { patiosApi, tasksApi } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { ActivityItem } from "@/components/ActivityItem";
import { PatioCard } from "@/components/PatioCard";
import { TaskCard } from "@/components/TaskCard";
import { StatusChip } from "@/components/StatusChip";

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

export default function HomeScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const isWeb = Platform.OS === "web";

  const adminQ = useQuery({
    queryKey: ["dashboard", "admin"],
    queryFn: patiosApi.adminDashboard,
    enabled: !!user && isAdmin,
  });

  const userQ = useQuery({
    queryKey: ["dashboard", "user", user?.id],
    queryFn: patiosApi.userDashboard,
    enabled: !!user && !isAdmin,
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
    <ScrollView
      style={{ backgroundColor: C.background }}
      contentContainerStyle={{ paddingTop: topPad + 16, paddingBottom: isWeb ? 34 : insets.bottom + 90 }}
      refreshControl={<RefreshControl refreshing={q.isFetching} onRefresh={q.refetch} tintColor={C.accent} />}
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

      {/* Admin Dashboard */}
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

      {/* Ejecución Dashboard */}
      {!isAdmin && userQ.data && (
        <>
          <View style={styles.statsRow}>
            <StatCard label="Patios Activos" value={userQ.data.patiosActivos} icon="grid-outline" color="#E85D04" bg="#FFF3BF" />
            <StatCard label="Tareas Hoy" value={userQ.data.tareasAsignadasHoy} icon="today-outline" color="#1971C2" bg="#DBE4FF" />
            <StatCard label="Vencidas" value={userQ.data.tareasVencidas} icon="alert-circle-outline" color="#C92A2A" bg="#FFE3E3" />
            <StatCard label="Correcciones" value={userQ.data.pendientesCorreccion} icon="return-down-back-outline" color="#E67700" bg="#FFF3BF" />
          </View>

          {userQ.data.misPatios.length > 0 && (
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
          )}

          {userQ.data.misTareas.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: C.text }]}>Mis Tareas</Text>
                <TouchableOpacity onPress={() => router.push("/(tabs)/patios")}>
                  <Text style={[styles.seeAll, { color: C.accent }]}>Ver patios</Text>
                </TouchableOpacity>
              </View>
              {userQ.data.misTareas.slice(0, 4).map(t => (
                <TaskCard
                  key={t.id}
                  task={t}
                  showPatio
                  onPress={() => router.push({ pathname: "/task/[id]", params: { id: t.id } })}
                />
              ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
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
    gap: 4,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  statusStatValue: { fontSize: 24, fontFamily: "Inter_700Bold" },
  section: { marginBottom: 16 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  seeAll: { fontSize: 13, fontFamily: "Inter_500Medium" },
  card: {
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E9ECEF",
  },
  divider: { height: 1, marginVertical: 2 },
  emptyText: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", padding: 16 },
});
