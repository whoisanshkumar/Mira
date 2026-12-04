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
import { phaseEmoji, theme } from "../../lib/theme";

const QUICK = [
  "I have cramps today",
  "I'm feeling really moody",
  "Explain my cycle phases",
  "I feel unsafe right now",
];

type Msg = { role: "user" | "assistant"; content: string };

export default function HomeScreen() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [pred, setPred] = useState<any>(null);
  const [name, setName] = useState("there");
  const scrollRef = useRef<any>(null);

  useEffect(() => {
    api.get<Msg[]>("/chat/history").then(setMessages).catch(() => {});
    api.get<any>("/cycle/predictions").then(setPred).catch(() => {});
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
      const res = await api.post<{ reply: string }>("/chat", { message: msg });
      setMessages((m) => [...m, { role: "assistant", content: res.reply }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "I couldn't reach my brain — is the backend running?" }]);
    } finally {
      setBusy(false);
    }
  }

  const chipText = pred?.has_data
    ? `Day ${pred.cycle_day} · ${phaseEmoji[pred.phase] || ""} ${pred.phase} · period in ${pred.days_until_next}d`
    : "Log your first period to unlock insights";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <ScrollView contentContainerStyle={styles.page} ref={scrollRef}>
        <Text style={styles.greet}>Hi {name} ✨</Text>
        <View style={styles.pill}>
          <Text style={styles.pillText}>{chipText}</Text>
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
          <Bubble msg={{ role: "assistant", content: `hi ${name} 🌸 I'm Mira — your safe space. period questions, mood swings, sex-ed, or just a bad day: tell me anything.` }} />
        )}
        {messages.map((m, i) => <Bubble key={i} msg={m} />)}
        {busy && (
          <View style={[styles.bubble, styles.assistant]}>
            <ActivityIndicator color={theme.violet} />
          </View>
        )}
      </ScrollView>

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
