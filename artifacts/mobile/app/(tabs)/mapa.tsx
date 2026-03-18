import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useQuery } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import { mapApi, type GeoTask } from "@/lib/api";

const STATUS_COLORS: Record<string, string> = {
  pendiente: "#94A3B8",
  en_progreso: "#F59E0B",
  bloqueada: "#EF4444",
  completada: "#16A34A",
  en_revision: "#7C3AED",
  aprobada: "#16A34A",
  rechazada: "#EF4444",
};

const STATUS_LABELS: Record<string, string> = {
  pendiente: "Pendiente",
  en_progreso: "En Progreso",
  bloqueada: "Bloqueada",
  completada: "Completada",
  en_revision: "En Revisión",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
};

function buildLeafletHtml(locations: GeoTask[]): string {
  const markers = locations.map(loc => ({
    lat: loc.lat,
    lng: loc.lng,
    nombre: loc.nombre.replace(/'/g, "\\'").replace(/"/g, "&quot;"),
    patio: (loc.patioCodigo ?? loc.patioNombre ?? "").replace(/'/g, "\\'"),
    status: loc.status,
    color: STATUS_COLORS[loc.status] ?? "#0F1A2E",
    label: STATUS_LABELS[loc.status] ?? loc.status,
    responsable: (loc.responsableNombre ?? "—").replace(/'/g, "\\'"),
    fecha: loc.fechaInicioReal
      ? new Date(loc.fechaInicioReal).toLocaleDateString("es-CL", {
          day: "2-digit", month: "short", year: "numeric",
        })
      : "—",
  }));

  const defaultCenter = markers.length > 0
    ? `[${markers[0].lat}, ${markers[0].lng}]`
    : "[-31.0, -71.5]";
  const defaultZoom = markers.length > 0 ? 13 : 8;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, -apple-system, sans-serif; }
    #map { height: 100dvh; width: 100vw; }
    .custom-popup .leaflet-popup-content-wrapper {
      border-radius: 12px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.15);
      border: none;
      padding: 0;
    }
    .custom-popup .leaflet-popup-content { margin: 0; }
    .popup-inner { padding: 12px 14px; min-width: 180px; }
    .popup-title { font-size: 14px; font-weight: 700; color: #0F1A2E; margin-bottom: 4px; }
    .popup-row { font-size: 12px; color: #6B7280; margin-bottom: 2px; }
    .popup-status { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; margin-top: 6px; }
    .marker-dot {
      border-radius: 50%;
      border: 3px solid #FFFFFF;
      box-shadow: 0 2px 8px rgba(0,0,0,0.4);
    }
    .pulse-ring {
      position: absolute;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      border-radius: 50%;
      animation: pulse 2s ease-out infinite;
    }
    @keyframes pulse {
      0% { width: 24px; height: 24px; opacity: 0.6; margin: -12px; }
      100% { width: 48px; height: 48px; opacity: 0; margin: -24px; }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var locations = ${JSON.stringify(markers)};
    var map = L.map('map', { zoomControl: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19
    }).addTo(map);

    if (locations.length === 0) {
      map.setView(${defaultCenter}, ${defaultZoom});
    }

    var bounds = [];

    locations.forEach(function(loc) {
      var size = 22;
      var html = '<div class="marker-dot" style="width:' + size + 'px;height:' + size + 'px;background:' + loc.color + ';position:relative;">'
        + (loc.status === "en_progreso" ? '<div class="pulse-ring" style="background:' + loc.color + ';opacity:0.3;"></div>' : '')
        + '</div>';
      var icon = L.divIcon({
        html: html,
        className: '',
        iconSize: [size, size],
        iconAnchor: [size/2, size/2],
        popupAnchor: [0, -(size/2 + 4)]
      });
      var m = L.marker([loc.lat, loc.lng], { icon: icon }).addTo(map);
      var popupHtml = '<div class="popup-inner">'
        + '<div class="popup-title">' + loc.nombre + '</div>'
        + '<div class="popup-row">📍 Patio: ' + loc.patio + '</div>'
        + '<div class="popup-row">👤 ' + loc.responsable + '</div>'
        + '<div class="popup-row">📅 Inicio: ' + loc.fecha + '</div>'
        + '<span class="popup-status" style="background:' + loc.color + '22;color:' + loc.color + '">' + loc.label + '</span>'
        + '</div>';
      m.bindPopup(popupHtml, { className: 'custom-popup', maxWidth: 240 });
      bounds.push([loc.lat, loc.lng]);
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
    }
  </script>
</body>
</html>`;
}

export default function MapaScreen() {
  const C = Colors.light;
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const locQ = useQuery({
    queryKey: ["map", "locations"],
    queryFn: mapApi.getLocations,
    enabled: isAdmin,
    refetchInterval: 30000,
  });

  const locations = locQ.data ?? [];
  const mapHtml = buildLeafletHtml(locations);

  if (!isAdmin) {
    return (
      <View style={[s.center, { backgroundColor: C.background }]}>
        <Ionicons name="lock-closed-outline" size={40} color={C.textMuted} />
        <Text style={[s.emptyText, { color: C.textMuted }]}>Solo administradores</Text>
      </View>
    );
  }

  return (
    <View style={[s.container, { backgroundColor: C.background }]}>
      {/* Header */}
      <View style={[s.header, { paddingTop: isWeb ? 16 : insets.top + 8, backgroundColor: C.navy }]}>
        <View style={s.headerLeft}>
          <Ionicons name="map-outline" size={20} color={C.accent} />
          <Text style={s.headerTitle}>Mapa de Actividades</Text>
        </View>
        <View style={s.headerRight}>
          {locQ.isLoading ? (
            <ActivityIndicator size="small" color={C.accent} />
          ) : (
            <View style={[s.countBadge, { backgroundColor: C.accent + "22" }]}>
              <Text style={[s.countText, { color: C.accent }]}>
                {locations.length} {locations.length === 1 ? "actividad" : "actividades"}
              </Text>
            </View>
          )}
          <TouchableOpacity onPress={() => locQ.refetch()} style={s.refreshBtn}>
            <Ionicons name="refresh-outline" size={18} color="rgba(255,255,255,0.7)" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Map */}
      {locQ.isLoading && locations.length === 0 ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={C.accent} />
          <Text style={[s.emptyText, { color: C.textMuted, marginTop: 12 }]}>Cargando mapa...</Text>
        </View>
      ) : (
        <WebView
          style={s.map}
          source={{ html: mapHtml }}
          originWhitelist={["*"]}
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={[s.center, StyleSheet.absoluteFillObject, { backgroundColor: C.background }]}>
              <ActivityIndicator size="large" color={C.accent} />
            </View>
          )}
        />
      )}

      {/* Legend */}
      <View style={[s.legend, { paddingBottom: isWeb ? 12 : insets.bottom + 8, backgroundColor: "#FFFFFF" }]}>
        {[
          { color: STATUS_COLORS.en_progreso, label: "En Progreso" },
          { color: STATUS_COLORS.completada, label: "Completada" },
          { color: STATUS_COLORS.en_revision, label: "En Revisión" },
          { color: STATUS_COLORS.pendiente, label: "Pendiente" },
        ].map(item => (
          <View key={item.label} style={s.legendItem}>
            <View style={[s.legendDot, { backgroundColor: item.color }]} />
            <Text style={[s.legendLabel, { color: C.textSecondary }]}>{item.label}</Text>
          </View>
        ))}
      </View>

      {/* Empty state overlay */}
      {!locQ.isLoading && locations.length === 0 && (
        <View style={[s.emptyOverlay, { backgroundColor: "rgba(255,255,255,0.92)" }]}>
          <Ionicons name="location-outline" size={48} color={C.textMuted} />
          <Text style={[s.emptyTitle, { color: C.text }]}>Sin actividades georreferenciadas</Text>
          <Text style={[s.emptySubtitle, { color: C.textMuted }]}>
            Las actividades aparecerán aquí cuando sean iniciadas desde el terreno
          </Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 12,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { color: "#FFFFFF", fontSize: 16, fontFamily: "Inter_700Bold" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  countBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  countText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  refreshBtn: { padding: 4 },
  map: { flex: 1 },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "#E9ECEF",
    justifyContent: "center",
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  emptyOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 40,
    top: 60,
  },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  emptySubtitle: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular" },
});
