import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../../lib/api";
import { theme } from "../../lib/theme";

const CENTER = { lat: 27.4924, lng: 77.6737 }; // Mathura

function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

export default function MapScreen() {
  const [clinics, setClinics] = useState<any[]>([]);
  const [origin, setOrigin] = useState(CENTER);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    api
      .get<any[]>(`/clinics?lat=${origin.lat}&lng=${origin.lng}&radius_km=40`)
      .then(setClinics)
      .catch(() => {});
  }, [origin]);

  async function useMyLocation() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      alert("Location permission denied — showing Mathura centre");
      return;
    }
    const pos = await Location.getCurrentPositionAsync({});
    setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude });
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.hRow}>
        <Text style={styles.h2}>Nearest Clinics</Text>
        <Pressable style={styles.chip} onPress={useMyLocation}>
          <Text style={styles.chipText}>📍 My location</Text>
        </Pressable>
      </View>
      <Text style={styles.sub}>Mira Verified gynecologists &amp; clinics near you, with community reviews.</Text>

      {/* Map preview: stylized panel (swap in react-native-maps for production) */}
      <View style={styles.mapPanel}>
        <Ionicons name="map" size={40} color={theme.violet} />
        <Text style={styles.mapText}>
          Interactive map · {clinics.length} clinics within 40 km{"\n"}
          (production: react-native-maps + PostGIS proximity search)
        </Text>
      </View>

      {clinics.map((c, i) => (
        <Pressable
          key={c.id}
          style={[styles.card, selected === c.id && { borderWidth: 2, borderColor: "#c4b5fd" }]}
          onPress={() => setSelected(c.id)}
        >
          <View style={styles.pinIco}>
            <Ionicons name="location" size={20} color={theme.roseDeep} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <Text style={styles.nm}>{c.name}</Text>
              {c.verified && (
                <View style={styles.badge}>
                  <Ionicons name="shield-checkmark" size={11} color="#047857" />
                  <Text style={styles.badgeText}>Verified</Text>
                </View>
              )}
            </View>
            <Text style={styles.ad}>
              {c.specialty} · {c.address}
            </Text>
            <View style={styles.row2}>
              <Text style={styles.stars}>★ {c.rating}</Text>
              <Text style={styles.muted}>({c.review_count})</Text>
              <View style={styles.dist}>
                <Text style={{ color: theme.violetDeep, fontWeight: "800", fontSize: 12 }}>
                  {haversine(origin, c).toFixed(1)} km
                </Text>
              </View>
              <Text style={{ color: c.open_now ? "#059669" : "#9ca3af", fontWeight: "700", fontSize: 12 }}>
                {c.open_now ? "● Open" : "○ Closed"}
              </Text>
            </View>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 40 },
  hRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 },
  h2: { fontSize: 21, fontWeight: "800", color: theme.ink },
  sub: { fontSize: 13, color: theme.inkSoft, lineHeight: 18, marginTop: 4, marginBottom: 12 },
  chip: { backgroundColor: "#f3edff", borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 },
  chipText: { color: theme.violetDeep, fontWeight: "700", fontSize: 12.5 },
  mapPanel: {
    height: 170,
    borderRadius: 20,
    backgroundColor: "#eef2ff",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#e0e7ff",
  },
  mapText: { textAlign: "center", fontSize: 12.5, color: theme.inkSoft, lineHeight: 18 },
  card: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(43,27,61,0.05)",
    shadowColor: "#2b1b3d",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  pinIco: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#ffe4e6",
    alignItems: "center",
    justifyContent: "center",
  },
  nm: { fontSize: 14.5, fontWeight: "800", color: theme.ink },
  ad: { fontSize: 12, color: theme.inkSoft, marginTop: 3, lineHeight: 16 },
  row2: { flexDirection: "row", gap: 8, alignItems: "center", marginTop: 8 },
  stars: { color: "#f59e0b", fontWeight: "800", fontSize: 12 },
  muted: { color: theme.inkSoft, fontWeight: "600", fontSize: 12 },
  dist: { backgroundColor: "#f3edff", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#d1fae5",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: { fontSize: 10.5, fontWeight: "800", color: "#047857" },
});
