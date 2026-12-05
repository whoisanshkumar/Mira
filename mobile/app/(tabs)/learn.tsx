import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../../lib/api";
import { theme } from "../../lib/theme";

const TOPICS = ["all", "periods", "sex-ed", "mental-health", "menopause"];

const GRADIENTS: Record<string, string> = {
  rose: "#fb7185",
  violet: "#a78bfa",
  peach: "#fdba74",
  mint: "#6ee7b7",
  sky: "#7dd3fc",
};

const DOCTORS = [
  { name: "Dr. Meera Nair", spec: "Gynecologist · 12 yrs", fee: 499 },
  { name: "Dr. Aisha Khan", spec: "Adolescent health · 9 yrs", fee: 399 },
  { name: "Dr. Sanya Kapoor", spec: "General gynecology · 15 yrs", fee: 599 },
];

export default function LearnScreen() {
  const [reels, setReels] = useState<any[]>([]);
  const [topic, setTopic] = useState("all");
  const [bookings, setBookings] = useState<any[]>([]);
  const [fedcycle, setFedcycle] = useState<any>(null);

  const load = () => {
    api.get<any[]>("/reels").then(setReels).catch(() => {});
    api.get<any[]>("/consultations").then(setBookings).catch(() => {});
    api.get<any>("/datasets/fedcycle-summary").then(setFedcycle).catch(() => setFedcycle(null));
  };
  useEffect(load, []);

  const filtered = reels.filter((r) => topic === "all" || r.topic === topic);

  async function book(doc: (typeof DOCTORS)[number]) {
    try {
      await api.post("/consultations", {
        doctor_name: doc.name,
        specialty: doc.spec,
        scheduled_at: new Date(Date.now() + 2 * 3600e3).toISOString(),
        fee_inr: doc.fee,
      });
      load();
      alert(`Demo appointment saved for ${doc.name}. No booking was made.`);
    } catch {
      alert("Booking failed, try again");
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.h2}>Learn &amp; Consult</Text>
      <Text style={styles.sub}>The YouTube video is real; other cards, clinicians and appointments are fictional demos, not verified care.</Text>

      {fedcycle?.available && <View style={[styles.card, { padding: 14, marginTop: 12 }]}>
        <Text style={styles.reelTitle}>FedCycle research dataset</Text>
        <Text style={styles.sub}>{fedcycle.rows} cycle rows · {fedcycle.unique_client_ids} distinct client IDs · {fedcycle.duplicate_client_cycle_rows} repeated client/cycle keys.</Text>
        <Text style={styles.sub}>Mean recorded cycle length per row: {fedcycle.cycle_length_mean_days == null ? "unavailable" : `${fedcycle.cycle_length_mean_days.toFixed(2)} days`}. {fedcycle.estimated_ovulation_missing} rows have no estimated ovulation day.</Text>
        <Text style={styles.sub}>Descriptive research data only, not a population norm, diagnosis, prediction, treatment advice or contraception. Multiple rows may belong to one person. Uploaded copy's origin and reuse rights are unverified.</Text>
        <Pressable onPress={() => Linking.openURL("https://epublications.marquette.edu/data_nfp/7/").catch(() => Alert.alert("Could not open reference"))}><Text style={styles.badgeText}>Possible source: Fehring, Menstrual Cycle Data (2012)</Text></Pressable>
      </View>}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 12 }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {TOPICS.map((t) => (
            <Pressable
              key={t}
              style={[styles.chip, topic === t && styles.chipOn]}
              onPress={() => setTopic(t)}
            >
              <Text style={[styles.chipText, topic === t && { color: "#fff" }]}>
                {t === "all" ? "All" : t.replace("-", " ")}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {(topic === "all" || topic === "periods") && (
        <View style={styles.card}>
          <Pressable
            style={[styles.cover, { backgroundColor: "#7c3aed" }]}
            accessibilityRole="link"
            accessibilityLabel="Watch the periods video on YouTube"
            onPress={() => Linking.openURL("https://www.youtube.com/watch?v=uU6Hjs4bb-4")
              .catch(() => Alert.alert("Could not open YouTube", "Please try again."))}
          >
            <Text style={styles.topicTag}>periods</Text>
            <Ionicons name="play-circle" size={54} color="rgba(255,255,255,0.9)" />
          </Pressable>
          <View style={{ padding: 14 }}>
            <Text style={styles.reelTitle}>Periods video</Text>
            <Text style={styles.sub}>From YouTube · Tap to watch</Text>
          </View>
        </View>
      )}

      {filtered.map((r) => (
        <View key={r.id} style={styles.card}>
          <View style={[styles.cover, { backgroundColor: GRADIENTS[r.gradient] || GRADIENTS.rose }]}>
            <Text style={styles.topicTag}>{r.topic.replace("-", " ")}</Text>
            <Ionicons name="play-circle" size={54} color="rgba(255,255,255,0.9)" />
            <Text style={styles.dur}>
              {Math.floor(r.duration_sec / 60)}:{String(r.duration_sec % 60).padStart(2, "0")}
            </Text>
          </View>
          <View style={{ padding: 14 }}>
            <Text style={styles.reelTitle}>{r.title}</Text>
            <View style={styles.docRow}>
              <Text style={styles.docName}>{r.doctor_name}</Text>
              <Text style={styles.badgeText}>Demo card · not verified</Text>
              <Text style={styles.views}>{Math.round(r.views / 1000)}K views</Text>
            </View>
          </View>
        </View>
      ))}

      <Text style={styles.secTitle}>Demo consultation records</Text>
      {DOCTORS.map((d) => (
        <View key={d.name} style={styles.bookRow}>
          <View style={styles.docAva}>
            <Text style={{ color: "#fff", fontWeight: "800" }}>
              {d.name.split(" ").slice(-2).map((w) => w[0]).join("")}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.docName}>{d.name}</Text>
            <Text style={styles.sub}>{d.spec} · ₹{d.fee}</Text>
          </View>
          <Pressable style={styles.bookBtn} onPress={() => book(d)}>
            <Text style={{ color: "#fff", fontWeight: "800", fontSize: 13 }}>Save demo</Text>
          </Pressable>
        </View>
      ))}

      {bookings.length > 0 && (
        <>
          <Text style={styles.secTitle}>Demo appointments</Text>
          <View style={styles.card}>
            {bookings.map((b) => (
              <View key={b.id} style={styles.bookingLine}>
                <Text style={styles.docName}>{b.doctor_name}</Text>
                <Text style={styles.sub}>
                  {new Date(b.scheduled_at).toLocaleString()} · ₹{b.fee_inr} · demo only
                </Text>
              </View>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 40 },
  h2: { fontSize: 21, fontWeight: "800", color: theme.ink, marginTop: 6 },
  sub: { fontSize: 13, color: theme.inkSoft, lineHeight: 18, marginTop: 3 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: "#f4f0f8" },
  chipOn: { backgroundColor: theme.violet },
  chipText: { fontWeight: "700", fontSize: 12.5, color: theme.inkSoft, textTransform: "capitalize" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 14,
    shadowColor: "#2b1b3d",
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  cover: { height: 140, alignItems: "center", justifyContent: "center" },
  topicTag: {
    position: "absolute",
    top: 10,
    left: 12,
    color: "#fff",
    fontWeight: "800",
    fontSize: 11,
    backgroundColor: "rgba(255,255,255,0.25)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: "hidden",
    textTransform: "capitalize",
  },
  dur: {
    position: "absolute",
    right: 12,
    bottom: 10,
    color: "#fff",
    fontWeight: "800",
    fontSize: 11.5,
    backgroundColor: "rgba(0,0,0,0.4)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: "hidden",
  },
  reelTitle: { fontSize: 15, fontWeight: "800", color: theme.ink, lineHeight: 20 },
  docRow: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 9, flexWrap: "wrap" },
  docName: { fontSize: 13.5, fontWeight: "700", color: theme.ink },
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
  views: { fontSize: 11.5, color: theme.inkSoft, marginLeft: "auto" },
  secTitle: { fontSize: 15, fontWeight: "800", color: theme.ink, marginTop: 16, marginBottom: 10 },
  bookRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 13,
    marginBottom: 10,
    shadowColor: "#2b1b3d",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  docAva: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.violet,
    alignItems: "center",
    justifyContent: "center",
  },
  bookBtn: { backgroundColor: theme.rose, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 13 },
  bookingLine: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.line },
});
