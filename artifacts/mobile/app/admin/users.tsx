import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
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
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { usersApi, type User } from "@/lib/api";

function UserCard({ user, onEdit }: { user: User; onEdit: () => void }) {
  const C = Colors.light;
  const isAdmin = user.role === "admin";

  return (
    <View style={[styles.userCard, { backgroundColor: "#FFFFFF" }]}>
      <View style={[styles.userAvatar, { backgroundColor: isAdmin ? C.navy : C.backgroundSecondary }]}>
        <Text style={[styles.userAvatarText, { color: isAdmin ? C.accent : C.textSecondary }]}>
          {user.name.split(" ").map(n => n[0]).slice(0, 2).join("").toUpperCase()}
        </Text>
      </View>
      <View style={styles.userInfo}>
        <View style={styles.userNameRow}>
          <Text style={[styles.userName, { color: C.text }]}>{user.name}</Text>
          {!user.active && (
            <View style={[styles.inactiveBadge, { backgroundColor: C.backgroundSecondary }]}>
              <Text style={[styles.inactiveText, { color: C.textMuted }]}>Inactivo</Text>
            </View>
          )}
        </View>
        <Text style={[styles.userEmail, { color: C.textMuted }]}>{user.email}</Text>
        <View style={[styles.roleBadge, { backgroundColor: isAdmin ? C.navy + "20" : C.backgroundSecondary }]}>
          <Ionicons name={isAdmin ? "shield-outline" : "construct-outline"} size={12} color={isAdmin ? C.navy : C.textSecondary} />
          <Text style={[styles.roleText, { color: isAdmin ? C.navy : C.textSecondary }]}>
            {isAdmin ? "Administrador" : "Terreno"}
          </Text>
        </View>
      </View>
      <TouchableOpacity onPress={onEdit} style={styles.editBtn}>
        <Ionicons name="pencil-outline" size={18} color={C.textMuted} />
      </TouchableOpacity>
    </View>
  );
}

