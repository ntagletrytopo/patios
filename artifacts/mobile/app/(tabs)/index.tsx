import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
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
import { patiosApi, messagesApi, type AdminMessage, type Novedad } from "@/lib/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PatioCard } from "@/components/PatioCard";
import { TaskMessagesModal } from "@/components/TaskMessagesModal";

// ────────────────────────────────────────────────────────────────
//  KPI card (same for both roles)
// ────────────────────────────────────────────────────────────────
function KpiCard({
  label, value, icon, color, bg, accent, half,
}: {
  label: string; value: number; icon: string; color: string; bg: string;
  accent?: boolean; half?: boolean;
}) {
  const C = Colors.light;
  return (
    <View style={[
      styles.kpiCard,
      half ? styles.kpiCardHalf : styles.kpiCardQuarter,
      { borderColor: accent ? color + "50" : "#E9ECEF", borderWidth: accent ? 1.5 : 1 },
    ]}>
      <View style={[styles.kpiIconBox, { backgroundColor: bg }]}>
        <Ionicons name={icon as any} size={20} color={color} />
      </View>
      <Text style={[styles.kpiValue, { color: C.text }]}>{value}</Text>
      <Text style={[styles.kpiLabel, { color: C.textSecondary }]}>{label}</Text>
    </View>
  );
}

// ────────────────────────────────────────────────────────────────
//  Novedad row (admin "Novedades" feed)
// ────────────────────────────────────────────────────────────────
function novedadMeta(n: Novedad): { icon: string; color: string; bg: string } {
  if (n.tipo === "mensaje") return { icon: "chatbubble-ellipses", color: "#7C3AED", bg: "#EDE9FE" };
  switch (n.accion) {
    case "PATIO_CREATED":            return { icon: "add-circle",         color: "#1971C2", bg: "#DBE4FF" };
    case "PORTFOLIO_ADD":            return { icon: "albums",             color: "#0891B2", bg: "#CFFAFE" };
    case "PORTFOLIO_REMOVE":         return { icon: "albums-outline",     color: "#94A3B8", bg: "#F1F5F9" };
    case "TASK_STATUS_CHANGED":      return { icon: "flag",               color: "#E85D04", bg: "#FFF3BF" };
    case "TASK_CREATED":             return { icon: "list-circle-outline",color: "#1971C2", bg: "#DBE4FF" };
    case "TASK_STARTED":             return { icon: "play-circle",        color: "#16A34A", bg: "#DCFCE7" };
    case "TASK_COMPLETED":           return { icon: "checkmark-circle",   color: "#16A34A", bg: "#DCFCE7" };
    case "TASK_SUBMITTED_REVIEW":    return { icon: "paper-plane-outline",color: "#6741D9", bg: "#E5DBFF" };
    case "PATIO_STATUS_CHANGED":     return { icon: "swap-horizontal",    color: "#E85D04", bg: "#FFF3BF" };
    case "PATIO_SUBMITTED_REVIEW":   return { icon: "paper-plane",        color: "#6741D9", bg: "#E5DBFF" };
    case "PATIO_SUBMITTED":          return { icon: "paper-plane",        color: "#6741D9", bg: "#E5DBFF" };
    default:                         return { icon: "ellipse-outline",    color: "#94A3B8", bg: "#F1F5F9" };
  }
}

