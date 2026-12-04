import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "../../lib/api";
import { theme } from "../../lib/theme";

export default function SosScreen() {
  const [armed, setArmed] = useState(false);
  const [status, setStatus] = useState("");
  const [activeAlert, setActiveAlert] = useState<any>(null);
  const [liveLoc, setLiveLoc] = useState(false);
  const [contacts, setContacts] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const pulse = useRef(new Animated.Value(0)).current;
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    ).start();
    api.get<any[]>("/sos/contacts").then(setContacts).catch(() => {});
    api.get<any[]>("/sos/alerts").then((a) => {
      const act = a.find((x) => x.status === "active");
      if (act) { setActiveAlert(act); setStatus("Alert active — contacts notified"); }
    }).catch(() => {});
    return () => {
      if (armTimer.current) clearTimeout(armTimer.current);
    };
  }, []);

  async function trigger(kind: string, message?: string) {
    let coords: { lat: number; lng: number } | null = null;
    try {
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (perm === "granted") {
        const pos = await Location.getCurrentPositionAsync({});
        coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      }
    } catch {}
    try {
      const alert = await api.post("/sos", {
        kind,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        audio_recorded: false,
        message,
      });
      setActiveAlert(alert);
      const verb = kind === "sos_pad" ? "SOS Pad request sent" : "SOS alert sent";
      setStatus(`${verb} · ${contacts.length} contact${contacts.length === 1 ? "" : "s"} notified`);
    } catch {
      setStatus("Couldn't send alert — try again");
    }
  }

  function onPressSos() {
    if (armed) {
      armTimer.current && clearTimeout(armTimer.current);
      setArmed(false);
      trigger("panic", "Emergency SOS triggered from Mira app");
    } else {
      setArmed(true);
      setStatus("Tap again to confirm — notifying your contacts");
      armTimer.current = setTimeout(() => { setArmed(false); setStatus(""); }, 4000);
    }
  }

  async function resolve() {
    if (!activeAlert) return;
    await api.patch(`/sos/alerts/${activeAlert.id}/resolve`, {}).catch(() => {});
    setActiveAlert(null);
    setStatus("✅ Alert resolved — stay safe");
  }

  async function addContact() {
    if (!name.trim() || !phone.trim()) return;
    try {
      const c = await api.post("/sos/contacts", { name: name.trim(), phone: phone.trim() });
      setContacts((x) => [...x, c]);
      setName(""); setPhone("");
    } catch {}
  }

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.62, 1.15] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={[styles.h2, { color: theme.roseDeep, textAlign: "center" }]}>Safety &amp; SOS Hub</Text>
      <Text style={[styles.sub, { textAlign: "center" }]}>
        One tap shares your live location with trusted contacts.
      </Text>

      <View style={styles.sosWrap}>
        <Animated.View style={[styles.ring, { transform: [{ scale }], opacity }]} />
        <Animated.View style={[styles.ring, { transform: [{ scale }], opacity, position: "absolute" }]} />
        <Pressable style={[styles.sosBtn, armed && styles.sosArmed]} onPress={onPressSos}>
          <Text style={styles.sosLabel}>{armed ? "SURE?" : "SOS"}</Text>
        </Pressable>
      </View>
      <Text style={styles.status}>{status || (activeAlert ? "Alert active" : "Tap twice quickly in an emergency")}</Text>
      {activeAlert && (
        <Pressable style={[styles.tile, { alignSelf: "center", marginTop: 8 }]} onPress={resolve}>
          <Text style={{ fontWeight: "800", color: theme.ink }}>Mark alert resolved</Text>
        </Pressable>
      )}

      <View style={styles.grid}>
        <Pressable
          style={[styles.tile, liveLoc && styles.tileOn]}
          onPress={() => setLiveLoc(!liveLoc)}
        >
          <Ionicons name="share-social" size={22} color="#0369a1" />
          <Text style={styles.tileT}>Live location</Text>
          <Text style={styles.tileS}>{liveLoc ? "Sharing with your circle" : "Share GPS in an emergency"}</Text>
        </Pressable>
        <Pressable style={styles.tile} onPress={() => trigger("sos_pad", "Urgent sanitary supplies needed")}>
          <Ionicons name="cube" size={22} color="#be185d" />
          <Text style={styles.tileT}>SOS Pad</Text>
          <Text style={styles.tileS}>Urgent sanitary supplies</Text>
        </Pressable>
        <Pressable style={styles.tile} onPress={() => trigger("harassment", "Harassment report filed from app")}>
          <Ionicons name="scale" size={22} color="#6d28d9" />
          <Text style={styles.tileT}>Report</Text>
          <Text style={styles.tileS}>Harassment — file a report</Text>
        </Pressable>
        <View style={styles.tile}>
          <Ionicons name="mic" size={22} color="#b91c1c" />
          <Text style={styles.tileT}>Record audio</Text>
          <Text style={styles.tileS}>Attach evidence to alert</Text>
        </View>
      </View>

      <Text style={styles.secTitle}>Trusted circle ({contacts.length})</Text>
      <View style={styles.card}>
        {contacts.map((c) => (
          <View key={c.id} style={styles.contactRow}>
            <View style={styles.cAva}>
              <Text style={{ color: "#fff", fontWeight: "800" }}>{c.name[0]}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cName}>{c.name}</Text>
              <Text style={styles.sub}>{c.relation ? `${c.relation} · ` : ""}{c.phone}</Text>
            </View>
            <Pressable onPress={async () => {
              await api.del(`/sos/contacts/${c.id}`).catch(() => {});
              setContacts((x) => x.filter((y) => y.id !== c.id));
            }}>
              <Ionicons name="trash-outline" size={18} color="#d1d5db" />
            </Pressable>
          </View>
        ))}
        <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
          <TextInput style={styles.miniInput} placeholder="Name" value={name} onChangeText={setName} placeholderTextColor="#a99bb8" />
          <TextInput style={[styles.miniInput, { flex: 1.4 }]} placeholder="Phone" value={phone} onChangeText={setPhone} placeholderTextColor="#a99bb8" keyboardType="phone-pad" />
          <Pressable style={styles.addBtn} onPress={addContact}>
            <Text style={{ color: "#fff", fontWeight: "800", fontSize: 18 }}>+</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 40 },
  h2: { fontSize: 21, fontWeight: "800", marginTop: 6 },
  sub: { fontSize: 13, color: theme.inkSoft, lineHeight: 18, marginTop: 4 },
  sosWrap: { alignItems: "center", justifyContent: "center", height: 200, marginTop: 10 },
  ring: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 3,
    borderColor: "rgba(244,63,94,0.45)",
  },
  sosBtn: {
    width: 138,
    height: 138,
    borderRadius: 69,
    backgroundColor: theme.roseDeep,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: theme.roseDeep,
    shadowOpacity: 0.5,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 14 },
    elevation: 12,
  },
  sosArmed: { backgroundColor: theme.rose },
  sosLabel: { color: "#fff", fontSize: 30, fontWeight: "900", letterSpacing: 2 },
  status: { textAlign: "center", color: theme.roseDeep, fontWeight: "700", fontSize: 13.5, minHeight: 20 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 16 },
  tile: {
    width: "47.5%",
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 14,
    gap: 7,
    borderWidth: 1,
    borderColor: "rgba(43,27,61,0.05)",
    shadowColor: "#2b1b3d",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  tileOn: { borderWidth: 1.5, borderColor: theme.rose, backgroundColor: "#fff5f6" },
  tileT: { fontSize: 13.5, fontWeight: "800", color: theme.ink },
  tileS: { fontSize: 11.5, color: theme.inkSoft, lineHeight: 15 },
  secTitle: { fontSize: 15, fontWeight: "800", color: theme.ink, marginTop: 18, marginBottom: 10 },
  card: { backgroundColor: "#fff", borderRadius: 18, padding: 14, borderWidth: 1, borderColor: "rgba(43,27,61,0.05)" },
  contactRow: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 9 },
  cAva: { width: 38, height: 38, borderRadius: 19, backgroundColor: theme.violet, alignItems: "center", justifyContent: "center" },
  cName: { fontSize: 14, fontWeight: "700", color: theme.ink },
  miniInput: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: "#ece5f5",
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: theme.ink,
  },
  addBtn: {
    width: 42,
    backgroundColor: theme.rose,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
});
