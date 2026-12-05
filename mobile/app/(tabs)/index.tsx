import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Avatar from "../../components/Avatar";
import { api } from "../../lib/api";
import { theme } from "../../lib/theme";

const QUICK = ["What is the FedCycle dataset?", "What is PCOS?", "What are the symptoms of endometriosis?", "What is menopause?", "I feel unsafe right now"];

type Msg = { role: "user" | "assistant"; content: string };

export default function HomeScreen() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [datasetStatus, setDatasetStatus] = useState<{ available: boolean } | null>(null);
  const [engine, setEngine] = useState<string | null>(null);
  const [name, setName] = useState("there");
  const scrollRef = useRef<any>(null);

  useEffect(() => {
    api.get<Msg[]>("/chat/history").then(setMessages).catch(() => {});
    api.get<{ available: boolean }>("/datasets/gyn/status").then(setDatasetStatus).catch(() => setDatasetStatus({ available: false }));
    api.get<any>("/auth/me").then((u) => setName(u.name)).catch(() => {});
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, busy]);

  async function send(text?: string) {
    const msg = (text ?? input).trim();
    if (!msg || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: msg }]);
    setBusy(true);
    try {
      const res = await api.post<{ reply: string; engine: string }>("/chat", { message: msg });
      setMessages((m) => [...m, { role: "assistant", content: res.reply }]);
      setEngine(res.engine);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "I couldn't reach my brain — is the backend running?" }]);
    } finally {
      setBusy(false);
    }
  }


  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <ScrollView contentContainerStyle={styles.page} ref={scrollRef}>
        <Text style={styles.greet}>Hi {name} ✨</Text>
        <View style={styles.pill}>
          <Text style={styles.pillText}>Gynecology reference assistant</Text>
        </View>

        <Avatar moodTag="🌸 Mira is here with you" />

        <View style={styles.chipsRow}>
          {QUICK.map((q) => (
            <Pressable key={q} style={styles.chip} onPress={() => send(q)}>
              <Text style={styles.chipText}>{q}</Text>
            </Pressable>
          ))}
        </View>

        {messages.length === 0 && !busy && (
          <Bubble msg={{ role: "assistant", content: `Hi ${name}, I'm Mira, a gynecology reference assistant, not a doctor. The demo account is shared; don't enter private information.` }} />
        )}
        {messages.map((m, i) => <Bubble key={i} msg={m} />)}
        {busy && (
          <View style={[styles.bubble, styles.assistant]}>
            <ActivityIndicator color={theme.violet} />
          </View>
        )}
      </ScrollView>

      <View style={styles.privacy}>
        <Text style={styles.privacyText}>{datasetStatus === null ? "Checking GYN reference dataset…" : datasetStatus.available ? "GYN reference connected. Answers quote matching records; accuracy depends on the source." : "GYN reference dataset unavailable or not connected. Medical questions will receive an unavailable response."}</Text>
        <Text style={styles.privacyText}>Messages are stored in the shared demo account. Emergency detection is not comprehensive. Do not submit private records.</Text>
        {engine && <Text style={styles.privacyText}>{engine === "safety" ? "Emergency guidance" : engine === "gyn_dataset" ? "Extracted from the GYN reference dataset" : engine === "research_dataset" ? "Research dataset summary · not medical advice" : "Dataset-only policy response"}</Text>}
      </View>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Tell Mira how you feel…"
          placeholderTextColor="#a99bb8"
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => send()}
          returnKeyType="send"
        />
        <Pressable style={styles.send} onPress={() => send()}>
          <Text style={{ color: "#fff", fontSize: 17 }}>➤</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ msg }: { msg: Msg }) {
  const isUser = msg.role === "user";
  return (
    <View style={[styles.bubble, isUser ? styles.user : styles.assistant]}>
      <Text style={[styles.msgText, isUser && { color: "#fff" }]}>{msg.content}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 18, paddingBottom: 30 },
  greet: { fontSize: 23, fontWeight: "800", color: theme.ink, letterSpacing: -0.5 },
  pill: {
    alignSelf: "flex-start",
    backgroundColor: "#f3edff",
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
    marginTop: 9,
    marginBottom: 4,
  },
  pillText: { color: theme.violetDeep, fontWeight: "700", fontSize: 12.5 },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 10 },
  chip: {
    backgroundColor: "#f3edff",
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  chipText: { color: theme.violetDeep, fontWeight: "700", fontSize: 12.5 },
  bubble: { maxWidth: "86%", padding: 12, borderRadius: 18, marginBottom: 9 },
  assistant: { backgroundColor: "#fff", borderTopLeftRadius: 6, borderWidth: 1, borderColor: theme.line },
  user: { backgroundColor: theme.violet, alignSelf: "flex-end", borderBottomRightRadius: 6 },
  msgText: { fontSize: 14.5, lineHeight: 20, color: theme.ink },
  privacy: { paddingHorizontal: 18, paddingTop: 8, backgroundColor: theme.cream },
  privacyLabel: { fontSize: 11, fontWeight: "700", color: theme.inkSoft },
  privacyText: { fontSize: 10.5, lineHeight: 15, color: theme.inkSoft, marginTop: 4 },
  inputRow: {
    flexDirection: "row",
    gap: 9,
    padding: 14,
    paddingBottom: 18,
    backgroundColor: theme.cream,
    borderTopWidth: 1,
    borderTopColor: theme.line,
    alignItems: "center",
  },
  input: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14.5,
    borderWidth: 1.5,
    borderColor: "#ece5f5",
    color: theme.ink,
  },
  send: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: theme.rose,
    alignItems: "center",
    justifyContent: "center",
  },
});
