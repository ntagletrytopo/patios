import { BlurView } from "expo-blur";
import { Tabs } from "expo-router";
import { Feather, Ionicons } from "@expo/vector-icons";
import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SymbolView } from "expo-symbols";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";

export default function TabLayout() {
  const C = Colors.light;
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.tabIconDefault,
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: isIOS ? "transparent" : "#FFFFFF",
          borderTopWidth: 1,
          borderTopColor: "#E9ECEF",
          elevation: 0,
          paddingBottom: isWeb ? 8 : insets.bottom,
          height: isWeb ? 64 : undefined,
        },
        tabBarLabelStyle: {
          fontFamily: "Inter_500Medium",
          fontSize: 11,
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView intensity={90} tint="light" style={StyleSheet.absoluteFill} />
          ) : isWeb ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: "#FFFFFF" }]} />
          ) : null,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Inicio",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="house" tintColor={color} size={24} />
            ) : (
              <Feather name="home" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="patios"
        options={{
          title: "Patios",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="square.grid.2x2" tintColor={color} size={22} />
            ) : (
              <Ionicons name="grid-outline" size={22} color={color} />
            ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={
          isAdmin
            ? {
                title: "Tareas",
                tabBarIcon: ({ color }) =>
                  isIOS ? (
                    <SymbolView name="checklist" tintColor={color} size={22} />
                  ) : (
                    <Ionicons name="checkmark-circle-outline" size={22} color={color} />
                  ),
              }
            : { href: null }
        }
      />
      <Tabs.Screen
        name="approvals"
        options={
          isAdmin
            ? {
                title: "Revisión",
                tabBarIcon: ({ color }) =>
                  isIOS ? (
                    <SymbolView name="checkmark.seal" tintColor={color} size={22} />
                  ) : (
                    <Ionicons name="shield-checkmark-outline" size={22} color={color} />
                  ),
              }
            : { href: null }
        }
      />
      <Tabs.Screen
        name="mapa"
        options={
          isAdmin
            ? {
                title: "Mapa",
                tabBarIcon: ({ color }) =>
                  isIOS ? (
                    <SymbolView name="map" tintColor={color} size={22} />
                  ) : (
                    <Ionicons name="map-outline" size={22} color={color} />
                  ),
              }
            : { href: null }
        }
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color }) =>
            isIOS ? (
              <SymbolView name="person" tintColor={color} size={22} />
            ) : (
              <Ionicons name="person-outline" size={22} color={color} />
            ),
        }}
      />
    </Tabs>
  );
}
