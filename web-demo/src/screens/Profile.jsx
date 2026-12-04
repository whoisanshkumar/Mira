import React, { useEffect, useState } from "react";
import { api } from "../api.js";

const SYMPTOMS = ["Cramps", "Headache", "Bloating", "Fatigue", "Acne", "Backache", "Nausea"];
const MOODS = [
  { id: "happy", e: "😊" }, { id: "calm", e: "😌" }, { id: "moody", e: "😒" },
  { id: "anxious", e: "😰" }, { id: "tired", e: "🥱" }, { id: "sad", e: "😢" },
];
const PHASE_EMOJI = { menstrual: "🩸", follicular: "🌱", ovulatory: "🌸", luteal: "🌙" };

function Ring({ day, total }) {
  const pct = Math.min((day || 0) / total, 1);
  const r = 46, c = 2 * Math.PI * r;
  return (
    <svg width="112" height="112" viewBox="0 0 112 112">
      <circle cx="56" cy="56" r={r} fill="rgba(255,255,255,0.18)" strokeWidth="9" stroke="rgba(255,255,255,0.35)" />
      <circle
        cx="56" cy="56" r={r} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round"
        strokeDasharray={`${pct * c} ${c}`} transform="rotate(-90 56 56)"
        style={{ transition: "stroke-dasharray .6s ease" }}
      />
      <text x="56" y="52" textAnchor="middle" fontSize="13" fontWeight="700" fill="rgba(255,255,255,0.9)">DAY</text>
      <text x="56" y="76" textAnchor="middle" fontSize="26" fontWeight="900" fill="#fff">{day ?? "–"}</text>
    </svg>
  );
}

