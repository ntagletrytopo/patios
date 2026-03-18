import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";

function SettingRow({ icon, label, value, onPress, danger = false }: {
  icon: string; label: string; value?: string;
  onPress?: () => void; danger?: boolean;
}) {
  const C = Colors.light;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      style={styles.settingRow}
      activeOpacity={0.7}
    >
      <View style={[styles.settingIcon, { backgroundColor: danger ? C.errorBg : C.backgroundSecondary }]}>
        <Ionicons name={icon as any} size={18} color={danger ? C.error : C.textSecondary} />
      </View>
      <View style={styles.settingContent}>
        <Text style={[styles.settingLabel, { color: danger ? C.error : C.text }]}>{label}</Text>
        {value && <Text style={[styles.settingValue, { color: C.textMuted }]}>{value}</Text>}
      </View>
      {onPress && <Ionicons name="chevron-forward" size={16} color={C.textMuted} />}
    </TouchableOpacity>
  );
}

export default function ProfileScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { user, logout } = useAuth();
  const isAdmin = user?.role === "admin";

  const topPad = isWeb ? 67 : insets.top;

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <ScrollView
      style={{ backgroundColor: C.background }}
      contentContainerStyle={{ paddingTop: topPad + 16, paddingBottom: isWeb ? 34 : insets.bottom + 90 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Profile Header */}
      <View style={[styles.profileHeader, { backgroundColor: C.primary }]}>
        <View style={[styles.avatar, { backgroundColor: C.accent }]}>
          <Text style={styles.avatarText}>
            {user?.name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()}
          </Text>
        </View>
        <Text style={styles.userName}>{user?.name}</Text>
        <Text style={styles.userEmail}>{user?.email}</Text>
        <View style={[styles.rolePill, { backgroundColor: isAdmin ? C.accent + "30" : "rgba(255,255,255,0.15)" }]}>
          <Ionicons name={isAdmin ? "shield-outline" : "construct-outline"} size={12} color={isAdmin ? C.accent : "rgba(255,255,255,0.8)"} />
          <Text style={[styles.roleText, { color: isAdmin ? C.accent : "rgba(255,255,255,0.8)" }]}>
            {isAdmin ? "Administrador" : "Usuario Terreno"}
          </Text>
        </View>
      </View>

      {/* Admin Section */}
      {isAdmin && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: C.textMuted }]}>ADMINISTRACIÓN</Text>
          <View style={[styles.card, { backgroundColor: "#FFFFFF" }]}>
            <SettingRow
              icon="people-outline"
              label="Gestión de Usuarios"
              value="Crear, editar y gestionar accesos"
              onPress={() => router.push("/admin/users")}
            />
            <View style={[styles.divider, { backgroundColor: C.border }]} />
            <SettingRow
              icon="analytics-outline"
              label="Dashboard Administrador"
              value="Métricas y estadísticas"
              onPress={() => router.push("/(tabs)")}
            />
          </View>
        </View>
      )}

      {/* Info Section */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: C.textMuted }]}>INFORMACIÓN</Text>
        <View style={[styles.card, { backgroundColor: "#FFFFFF" }]}>
          <SettingRow icon="mail-outline" label="Correo" value={user?.email} />
          <View style={[styles.divider, { backgroundColor: C.border }]} />
          <SettingRow icon="shield-outline" label="Rol" value={isAdmin ? "Administrador" : "Terreno"} />
          <View style={[styles.divider, { backgroundColor: C.border }]} />
          <SettingRow
            icon="time-outline"
            label="Miembro desde"
            value={user ? new Date(user.createdAt).toLocaleDateString("es-CL") : "—"}
          />
        </View>
      </View>

      {/* App Info */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: C.textMuted }]}>APLICACIÓN</Text>
        <View style={[styles.card, { backgroundColor: "#FFFFFF" }]}>
          <SettingRow icon="diamond-outline" label="Minera Los Pelambres" value="Control de Patios de Perforación" />
          <View style={[styles.divider, { backgroundColor: C.border }]} />
          <SettingRow icon="code-outline" label="Versión" value="1.0.0 MVP" />
        </View>
      </View>

      {/* Logout */}
      <View style={[styles.section, { paddingHorizontal: 16 }]}>
        <Pressable
          onPress={handleLogout}
          style={({ pressed }) => [
            styles.logoutBtn,
            { backgroundColor: C.errorBg, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Ionicons name="log-out-outline" size={20} color={C.error} />
          <Text style={[styles.logoutText, { color: C.error }]}>Cerrar Sesión</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  profileHeader: {
    alignItems: "center",
    padding: 24,
    paddingBottom: 32,
    marginHorizontal: 16,
    borderRadius: 16,
    marginBottom: 20,
    gap: 6,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  avatarText: { color: "#FFFFFF", fontSize: 24, fontFamily: "Inter_700Bold" },
  userName: { color: "#FFFFFF", fontSize: 20, fontFamily: "Inter_700Bold" },
  userEmail: { color: "rgba(255,255,255,0.6)", fontSize: 13, fontFamily: "Inter_400Regular" },
  rolePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 14,
    marginTop: 4,
  },
  roleText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 0.8, paddingHorizontal: 20, marginBottom: 8 },
  card: { marginHorizontal: 16, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: "#E9ECEF" },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  settingIcon: { width: 36, height: 36, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  settingContent: { flex: 1 },
  settingLabel: { fontSize: 14, fontFamily: "Inter_500Medium" },
  settingValue: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  divider: { height: 1, marginLeft: 62 },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 16,
    borderRadius: 12,
  },
  logoutText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