function NovedadRow({ item, onOpenMessages, onDelete }: {
  item: Novedad;
  onOpenMessages?: (taskId: string, taskNombre: string) => void;
  onDelete?: (rawId: string) => void;
}) {
  const C = Colors.light;
  const [confirming, setConfirming] = React.useState(false);
  const { icon, color, bg } = novedadMeta(item);
  const d = new Date(item.createdAt);
  const timeLabel = d.toLocaleDateString("es-CL", { day: "2-digit", month: "short" }) +
    " " + d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });

  // Raw ID for delete = strip "msg_" prefix
  const rawId = item.id.startsWith("msg_") ? item.id.slice(4) : null;
  const canDelete = item.tipo === "mensaje" && !!rawId && !!onDelete;

  const handleRowPress = () => {
    if (confirming) { setConfirming(false); return; }
    if (item.tipo === "mensaje" && item.taskId && onOpenMessages) {
      onOpenMessages(item.taskId, item.descripcion.replace('Mensaje en "', '').replace('"', ''));
    }
  };

  return (
    <View style={[
      styles.novedadRow,
      { borderBottomColor: C.border, backgroundColor: confirming ? "#FFF5F5" : "#FFFFFF" },
    ]}>
      <TouchableOpacity
        activeOpacity={item.tipo === "mensaje" ? 0.7 : 1}
        onPress={handleRowPress}
        style={{ flexDirection: "row", flex: 1, gap: 12, alignItems: "flex-start" }}
      >
        <View style={[styles.novedadIcon, { backgroundColor: bg }]}>
          <Ionicons name={icon as any} size={16} color={color} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <Text style={[styles.novedadUser, { color: C.text }]} numberOfLines={1}>
              {item.userNombre ?? "Sistema"}
              {item.tipo === "mensaje" && (
                <Text style={{ color, fontFamily: "Inter_400Regular" }}> · Mensaje</Text>
              )}
            </Text>
            <Text style={[styles.novedadTime, { color: C.textMuted }]}>{timeLabel}</Text>
          </View>
          <Text style={[styles.novedadDesc, { color: C.textSecondary }]} numberOfLines={2}>
            {item.descripcion}
          </Text>
          {item.tipo === "mensaje" && item.content && (
            <Text style={[styles.novedadContent, { color: C.textMuted, backgroundColor: "#7C3AED10" }]} numberOfLines={2}>
              "{item.content}"
            </Text>
          )}
        </View>
      </TouchableOpacity>

      {/* Delete action — only for messages */}
      {canDelete && (
        <View style={styles.deleteCol}>
          {confirming ? (
            <View style={styles.confirmRow}>
              <TouchableOpacity
                onPress={() => { onDelete!(rawId!); setConfirming(false); }}
                style={[styles.confirmBtn, { backgroundColor: "#FEE2E2" }]}
              >
                <Text style={[styles.confirmBtnText, { color: "#C92A2A" }]}>Eliminar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setConfirming(false)}
                style={[styles.confirmBtn, { backgroundColor: C.backgroundSecondary }]}
              >
                <Text style={[styles.confirmBtnText, { color: C.textMuted }]}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => setConfirming(true)}
              style={styles.trashBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="trash-outline" size={16} color={C.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

// ────────────────────────────────────────────────────────────────
//  Admin message row (ejecución inbox)
// ────────────────────────────────────────────────────────────────
function AdminMsgRow({ msg, onPress }: { msg: AdminMessage; onPress: () => void }) {
  const C = Colors.light;
  const d = new Date(msg.createdAt);
  const label = d.toLocaleDateString("es-CL", { day: "2-digit", month: "short" }) +
    " " + d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.75} style={[styles.novedadRow, { borderBottomColor: C.border }]}>
      <View style={[styles.novedadIcon, { backgroundColor: C.accent + "20" }]}>
        <Ionicons name="shield-half-outline" size={16} color={C.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <Text style={[styles.novedadUser, { color: C.text }]} numberOfLines={1}>
            {msg.senderNombre}
            <Text style={{ color: C.accent, fontFamily: "Inter_400Regular" }}> · Admin</Text>
          </Text>
          <Text style={[styles.novedadTime, { color: C.textMuted }]}>{label}</Text>
        </View>
        {msg.taskNombre && (
          <Text style={[styles.novedadDesc, { color: C.textMuted }]} numberOfLines={1}>
            Actividad: {msg.taskNombre}
          </Text>
        )}
        <Text style={[styles.novedadContent, { color: C.textSecondary, backgroundColor: C.accent + "10" }]} numberOfLines={2}>
          "{msg.content}"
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

  const [msgModal, setMsgModal] = useState<{ taskId: string; taskNombre: string } | null>(null);
  const [novedadesClearedAt, setNovedadesClearedAt] = useState(0);
  const [adminMsgsClearedAt, setAdminMsgsClearedAt] = useState(0);
  const qc = useQueryClient();

  // Load "cleared at" timestamps from local storage
  useEffect(() => {
    if (!user) return;
    AsyncStorage.getItem(`novedades_cleared_${user.id}`).then(v => {
      if (v) setNovedadesClearedAt(parseInt(v));
    });
    AsyncStorage.getItem(`adminmsgs_cleared_${user.id}`).then(v => {
      if (v) setAdminMsgsClearedAt(parseInt(v));
    });
  }, [user?.id]);

  const clearNovedades = () => {
    const now = Date.now();
    setNovedadesClearedAt(now);
    if (user) AsyncStorage.setItem(`novedades_cleared_${user.id}`, now.toString());
  };

  const clearAdminMsgs = () => {
    const now = Date.now();
    setAdminMsgsClearedAt(now);
    if (user) AsyncStorage.setItem(`adminmsgs_cleared_${user.id}`, now.toString());
  };

  const deleteMsgMut = useMutation({
    mutationFn: (msgId: string) => messagesApi.deleteMessage(msgId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard", "admin"] });
    },
  });

  const adminQ = useQuery({
    queryKey: ["dashboard", "admin"],
    queryFn: patiosApi.adminDashboard,
    enabled: !!user && isAdmin,
    refetchInterval: 30000,
  });

  const userQ = useQuery({
    queryKey: ["dashboard", "user", user?.id],
    queryFn: patiosApi.userDashboard,
    enabled: !!user && !isAdmin,
  });

  const adminMsgsQ = useQuery({
    queryKey: ["admin-inbox", user?.id],
    queryFn: () => messagesApi.adminInbox(user!.id),
    enabled: !!user && !isAdmin,
    refetchInterval: 15000,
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
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <TouchableOpacity
              onPress={() => { q.refetch(); if (!isAdmin) adminMsgsQ.refetch(); }}
              style={styles.headerRefreshBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              {q.isFetching ? (
                <ActivityIndicator size="small" color={C.accent} />
              ) : (
                <Ionicons name="refresh-outline" size={20} color={C.textSecondary} />
              )}
            </TouchableOpacity>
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
        </View>

        {/* ── Admin Dashboard ───────────────────────────────── */}
        {isAdmin && adminQ.data && (() => {
          const { kpis, novedades: rawNovedades } = adminQ.data;
          const novedades = rawNovedades.filter(n => new Date(n.createdAt).getTime() > novedadesClearedAt);
          return (
            <>
              {/* KPI grid — primera fila: Total + Activos */}
              <View style={styles.kpiRow}>
                <KpiCard
                  label="Total Patios"
                  value={kpis.total}
                  icon="grid"
                  color="#0F1A2E"
                  bg="#E2E8F0"
                  half
                />
                <KpiCard
                  label="Activos"
                  value={kpis.activos}
                  icon="construct-outline"
                  color="#E85D04"
                  bg="#FFF3BF"
                  accent={kpis.activos > 0}
                  half
                />
              </View>

              {/* KPI grid — segunda fila: Planificados / En Revisión / Finalizados / Atrasados */}
              <View style={styles.kpiGrid}>
                <KpiCard
                  label="Planificados"
                  value={kpis.planificados}
                  icon="calendar-outline"
                  color="#1971C2"
                  bg="#DBE4FF"
                />
                <KpiCard
                  label="En Revisión"
                  value={kpis.enRevision}
                  icon="eye-outline"
                  color="#6741D9"
                  bg="#E5DBFF"
                  accent={kpis.enRevision > 0}
                />
                <KpiCard
                  label="Finalizados"
                  value={kpis.finalizados}
                  icon="checkmark-circle-outline"
                  color="#16A34A"
                  bg="#DCFCE7"
                />
                <KpiCard
                  label="Atrasados"
                  value={kpis.atrasados}
                  icon="warning-outline"
                  color="#C92A2A"
                  bg="#FFE3E3"
                  accent={kpis.atrasados > 0}
                />
              </View>

              {/* Novedades */}
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: C.text }]}>Novedades</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    {novedades.length > 0 && (
                      <View style={[styles.badge, { backgroundColor: C.navy }]}>
                        <Text style={styles.badgeText}>{novedades.length}</Text>
                      </View>
                    )}
                    {rawNovedades.length > 0 && (
                      <TouchableOpacity onPress={clearNovedades} style={styles.clearBtn}>
                        <Ionicons name="trash-outline" size={13} color={C.textMuted} />
                        <Text style={[styles.clearBtnText, { color: C.textMuted }]}>Limpiar</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                <View style={[styles.card, { backgroundColor: "#FFFFFF" }]}>
                  {novedades.length === 0 ? (
                    <View style={styles.emptyCenter}>
                      <Ionicons name="newspaper-outline" size={32} color={C.border} />
                      <Text style={[styles.emptyText, { color: C.textMuted }]}>
                        Sin novedades recientes
                      </Text>
                    </View>
                  ) : (
                    novedades.map(n => (
                      <NovedadRow
                        key={n.id}
                        item={n}
                        onOpenMessages={(taskId, taskNombre) => setMsgModal({ taskId, taskNombre })}
                        onDelete={(rawId) => deleteMsgMut.mutate(rawId)}
                      />
                    ))
                  )}
                </View>
              </View>
            </>
          );
        })()}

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
                <Text style={[styles.emptyText, { color: C.textMuted }]}>
                  No tienes patios en tu portafolio.
                </Text>
                <TouchableOpacity onPress={() => router.push("/(tabs)/patios")}>
                  <Text style={[styles.seeAll, { color: C.accent }]}>Agregar patio</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Mensajes del Admin */}
            {(() => {
              const allAdminMsgs = adminMsgsQ.data ?? [];
              const filteredAdminMsgs = allAdminMsgs.filter(m => new Date(m.createdAt).getTime() > adminMsgsClearedAt);
              return (
                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: C.text }]}>Mensajes del Administrador</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      {filteredAdminMsgs.length > 0 && (
                        <View style={[styles.badge, { backgroundColor: C.accent }]}>
                          <Text style={styles.badgeText}>{filteredAdminMsgs.length}</Text>
                        </View>
                      )}
                      {allAdminMsgs.length > 0 && (
                        <TouchableOpacity onPress={clearAdminMsgs} style={styles.clearBtn}>
                          <Ionicons name="trash-outline" size={13} color={C.textMuted} />
                          <Text style={[styles.clearBtnText, { color: C.textMuted }]}>Limpiar</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                  <View style={[styles.card, { backgroundColor: "#FFFFFF" }]}>
                    {adminMsgsQ.isLoading ? (
                      <ActivityIndicator color={C.accent} style={{ paddingVertical: 24 }} />
                    ) : filteredAdminMsgs.length === 0 ? (
                      <View style={styles.emptyCenter}>
                        <Ionicons name="chatbubble-ellipses-outline" size={32} color={C.border} />
                        <Text style={[styles.emptyText, { color: C.textMuted }]}>
                          Sin mensajes del administrador
                        </Text>
                      </View>
                    ) : (
                      filteredAdminMsgs.slice(0, 5).map(msg => (
                        <AdminMsgRow
                          key={msg.id}
                          msg={msg}
                          onPress={() => setMsgModal({
                            taskId: msg.taskId,
                            taskNombre: msg.taskNombre ?? "Actividad",
                          })}
                        />
                      ))
                    )}
                  </View>
                </View>
              );
            })()}
          </>
        )}
      </ScrollView>

      {/* Reply / message thread modal */}
      {msgModal && (
        <TaskMessagesModal
          visible={!!msgModal}
          onClose={() => setMsgModal(null)}
          taskId={msgModal.taskId}
          taskNombre={msgModal.taskNombre}
        />
      )}
    </>
  );
}

// ────────────────────────────────────────────────────────────────
//  Styles
// ────────────────────────────────────────────────────────────────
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
  headerRefreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },

  // ── KPI ──────────────────────────────────────────────────────
  kpiRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  kpiCard: {
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    gap: 6,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  kpiCardHalf: { flex: 1 },
  kpiCardQuarter: { width: "47%" },
  kpiIconBox: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  kpiValue: { fontSize: 26, fontFamily: "Inter_700Bold" },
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
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  badgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#FFFFFF" },

  // ── Cards ────────────────────────────────────────────────────
  card: { borderRadius: 14, overflow: "hidden", borderWidth: 1, borderColor: "#E9ECEF" },
  emptyCenter: { alignItems: "center", paddingVertical: 28, gap: 8 },
  emptyText: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center" },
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

  // ── Novedad rows ─────────────────────────────────────────────
  novedadRow: {
    flexDirection: "row",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    alignItems: "flex-start",
  },
  novedadIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  novedadUser: { fontSize: 13, fontFamily: "Inter_600SemiBold", flex: 1 },
  novedadTime: { fontSize: 11, fontFamily: "Inter_400Regular", flexShrink: 0 },
  novedadDesc: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 18 },
  novedadContent: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
    fontStyle: "italic",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 2,
  },
  // ── Clear button ─────────────────────────────────────────────
  clearBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: "#F1F5F9" },
  clearBtnText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  // ── Delete controls ──────────────────────────────────────────
  deleteCol: { justifyContent: "flex-start", paddingTop: 2, paddingLeft: 4 },
  trashBtn: { padding: 4 },
  confirmRow: { flexDirection: "column", gap: 4, alignItems: "flex-end" },
  confirmBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  confirmBtnText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
});
