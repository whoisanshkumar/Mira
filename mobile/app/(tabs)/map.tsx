import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import React, { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { theme } from "../../lib/theme";

type Coordinates = { lat: number; lng: number };

export default function MapScreen() {
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const place = location ? `${location.lat},${location.lng}` : "Mathura, Uttar Pradesh, India";
  const query = encodeURIComponent(`gynecologist near ${place}`);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;

  async function useMyLocation() {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Location unavailable", "Permission was denied. The search location has not changed.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch {
      Alert.alert("Location unavailable", "Couldn't get your location. Please try again.");
    } finally {
      setLocating(false);
    }
  }

  async function openMap() {
    try { await Linking.openURL(mapsUrl); }
    catch { Alert.alert("Could not open Google Maps", "Please try again."); }
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.hRow}>
        <Text style={styles.h2}>Find care nearby</Text>
        <Pressable style={styles.chip} onPress={useMyLocation} disabled={locating} accessibilityRole="button">
          <Text style={styles.chipText}>{locating ? "Locating…" : "📍 Use my location"}</Text>
        </Pressable>
      </View>
      <Text style={styles.sub}>
        Search Google Maps for gynecologists. {location ? "Using your chosen location." : "Showing Mathura until you choose your location."}
      </Text>
      <Text style={styles.sub}>
        Opening Google Maps shares the search with Google. If you choose your location, your coordinates are included.
      </Text>
      <Pressable style={styles.mapPanel} onPress={openMap} accessibilityRole="link" accessibilityLabel="Open gynecologist search in Google Maps">
        <Ionicons name="map" size={42} color={theme.violet} />
        <Text style={styles.mapTitle}>Open Google Maps ↗</Text>
        <Text style={styles.mapText}>Find gynecologists near {location ? "your location" : "Mathura"}</Text>
      </Pressable>
      {location && <Pressable style={styles.chip} onPress={() => setLocation(null)} accessibilityRole="button">
        <Text style={styles.chipText}>Show Mathura instead</Text>
      </Pressable>}
      <Text style={styles.sub}>Google provides the listings; confirm details and availability directly. For emergencies, call local emergency services.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 40 },
  hRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 6 },
  h2: { fontSize: 21, fontWeight: "800", color: theme.ink, flexShrink: 1 },
  sub: { fontSize: 13, color: theme.inkSoft, lineHeight: 19, marginTop: 9, marginBottom: 5 },
  chip: { backgroundColor: "#f3edff", borderRadius: 999, paddingHorizontal: 13, paddingVertical: 9, alignSelf: "flex-start" },
  chipText: { color: theme.violetDeep, fontWeight: "700", fontSize: 12.5 },
  mapPanel: { height: 190, borderRadius: 20, backgroundColor: "#eef2ff", alignItems: "center", justifyContent: "center", gap: 8, marginVertical: 14, borderWidth: 1, borderColor: "#e0e7ff" },
  mapTitle: { fontSize: 15, fontWeight: "800", color: theme.violetDeep },
  mapText: { textAlign: "center", fontSize: 12.5, color: theme.inkSoft, lineHeight: 18 },
});
