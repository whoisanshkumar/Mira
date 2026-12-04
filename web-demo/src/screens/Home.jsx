import React, { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import Avatar from "../components/Avatar.jsx";
import { IconSend } from "../components/Icons.jsx";

const QUICK = [
  "I have cramps today",
  "I'm feeling really moody",
  "Log my water intake as 2 liters",
  "Find a gynecologist near me",
  "I feel unsafe right now",
  "I have chest pain — is this serious?",
];

const PHASE_EMOJI = { menstrual: "🩸", follicular: "🌱", ovulatory: "🌸", luteal: "🌙" };

// MIRA tags are stripped server-side; this is defense-in-depth for display.
const stripTags = (s) => String(s || "").replace(/\[(?:EMOTION|ACTION)[^\]]*\]/gi, "").trim();

export default function Home({ user, shared, setShared, showToast, go }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [engine, setEngine] = useState(null);
  const [emotion, setEmotion] = useState(null);
  const [pred, setPred] = useState(shared.predictions || null);
  const bottomRef = useRef(null);

  useEffect(() => {
    api.get("/chat/history").then((h) => setMessages(h)).catch(() => {});
    api.get("/cycle/predictions").then((p) => {
      setPred(p);
      setShared((s) => ({ ...s, predictions: p }));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  async function send(text) {
    const msg = (text ?? input).trim();
    if (!msg || busy) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: msg }]);
    setBusy(true);
    try {
      const res = await api.post("/chat", { message: msg });
      setMessages((m) => [...m, { role: "assistant", content: stripTags(res.reply) }]);
      setEngine(res.engine);
      setEmotion(res.emotion || null);

      // [ACTION: ...] protocol — route the UI to the right module
      const action = res.action?.type;
      if (action === "TRIGGER_SOS_OVERLAY") {
        showToast("🚨 Emergency mode — opening your SOS Hub");
        go?.("sos");
      } else if (action === "FIND_CLINIC") {
        showToast(`📍 Finding a ${res.action?.payload?.specialty || "doctor"} near you`);
        go?.("map");
      } else if (action === "LOG_HEALTH_DATA") {
        showToast("✍️ Opening your tracker to save that");
        go?.("profile");
      }

      if (res.context_used && res.context_used.phase) {
        setPred((p) => ({ ...(p || {}), phase: res.context_used.phase, cycle_day: res.context_used.cycle_day }));
      }
    } catch (e) {
      showToast("Couldn't reach Mira — is the backend running?");
    } finally {
      setBusy(false);
    }
  }

  const phase = pred?.phase;
  const chipText = pred?.has_data
    ? `Day ${pred.cycle_day} · ${phase} ${PHASE_EMOJI[phase] || ""} · period in ${pred.days_until_next}d`
    : "Log your first period to wake up cycle insights";

  const name = user?.name || "there";
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="page">
      <div className="h-row">
        <div>
          <div className="greet">{hello}, {name} ✨</div>
          <span className="cycle-pill">{chipText}</span>
        </div>
      </div>

      <Avatar
        emotion={emotion}
        moodTag={
          emotion === "URGENT_ALERT"
            ? "🚨 Emergency mode — Mira is with you"
            : emotion === "EMPATHETIC"
              ? "💜 Mira is listening"
              : phase
                ? `${PHASE_EMOJI[phase] || ""} Mira is here with you`
                : "💜 Tap a question below"
        }
      />

      <div className="chips scroll" style={{ margin: "4px 0 12px" }}>
        {QUICK.map((q) => (
          <button key={q} className="chip" onClick={() => send(q)}>{q}</button>
        ))}
      </div>

      <div className="chat">
        {messages.length === 0 && !busy && (
          <div className="msg assistant">
            hi {name} 🌸 I'm Mira — your safe space. I know where you are in your cycle, so I can
            check in before you even ask. period questions, mood swings, sex-ed, or just a bad day:
            tell me anything. what's on your mind?
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>{stripTags(m.content)}</div>
        ))}
        {busy && (
          <div className="msg assistant typing"><i /><i /><i /></div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        className="chat-input-row"
        onSubmit={(e) => { e.preventDefault(); send(); }}
      >
        <input
          className="input"
          placeholder="Tell Mira how you feel…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button className="send-btn" type="submit" aria-label="Send"><IconSend /></button>
      </form>

      {engine && (
        <div className="engine-note">
          {engine === "mock"
            ? "⚙ mock engine — add OPENAI_API_KEY or ANTHROPIC_API_KEY in backend/.env for GPT-4o / Claude"
            : `⚡ powered by ${engine}`}
        </div>
      )}
    </div>
  );
}
