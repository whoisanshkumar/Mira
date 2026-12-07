import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "../../lib/api";
import { theme } from "../../lib/theme";

export default function SosScreen() {
  const [armed, setArmed] = useState(false);
  const [status, setStatus] = useState("");
  const [activeAlert, setActiveAlert] = useState<any>(null);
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
      if (act) { setActiveAlert(act); setStatus("Demo alert saved — no one notified"); }
    }).catch(() => {});
    return () => {
      if (armTimer.current) clearTimeout(armTimer.current);
    };
  }, []);

  async function trigger(kind: string, message?: string) {
    try {
      const alert = await api.post("/sos", {
        kind,
        lat: null,
        lng: null,
        audio_recorded: false,
        message,
      });
      setActiveAlert(alert);
      setStatus("Demo record saved — no one was notified");
    } catch {
      setStatus("Couldn't save the demo record");
    }
  }

  function onPressSos() {
    if (armed) {
      armTimer.current && clearTimeout(armTimer.current);
      setArmed(false);
      trigger("panic", "Emergency SOS triggered from Mira app");
    } else {
      setArmed(true);
      setStatus("Tap again to save a demo alert; no one will be notified");
      armTimer.current = setTimeout(() => { setArmed(false); setStatus(""); }, 4000);
    }
  }

  async function resolve() {
    if (!activeAlert) return;
    try {
      await api.patch(`/sos/alerts/${activeAlert.id}/resolve`, {});
      setActiveAlert(null);
      setStatus("Demo record marked resolved");
    } catch { setStatus("Couldn't update the demo record"); }
  }

  async function addContact() {
    if (!name.trim() || !phone.trim()) return;
    try {
      const c = await api.post("/sos/contacts", { name: name.trim(), phone: phone.trim() });
      setContacts((x) => [...x, c]);
      setName(""); setPhone("");
    } catch { setStatus("Couldn't add contact"); }
  }

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.62, 1.15] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={[styles.h2, { color: theme.roseDeep, textAlign: "center" }]}>Safety &amp; SOS Hub</Text>
      <Text style={[styles.sub, { textAlign: "center" }]}>
        Demo only: records are saved to the shared account. No one is notified. In immediate danger call 112 in India or your local emergency number.
      </Text>

      <Pressable onPress={() => Linking.openURL("tel:112").catch(() => setStatus("Unable to open dialer"))} accessibilityRole="link"><Text style={[styles.sub, { textAlign: "center", color: theme.roseDeep }]}>Call 112 in India</Text></Pressable>
      <View style={styles.sosWrap}>
        <Animated.View style={[styles.ring, { transform: [{ scale }], opacity }]} />
        <Animated.View style={[styles.ring, { transform: [{ scale }], opacity, position: "absolute" }]} />
        <Pressable style={[styles.sosBtn, armed && styles.sosArmed]} onPress={onPressSos}>
          <Text style={styles.sosLabel}>{armed ? "SURE?" : "SOS"}</Text>
        </Pressable>
      </View>
      <Text style={styles.status}>{status || (activeAlert ? "Alert active" : "Tap twice to save a demo alert")}</Text>
      {activeAlert && (
        <Pressable style={[styles.tile, { alignSelf: "center", marginTop: 8 }]} onPress={resolve}>
          <Text style={{ fontWeight: "800", color: theme.ink }}>Mark alert resolved</Text>
        </Pressable>
      )}

      <View style={styles.grid}>
        <View style={styles.tile}>
          <Ionicons name="share-social" size={22} color="#0369a1" />
          <Text style={styles.tileT}>Live location unavailable</Text>
          <Text style={styles.tileS}>Location is not shared with contacts.</Text>
        </View>
        <Pressable style={styles.tile} onPress={() => trigger("sos_pad", "Urgent sanitary supplies needed")}>
          <Ionicons name="cube" size={22} color="#be185d" />
          <Text style={styles.tileT}>SOS Pad</Text>
          <Text style={styles.tileS}>Demo record only — no dispatch</Text>
        </Pressable>
        <Pressable style={styles.tile} onPress={() => trigger("harassment", "Harassment report filed from app")}>
          <Ionicons name="scale" size={22} color="#6d28d9" />
          <Text style={styles.tileT}>Report</Text>
          <Text style={styles.tileS}>Demo record only — no report sent</Text>
        </Pressable>
        <View style={styles.tile}>
          <Ionicons name="mic" size={22} color="#b91c1c" />
          <Text style={styles.tileT}>Audio recording unavailable</Text>
          <Text style={styles.tileS}>No audio is recorded or attached.</Text>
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
              try {
                await api.del(`/sos/contacts/${c.id}`);
                setContacts((x) => x.filter((y) => y.id !== c.id));
              } catch { setStatus("Couldn't delete contact"); }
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
