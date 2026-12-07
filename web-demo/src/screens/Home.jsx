import React, { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import Avatar from "../components/Avatar.jsx";
import { IconSend } from "../components/Icons.jsx";

const QUICK = [
  "What is the FedCycle dataset?",
  "What is PCOS?",
  "What are the symptoms of endometriosis?",
  "Explain uterine fibroids",
  "What is menopause?",
  "I feel unsafe right now",
];

export default function Home({ user, shared, setShared, showToast, go }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [engine, setEngine] = useState(null);
  const [emotion, setEmotion] = useState(null);
  const [datasetStatus, setDatasetStatus] = useState(null);
  const [action, setAction] = useState(null);
  const [error, setError] = useState(null);
  const [historyReady, setHistoryReady] = useState(false);
  const controllerRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    api.get("/chat/history").then((h) => { if (mounted) setMessages(h); })
      .catch(() => { if (mounted) setError("Could not load earlier messages."); })
      .finally(() => { if (mounted) setHistoryReady(true); });
    api.get("/datasets/gyn/status").then((v) => { if (mounted) setDatasetStatus(v); }).catch(() => { if (mounted) setDatasetStatus({ available: false }); });
    return () => { mounted = false; controllerRef.current?.abort(); };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  async function send(text) {
    const msg = (text ?? input).trim();
    if (!msg || busy || !historyReady || controllerRef.current) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    const id = `reply-${Date.now()}`;
    setInput("");
    setError(null);
    setAction(null);
    setMessages((m) => [...m, { role: "user", content: msg }, { id, role: "assistant", content: "" }]);
    setBusy(true);
    const updateReply = (fn) => setMessages((messages) => messages.map((m) => m.id === id ? { ...m, content: fn(m.content) } : m));
    try {
      await api.streamChat(msg, {
        signal: controller.signal,
        onEvent: (event, data) => {
          if (event === "delta") updateReply((content) => content + data.text);
          if (event === "reset") updateReply(() => "");
          if (event === "done") {
            updateReply(() => data.reply);
            setEngine(data.engine);
            setEmotion(data.emotion || null);
            setAction(data.action || null);

          }
        },
      });
    } catch (e) {
      // A stopped response may have completed on the server just before cancellation.
      setMessages((m) => m.filter((item) => item.id !== id));
      setError(e.name === "AbortError" ? "Response stopped. You can send another message." : "Mira couldn't finish responding. Please try again.");
    } finally {
      controllerRef.current = null;
      setBusy(false);
    }
  }

  const name = user?.name || "there";
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="page">
      <div className="h-row">
        <div>
          <div className="greet">{hello}, {name} ✨</div>
          <span className="cycle-pill">Gynecology reference assistant</span>
        </div>
      </div>

      <Avatar
        emotion={emotion}
        moodTag={
          emotion === "URGENT_ALERT"
            ? "🚨 Emergency mode — Mira is with you"
            : emotion === "EMPATHETIC"
              ? "💜 Mira is listening"
              : "💜 Tap a question below"
        }
      />

      <div className="chips scroll" style={{ margin: "4px 0 12px" }}>
        {QUICK.map((q) => (
          <button key={q} className="chip" disabled={busy || !historyReady} onClick={() => send(q)}>{q}</button>
        ))}
      </div>

      <div className="chat" aria-live="polite" aria-busy={busy}>
        {messages.length === 0 && !busy && (
          <div className="msg assistant">
            Hi {name} 🌸 I'm Mira, a gynecology reference assistant, not a doctor.
            Answers are limited to the connected GYN reference dataset. This is a shared demo account; do not enter sensitive information.
          </div>
        )}
        {messages.map((m, i) => m.content && (
          <div key={m.id || i} className={`msg ${m.role}`}>{m.content}</div>
        ))}
        {busy && !messages[messages.length - 1]?.content && (
          <div className="msg assistant typing" aria-label="Mira is thinking"><i /><i /><i /></div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && <div className="chat-error" role="status">{error}</div>}
      {["TRIGGER_SOS_OVERLAY", "FIND_CLINIC", "LOG_HEALTH_DATA"].includes(action?.type) && !busy && (
        <button className="chat-action" onClick={() => go?.(action.type === "TRIGGER_SOS_OVERLAY" ? "sos" : action.type === "FIND_CLINIC" ? "map" : "profile")}>
          {action.type === "TRIGGER_SOS_OVERLAY" ? "Open SOS Hub" : action.type === "FIND_CLINIC" ? "View clinics" : "Open tracker"} →
        </button>
      )}
      <div className="chat-privacy">
        <p>{datasetStatus === null ? "Checking GYN reference dataset…" : datasetStatus.available
          ? "GYN reference file connected. Answers quote matching records; accuracy depends on the source. Not medical advice."
          : "GYN reference dataset unavailable or not connected. Medical questions will receive an unavailable response. The synthetic questionnaire and cycle logs are not medical references."}</p>
        <p>Messages are stored in the shared demo account; do not submit private records. Recognized emergencies receive separate guidance; detection is not comprehensive.</p>
      </div>
      <form
        className="chat-input-row"
        onSubmit={(e) => { e.preventDefault(); send(); }}
      >
        <input
          className="input"
          placeholder="Tell Mira how you feel…"
          aria-label="Message Mira"
          maxLength={4000}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        {busy
          ? <button className="send-btn" type="button" aria-label="Stop response" onClick={() => controllerRef.current?.abort()}>■</button>
          : <button className="send-btn" type="submit" aria-label="Send" disabled={!input.trim() || !historyReady}><IconSend /></button>}
      </form>

      {engine && (
        <div className="engine-note">
          {engine === "safety" ? "Emergency guidance" : engine === "gyn_dataset" ? "Extracted from the GYN reference dataset" : engine === "research_dataset" ? "Research dataset summary · not medical advice" : "Dataset-only policy response"}
        </div>
      )}
    </div>
  );
}