export default function Profile({ user, shared, setShared, showToast }) {
  const [pred, setPred] = useState(shared.predictions || null);
  const [logs, setLogs] = useState([]);
  const [isPeriod, setIsPeriod] = useState(false);
  const [flow, setFlow] = useState(null);
  const [symptoms, setSymptoms] = useState([]);
  const [mood, setMood] = useState(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({ biometric: true, blur: true, proactive: true });
  const [profile, setProfile] = useState({ age: "", sex: "", allergies: "", conditions: "", medications: "" });
  const [savingProfile, setSavingProfile] = useState(false);

  const load = () => {
    api.get("/cycle/predictions").then((p) => { setPred(p); setShared((s) => ({ ...s, predictions: p })); }).catch(() => {});
    api.get("/cycle/logs").then(setLogs).catch(() => {});
    api.get("/auth/me").then((u) => {
      setProfile({
        age: u.age ?? "",
        sex: u.sex || "",
        allergies: (u.allergies || []).join(", "),
        conditions: (u.conditions || []).join(", "),
        medications: (u.medications || []).join(", "),
      });
    }).catch(() => {});
  };
  useEffect(load, []);

  async function saveProfile() {
    setSavingProfile(true);
    try {
      await api.patch("/auth/me", {
        age: profile.age ? Number(profile.age) : null,
        sex: profile.sex || null,
        allergies: profile.allergies.split(",").map((s) => s.trim()).filter(Boolean),
        conditions: profile.conditions.split(",").map((s) => s.trim()).filter(Boolean),
        medications: profile.medications.split(",").map((s) => s.trim()).filter(Boolean),
      });
      showToast("💜 Saved — Mira will tailor check-ins with this");
    } catch {
      showToast("Couldn't save your profile");
    } finally {
      setSavingProfile(false);
    }
  }

  const toggle = (arr, set, v) =>
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  async function saveLog() {
    if (!isPeriod && !flow && !symptoms.length && !mood && !notes.trim()) {
      showToast("Pick something to log first");
      return;
    }
    setSaving(true);
    try {
      await api.post("/cycle/logs", {
        is_period: isPeriod,
        flow: flow?.toLowerCase() || null,
        symptoms: symptoms.map((s) => s.toLowerCase()),
        mood,
        notes: notes.trim() || null,
      });
      showToast("📝 Logged — Mira will factor this into your check-ins");
      setIsPeriod(false); setFlow(null); setSymptoms([]); setMood(null); setNotes("");
      load();
    } catch {
      showToast("Couldn't save the log");
    } finally {
      setSaving(false);
    }
  }

  const phase = pred?.phase;
  const initials = (user?.name || "M")[0].toUpperCase();

  return (
    <div className="page">
      <div className="profile-head">
        <div className="profile-ava">{initials}</div>
        <div className="nm">{user?.name || "Mira user"}</div>
        <div className="em">{user?.email || ""}</div>
        <span className="badge-verified" style={{ marginTop: 4 }}>💜 Demo account</span>
      </div>

      {/* cycle card */}
      <div className="cycle-card">
        <div className="glow" />
        <div className="cycle-ring-row">
          <Ring day={pred?.cycle_day} total={pred?.avg_cycle_length || 28} />
          <div style={{ flex: 1 }}>
            <div className="cycle-phase">
              {phase ? `${PHASE_EMOJI[phase] || ""} ${phase} phase` : "No cycle data yet"}
            </div>
            <div className="cycle-note">
              {pred?.has_data ? pred.phase_note : "Log your first period day to unlock predictions, phase insights and proactive AI check-ins."}
            </div>
          </div>
        </div>
        <div className="cycle-stats">
          <div><div className="k">Next period</div><div className="v">
            {pred?.next_period ? new Date(pred.next_period).toLocaleDateString([], { day: "numeric", month: "short" }) : "–"}
          </div></div>
          <div><div className="k">In</div><div className="v">{pred?.days_until_next ?? "–"} days</div></div>
          <div><div className="k">Fertility</div><div className="v">{pred?.is_fertile ? "Window 🌸" : "Low"}</div></div>
        </div>
      </div>

      {/* log today */}
      <div className="card log-panel">
        <div className="sec">
          <div className="log-label">Today's log</div>
          <div className="flow-row">
            <button className={`flow-opt ${isPeriod ? "on" : ""}`} onClick={() => setIsPeriod(!isPeriod)}>
              🩸 Period day
            </button>
            {["Light", "Medium", "Heavy"].map((f) => (
              <button key={f} className={`flow-opt ${flow === f ? "on" : ""}`} onClick={() => setFlow(flow === f ? null : f)}>
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="sec">
          <div className="log-label">Symptoms</div>
          <div className="chips">
            {SYMPTOMS.map((s) => (
              <button key={s} className={`chip ${symptoms.includes(s) ? "on" : "plain"}`} onClick={() => toggle(symptoms, setSymptoms, s)}>
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="sec">
          <div className="log-label">Mood</div>
          <div className="chips">
            {MOODS.map((m) => (
              <button key={m.id} className={`chip ${mood === m.id ? "on" : "plain"}`} onClick={() => setMood(mood === m.id ? null : m.id)}>
                {m.e} {m.id}
              </button>
            ))}
          </div>
        </div>

        <div className="sec">
          <div className="log-label">Notes</div>
          <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)}
            placeholder="How was your day, body-wise?" />
        </div>

        <button className="btn" style={{ width: "100%", marginTop: 14 }} onClick={saveLog} disabled={saving}>
          {saving ? "Saving…" : "Save log"}
        </button>
      </div>

      {/* health profile — feeds MIRA's AI context */}
      <div className="card log-panel">
        <div className="sec">
          <div className="log-label">Health profile</div>
          <p className="sub" style={{ fontSize: 11.5, marginTop: 4 }}>
            Allergies, conditions &amp; medicines here are what Mira considers in every chat —
            e.g. before discussing any medicine or remedy.
          </p>
        </div>
        <div className="sec">
          <div className="log-label">Age</div>
          <input className="input" type="number" min="1" max="120" value={profile.age}
            onChange={(e) => setProfile((p) => ({ ...p, age: e.target.value }))} placeholder="e.g. 24" />
        </div>
        <div className="sec">
          <div className="log-label">Sex</div>
          <div className="chips">
            {["female", "male", "intersex", "prefer not to say"].map((s) => (
              <button key={s} className={`chip ${profile.sex === s ? "on" : "plain"}`}
                onClick={() => setProfile((p) => ({ ...p, sex: p.sex === s ? "" : s }))}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <div className="sec">
          <div className="log-label">Allergies</div>
          <input className="input" value={profile.allergies}
            onChange={(e) => setProfile((p) => ({ ...p, allergies: e.target.value }))}
            placeholder="comma-separated, e.g. penicillin, peanuts" />
        </div>
        <div className="sec">
          <div className="log-label">Chronic conditions</div>
          <input className="input" value={profile.conditions}
            onChange={(e) => setProfile((p) => ({ ...p, conditions: e.target.value }))}
            placeholder="e.g. PCOS, thyroid, asthma" />
        </div>
        <div className="sec">
          <div className="log-label">Active medications</div>
          <input className="input" value={profile.medications}
            onChange={(e) => setProfile((p) => ({ ...p, medications: e.target.value }))}
            placeholder="e.g. Vitamin D, iron tablets" />
        </div>
        <button className="btn" style={{ width: "100%", marginTop: 14 }} onClick={saveProfile} disabled={savingProfile}>
          {savingProfile ? "Saving…" : "Save profile"}
        </button>
      </div>

      {/* history */}
      <div className="sec-title">Recent history</div>
      <div className="card" style={{ paddingTop: 6, paddingBottom: 6 }}>
        {logs.length === 0 && <p className="sub" style={{ padding: "12px 2px" }}>Nothing logged yet — your history will appear here.</p>}
        {logs.slice(0, 8).map((l) => (
          <div key={l.id} className="log-entry">
            <span className="log-date">
              {new Date(l.logged_on).toLocaleDateString([], { day: "numeric", month: "short" })}
            </span>
            <div className="body">
              <b>{l.is_period ? "🩸 Period day" : "Log"}</b>
              {l.flow && ` · ${l.flow} flow`}
              {l.symptoms?.length > 0 && <div>{l.symptoms.join(" · ")}</div>}
              {l.notes && <div className="mood-tag2">“{l.notes}”</div>}
              {l.mood && <div className="mood-tag2">mood: {MOODS.find((m) => m.id === l.mood)?.e} {l.mood}</div>}
            </div>
          </div>
        ))}
      </div>

      {/* settings */}
      <div className="sec-title">Privacy &amp; settings</div>
      <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {[
          ["biometric", "Biometric app lock", "Face / fingerprint to open Mira"],
          ["blur", "Privacy blur", "Hide chat previews in app switcher"],
          ["proactive", "Proactive care nudges", "Mira checks in based on your cycle"],
        ].map(([key, title, sub]) => (
          <div key={key} className="setting-row">
            <div>
              <div>{title}</div>
              <div className="sub" style={{ fontSize: 11.5, fontWeight: 500 }}>{sub}</div>
            </div>
            <button className={`switch ${settings[key] ? "on" : ""}`}
              onClick={() => { setSettings((s) => ({ ...s, [key]: !s[key] })); showToast(`${title} ${settings[key] ? "off" : "on"}`); }} />
          </div>
        ))}
      </div>

      <p className="sub center" style={{ marginTop: 14, fontSize: 11.5 }}>
        Field-level encryption for cycle &amp; chat logs · DPDP / HIPAA / GDPR aligned<br />
        Mira v1.0 · Phase 1 MVP
      </p>
    </div>
  );
}