export default function UsersScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const qc = useQueryClient();

  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"admin" | "terreno">("terreno");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const { data: users, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["users"],
    queryFn: usersApi.list,
  });

  const openCreate = () => {
    setEditUser(null);
    setName("");
    setEmail("");
    setPassword("");
    setRole("terreno");
    setActive(true);
    setShowModal(true);
  };

  const openEdit = (u: User) => {
    setEditUser(u);
    setName(u.name);
    setEmail(u.email);
    setPassword("");
    setRole(u.role);
    setActive(u.active);
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!name.trim() || !email.trim()) {
      Alert.alert("Campos requeridos", "Nombre y correo son obligatorios");
      return;
    }
    if (!editUser && !password.trim()) {
      Alert.alert("Contraseña requerida", "Debes ingresar una contraseña para el nuevo usuario");
      return;
    }
    setSaving(true);
    try {
      if (editUser) {
        await usersApi.update(editUser.id, {
          name: name.trim(),
          email: email.trim(),
          role,
          active,
          ...(password.trim() ? { password } : {}),
        });
      } else {
        await usersApi.create({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
        });
      }
      qc.invalidateQueries({ queryKey: ["users"] });
      setShowModal(false);
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setSaving(false);
    }
  };

  const topPad = isWeb ? 67 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: C.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={C.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: C.text }]}>Usuarios</Text>
        <TouchableOpacity onPress={openCreate} style={[styles.addBtn, { backgroundColor: C.accent }]}>
          <Ionicons name="add" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.accent} size="large" />
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={u => u.id}
          renderItem={({ item }) => <UserCard user={item} onEdit={() => openEdit(item)} />}
          onRefresh={refetch}
          refreshing={isFetching}
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: isWeb ? 34 : insets.bottom + 20 }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Create/Edit Modal */}
      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: "#FFFFFF" }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: C.text }]}>
                {editUser ? "Editar Usuario" : "Nuevo Usuario"}
              </Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color={C.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.field}>
                <Text style={[styles.label, { color: C.textSecondary }]}>Nombre</Text>
                <TextInput
                  style={[styles.input, { borderColor: C.border, color: C.text }]}
                  value={name}
                  onChangeText={setName}
                  placeholder="Nombre completo"
                  placeholderTextColor={C.textMuted}
                />
              </View>
              <View style={styles.field}>
                <Text style={[styles.label, { color: C.textSecondary }]}>Correo</Text>
                <TextInput
                  style={[styles.input, { borderColor: C.border, color: C.text }]}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="usuario@lospelambres.cl"
                  placeholderTextColor={C.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
              <View style={styles.field}>
                <Text style={[styles.label, { color: C.textSecondary }]}>
                  {editUser ? "Contraseña (dejar vacío para no cambiar)" : "Contraseña *"}
                </Text>
                <TextInput
                  style={[styles.input, { borderColor: C.border, color: C.text }]}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={C.textMuted}
                  secureTextEntry
                />
              </View>
              <View style={styles.field}>
                <Text style={[styles.label, { color: C.textSecondary }]}>Rol</Text>
                <View style={styles.roleRow}>
                  <Pressable
                    onPress={() => setRole("terreno")}
                    style={[styles.roleOption, role === "terreno" && { backgroundColor: C.navy }]}
                  >
                    <Ionicons name="construct-outline" size={16} color={role === "terreno" ? "#FFFFFF" : C.textSecondary} />
                    <Text style={[styles.roleOptionText, { color: role === "terreno" ? "#FFFFFF" : C.textSecondary }]}>Terreno</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setRole("admin")}
                    style={[styles.roleOption, role === "admin" && { backgroundColor: C.navy }]}
                  >
                    <Ionicons name="shield-outline" size={16} color={role === "admin" ? "#FFFFFF" : C.textSecondary} />
                    <Text style={[styles.roleOptionText, { color: role === "admin" ? "#FFFFFF" : C.textSecondary }]}>Admin</Text>
                  </Pressable>
                </View>
              </View>
              {editUser && (
                <View style={styles.field}>
                  <TouchableOpacity
                    onPress={() => setActive(!active)}
                    style={[styles.toggleRow, { borderColor: C.border }]}
                  >
                    <Text style={[styles.toggleLabel, { color: C.text }]}>
                      {active ? "Usuario Activo" : "Usuario Inactivo"}
                    </Text>
                    <View style={[styles.toggle, { backgroundColor: active ? C.success : C.backgroundSecondary }]}>
                      <View style={[styles.toggleThumb, { transform: [{ translateX: active ? 18 : 0 }] }]} />
                    </View>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setShowModal(false)}
                style={[styles.modalBtn, { backgroundColor: C.backgroundSecondary }]}
              >
                <Text style={[styles.modalBtnText, { color: C.text }]}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSave}
                disabled={saving}
                style={[styles.modalBtn, { backgroundColor: C.accent, flex: 1 }]}
              >
                {saving ? <ActivityIndicator color="#FFF" size="small" /> : (
                  <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>
                    {editUser ? "Guardar" : "Crear"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: "#E9ECEF", backgroundColor: "#FFFFFF" },
  backBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontSize: 20, fontFamily: "Inter_700Bold" },
  addBtn: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  userCard: { flexDirection: "row", alignItems: "center", padding: 14, borderRadius: 12, borderWidth: 1, borderColor: "#E9ECEF", gap: 12 },
  userAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  userAvatarText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  userInfo: { flex: 1, gap: 3 },
  userNameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  userName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  inactiveBadge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 },
  inactiveText: { fontSize: 10, fontFamily: "Inter_500Medium" },
  userEmail: { fontSize: 12, fontFamily: "Inter_400Regular" },
  roleBadge: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  roleText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  editBtn: { padding: 8 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 20 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 24, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: "#E9ECEF" },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  modalBody: { padding: 24, gap: 14 },
  field: { gap: 6 },
  label: { fontSize: 13, fontFamily: "Inter_500Medium" },
  input: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, fontFamily: "Inter_400Regular", backgroundColor: "#F8F9FA" },
  roleRow: { flexDirection: "row", gap: 10 },
  roleOption: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, padding: 12, borderRadius: 10, backgroundColor: "#F1F3F5" },
  roleOptionText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  toggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14, borderWidth: 1.5, borderRadius: 10 },
  toggleLabel: { fontSize: 15, fontFamily: "Inter_500Medium" },
  toggle: { width: 44, height: 26, borderRadius: 13, padding: 2, justifyContent: "center" },
  toggleThumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#FFFFFF" },
  modalActions: { flexDirection: "row", gap: 12, padding: 24, paddingTop: 0 },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  modalBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
