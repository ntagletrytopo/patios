import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";

export default function LoginScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError("Ingresa correo y contraseña");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await login(email.trim(), password);
    } catch (err: any) {
      setError(err.message ?? "Credenciales incorrectas");
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role: "admin" | "terreno") => {
    if (role === "admin") {
      setEmail("admin@lospelambres.cl");
      setPassword("admin123");
    } else {
      setEmail("pedro@lospelambres.cl");
      setPassword("terreno123");
    }
    setError(null);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: C.primary }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Header / Brand */}
      <View style={[styles.brand, { paddingTop: insets.top + 40 }]}>
        <View style={[styles.logoWrap, { backgroundColor: C.accent }]}>
          <Ionicons name="diamond" size={28} color="#FFFFFF" />
        </View>
        <Text style={styles.appName}>PATIOS APP</Text>
        <Text style={styles.appSub}>Minera Los Pelambres</Text>
        <Text style={styles.appDesc}>
          Control de Patios de Perforación
        </Text>
      </View>

      {/* Form */}
      <View style={[styles.form, { paddingBottom: insets.bottom + 24 }]}>
        <Text style={[styles.title, { color: C.text }]}>Iniciar Sesión</Text>

        {error && (
          <View style={[styles.errorBox, { backgroundColor: C.errorBg }]}>
            <Ionicons name="alert-circle-outline" size={16} color={C.error} />
            <Text style={[styles.errorText, { color: C.error }]}>{error}</Text>
          </View>
        )}

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Correo</Text>
          <View style={[styles.inputWrap, { borderColor: C.border }]}>
            <Ionicons name="mail-outline" size={18} color={C.textMuted} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { color: C.text }]}
              value={email}
              onChangeText={setEmail}
              placeholder="usuario@lospelambres.cl"
              placeholderTextColor={C.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: C.textSecondary }]}>Contraseña</Text>
          <View style={[styles.inputWrap, { borderColor: C.border }]}>
            <Ionicons name="lock-closed-outline" size={18} color={C.textMuted} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { color: C.text, flex: 1 }]}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={C.textMuted}
              secureTextEntry={!showPass}
            />
            <Pressable onPress={() => setShowPass(!showPass)} style={styles.eyeBtn}>
              <Ionicons name={showPass ? "eye-off-outline" : "eye-outline"} size={18} color={C.textMuted} />
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={handleLogin}
          disabled={loading}
          style={({ pressed }) => [
            styles.loginBtn,
            { backgroundColor: C.accent, opacity: pressed || loading ? 0.85 : 1 },
          ]}
        >
          {loading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.loginBtnText}>Ingresar</Text>
          )}
        </Pressable>

        {/* Demo credentials */}
        <View style={styles.demoSection}>
          <Text style={[styles.demoTitle, { color: C.textMuted }]}>— Accesos demo —</Text>
          <View style={styles.demoButtons}>
            <Pressable
              onPress={() => fillDemo("admin")}
              style={({ pressed }) => [
                styles.demoBtn,
                { backgroundColor: C.navyMid, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="shield-outline" size={14} color={C.accent} />
              <Text style={[styles.demoBtnText, { color: "#FFFFFF" }]}>Admin</Text>
            </Pressable>
            <Pressable
              onPress={() => fillDemo("terreno")}
              style={({ pressed }) => [
                styles.demoBtn,
                { backgroundColor: C.navyMid, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="construct-outline" size={14} color={C.accentLight} />
              <Text style={[styles.demoBtnText, { color: "#FFFFFF" }]}>Terreno</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "space-between",
  },
  brand: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  logoWrap: {
    width: 64,
    height: 64,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  appName: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    letterSpacing: 3,
  },
  appSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.6)",
    marginTop: 2,
  },
  appDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.4)",
    marginTop: 4,
  },
  form: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingTop: 28,
    gap: 16,
  },
  title: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 8,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 48,
    backgroundColor: "#F8F9FA",
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  eyeBtn: {
    padding: 4,
    marginLeft: 4,
  },
  loginBtn: {
    height: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  loginBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  demoSection: {
    alignItems: "center",
    gap: 10,
    marginTop: 4,
  },
  demoTitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  demoButtons: {
    flexDirection: "row",
    gap: 12,
  },
  demoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  demoBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
