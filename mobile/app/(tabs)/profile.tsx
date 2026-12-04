import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { api } from "../../lib/api";
import { phaseEmoji, theme } from "../../lib/theme";

const SYMPTOMS = ["Cramps", "Headache", "Bloating", "Fatigue", "Acne", "Backache"];
const MOODS = ["happy", "calm", "moody", "anxious", "tired", "sad"];
const MOOD_EMOJI: Record<string, string> = {
  happy: "😊", calm: "😌", moody: "😒", anxious: "😰", tired: "🥱", sad: "😢",
};

export default function ProfileScreen() {
  const [user, setUser] = useState<any>(null);
  const [pred, setPred] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [isPeriod, setIsPeriod] = useState(false);
  const [flow, setFlow] = useState<string | null>(null);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [mood, setMood] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [settings, setSettings] = useState({ biometric: true, blur: true, proactive: true });

  const load = () => {
    api.get<any>("/cycle/predictions").then(setPred).catch(() => {});
    api.get<any[]>("/cycle/logs").then(setLogs).catch(() => {});
  };
  useEffect(() => {
    api.get("/auth/me").then(setUser).catch(() => {});
    load();
  }, []);

  const toggleSymptom = (s: string) =>
    setSymptoms((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]));

  async function save() {
    if (!isPeriod && !flow && !symptoms.length && !mood && !notes.trim()) {
      alert("Pick something to log first");
      return;
    }
    try {
      await api.post("/cycle/logs", {
        is_period: isPeriod,
        flow: flow?.toLowerCase() || null,
        symptoms: symptoms.map((s) => s.toLowerCase()),
        mood,
        notes: notes.trim() || null,
      });
      setIsPeriod(false); setFlow(null); setSymptoms([]); setMood(null); setNotes("");
      load();
      alert("📝 Logged — Mira will factor this into your check-ins");
    } catch {
      alert("Couldn't save the log");
    }
  }

  const phase = pred?.phase;
  const pct = pred?.has_data ? Math.min(pred.cycle_day / pred.avg_cycle_length, 1) : 0;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.head}>
        <View style={styles.ava}>
          <Text style={styles.avaText}>{(user?.name || "M")[0]}</Text>
        </View>
        <Text style={styles.nm}>{user?.name || "Mira user"}</Text>
        <Text style={styles.sub}>{user?.email || ""}</Text>
      </View>

      {/* cycle card */}
      <View style={styles.cycleCard}>
        <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
          <View style={styles.ring}>
            <Text style={styles.ringK}>DAY</Text>
            <Text style={styles.ringN}>{pred?.cycle_day ?? "–"}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.phase}>
              {phase ? `${phaseEmoji[phase] || ""} ${phase} phase` : "No cycle data yet"}
            </Text>
            <Text style={styles.phaseNote}>
              {pred?.has_data ? pred.phase_note : "Log your first period day to unlock predictions and proactive AI check-ins."}
            </Text>
          </View>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${pct * 100}%` }]} />
        </View>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statK}>NEXT PERIOD</Text>
            <Text style={styles.statV}>
              {pred?.next_period ? new Date(pred.next_period).toLocaleDateString([], { day: "numeric", month: "short" }) : "–"}
            </Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statK}>IN</Text>
            <Text style={styles.statV}>{pred?.days_until_next ?? "–"} days</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statK}>FERTILITY</Text>
            <Text style={styles.statV}>{pred?.is_fertile ? "Window 🌸" : "Low"}</Text>
          </View>
        </View>
      </View>

      {/* log panel */}
      <View style={styles.card}>
        <Text style={styles.label}>TODAY'S LOG</Text>
        <View style={styles.row}>
          <Pressable style={[styles.flowOpt, isPeriod && styles.flowOn]} onPress={() => setIsPeriod(!isPeriod)}>
            <Text style={[styles.flowTxt, isPeriod && { color: theme.roseDeep }]}>🩸 Period day</Text>
          </Pressable>
          {["Light", "Medium", "Heavy"].map((f) => (
            <Pressable key={f} style={[styles.flowOpt, flow === f && styles.flowOn]} onPress={() => setFlow(flow === f ? null : f)}>
              <Text style={[styles.flowTxt, flow === f && { color: theme.roseDeep }]}>{f}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.label, { marginTop: 16 }]}>SYMPTOMS</Text>
        <View style={styles.row}>
          {SYMPTOMS.map((s) => (
            <Pressable key={s} style={[styles.chip, symptoms.includes(s) && styles.chipOn]} onPress={() => toggleSymptom(s)}>
              <Text style={[styles.chipTxt, symptoms.includes(s) && { color: "#fff" }]}>{s}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.label, { marginTop: 16 }]}>MOOD</Text>
        <View style={styles.row}>
          {MOODS.map((m) => (
            <Pressable key={m} style={[styles.chip, mood === m && styles.chipOn]} onPress={() => setMood(mood === m ? null : m)}>
              <Text style={[styles.chipTxt, mood === m && { color: "#fff" }]}>{MOOD_EMOJI[m]} {m}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.label, { marginTop: 16 }]}>NOTES</Text>
        <TextInput
          style={styles.input}
          placeholder="How was your day, body-wise?"
          placeholderTextColor="#a99bb8"
          value={notes}
          onChangeText={setNotes}
        />
        <Pressable style={styles.saveBtn} onPress={save}>
          <Text style={styles.saveTxt}>Save log</Text>
        </Pressable>
      </View>

      {/* history */}
      <Text style={styles.secTitle}>Recent history</Text>
      <View style={styles.card}>
        {logs.length === 0 && <Text style={styles.sub}>Nothing logged yet.</Text>}
        {logs.slice(0, 8).map((l) => (
          <View key={l.id} style={styles.logRow}>
            <View style={styles.logDate}>
              <Text style={{ color: theme.violetDeep, fontWeight: "800", fontSize: 11 }}>
                {new Date(l.logged_on).toLocaleDateString([], { day: "numeric", month: "short" })}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.logBody}>
                {l.is_period ? "🩸 Period day" : "Log"}
                {l.flow ? ` · ${l.flow} flow` : ""}
              </Text>
              {l.symptoms?.length > 0 && <Text style={styles.sub}>{l.symptoms.join(" · ")}</Text>}
              {l.notes && <Text style={styles.sub}>“{l.notes}”</Text>}
              {l.mood && <Text style={styles.sub}>mood: {MOOD_EMOJI[l.mood]} {l.mood}</Text>}
            </View>
          </View>
        ))}
      </View>

      {/* settings */}
      <Text style={styles.secTitle}>Privacy &amp; settings</Text>
      <View style={styles.card}>
        {([
          ["biometric", "Biometric app lock"],
          ["blur", "Privacy blur"],
          ["proactive", "Proactive care nudges"],
        ] as const).map(([key, title]) => (
          <View key={key} style={styles.settingRow}>
            <Text style={{ fontWeight: "700", fontSize: 14, color: theme.ink }}>{title}</Text>
            <Switch
              value={settings[key]}
              onValueChange={() => setSettings((s) => ({ ...s, [key]: !s[key] }))}
              trackColor={{ true: theme.violet, false: "#ddd6fe" }}
            />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 40 },
  head: { alignItems: "center", paddingTop: 10 },
  ava: {
    width: 76, height: 76, borderRadius: 38, backgroundColor: theme.violet,
    alignItems: "center", justifyContent: "center",
  },
  avaText: { color: "#fff", fontSize: 28, fontWeight: "800" },
  nm: { fontSize: 19, fontWeight: "800", color: theme.ink, marginTop: 8 },
  sub: { fontSize: 12.5, color: theme.inkSoft, marginTop: 2 },
  cycleCard: {
    backgroundColor: theme.violetDeep,
    borderRadius: 24,
    padding: 18,
    marginTop: 16,
    shadowColor: theme.violetDeep,
    shadowOpacity: 0.4,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  ring: {
    width: 96, height: 96, borderRadius: 48, borderWidth: 8, borderColor: "rgba(255,255,255,0.35)",
    alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.15)",
  },
  ringK: { color: "rgba(255,255,255,0.9)", fontSize: 11, fontWeight: "700" },
  ringN: { color: "#fff", fontSize: 26, fontWeight: "900" },
  phase: { color: "#fff", fontSize: 15, fontWeight: "800", textTransform: "capitalize" },
  phaseNote: { color: "rgba(255,255,255,0.9)", fontSize: 12.5, lineHeight: 17, marginTop: 5 },
  track: { height: 8, backgroundColor: "rgba(255,255,255,0.25)", borderRadius: 99, marginTop: 14, overflow: "hidden" },
  fill: { height: 8, backgroundColor: "#fff", borderRadius: 99 },
  statsRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  stat: { flex: 1, backgroundColor: "rgba(255,255,255,0.16)", borderRadius: 14, padding: 10 },
  statK: { color: "rgba(255,255,255,0.85)", fontSize: 9.5, fontWeight: "800", letterSpacing: 0.5 },
  statV: { color: "#fff", fontSize: 15, fontWeight: "800", marginTop: 3 },
  card: {
    backgroundColor: "#fff", borderRadius: 20, padding: 16, marginTop: 14,
    borderWidth: 1, borderColor: "rgba(43,27,61,0.05)",
    shadowColor: "#2b1b3d", shadowOpacity: 0.08, shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 }, elevation: 4,
  },
  label: { fontSize: 11.5, fontWeight: "800", color: theme.inkSoft, letterSpacing: 0.5, marginBottom: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  flowOpt: { flex: 1, minWidth: 70, alignItems: "center", paddingVertical: 10, borderRadius: 14, backgroundColor: "#f4f0f8" },
  flowOn: { backgroundColor: "#ffe4e6", borderWidth: 1.5, borderColor: theme.rose },
  flowTxt: { fontSize: 12.5, fontWeight: "700", color: theme.inkSoft },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, backgroundColor: "#f4f0f8" },
  chipOn: { backgroundColor: theme.violet },
  chipTxt: { fontSize: 12.5, fontWeight: "700", color: theme.inkSoft, textTransform: "capitalize" },
  input: {
    borderWidth: 1.5, borderColor: "#ece5f5", borderRadius: 14, paddingHorizontal: 14,
    paddingVertical: 12, fontSize: 14.5, color: theme.ink,
  },
  saveBtn: {
    backgroundColor: theme.violet, borderRadius: 16, paddingVertical: 14,
    alignItems: "center", marginTop: 14,
  },
  saveTxt: { color: "#fff", fontWeight: "800", fontSize: 15 },
  secTitle: { fontSize: 15, fontWeight: "800", color: theme.ink, marginTop: 18, marginBottom: 2 },
  logRow: { flexDirection: "row", gap: 11, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: theme.line },
  logDate: { backgroundColor: "#f3edff", paddingHorizontal: 8, paddingVertical: 6, borderRadius: 9, alignSelf: "flex-start" },
  logBody: { fontSize: 13.5, fontWeight: "700", color: theme.ink },
  settingRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.line,
  },
});
