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
  const [profile, setProfile] = useState({ age: "", sex: "", allergies: "", conditions: "", medications: "" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [importText, setImportText] = useState("");
  const [importPreview, setImportPreview] = useState(null);
  const [importError, setImportError] = useState("");
  const [importBusy, setImportBusy] = useState(false);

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
      showToast("Profile saved to the shared demo account");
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
      showToast("Log saved to the shared demo account");
      setIsPeriod(false); setFlow(null); setSymptoms([]); setMood(null); setNotes("");
      load();
    } catch {
      showToast("Couldn't save the log");
    } finally {
      setSaving(false);
    }
  }

  async function previewCsv(event) {
    const file = event.target.files?.[0];
    setImportPreview(null); setImportText(""); setImportError("");
    if (!file) return;
    if (file.size > 1_000_000) { setImportError("Choose a CSV under 1 MB."); return; }
    setImportBusy(true);
    try {
      const text = await file.text();
      const result = await api.post("/cycle/import/preview", { csv_text: text });
      setImportText(text); setImportPreview(result);
    } catch (error) {
      setImportError(typeof error.message === "string" ? error.message : "Could not read this CSV.");
    } finally { setImportBusy(false); }
  }

  async function confirmImport() {
    setImportBusy(true); setImportError("");
    try {
      const result = await api.post("/cycle/import", { csv_text: importText });
      setImportPreview(null); setImportText("");
      showToast(`Imported ${result.added} days; ${result.unchanged} already existed.`);
      load();
    } catch (error) {
      setImportError(typeof error.message === "string" ? error.message : "Import failed.");
    } finally { setImportBusy(false); }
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
              {pred?.has_data ? pred.phase_note : "Add a recent period day to see estimated cycle insights."}
            </div>
          </div>
        </div>
        <div className="cycle-stats">
          <div><div className="k">Next period</div><div className="v">
            {pred?.next_period ? new Date(pred.next_period).toLocaleDateString([], { day: "numeric", month: "short" }) : "–"}
          </div></div>
          <div><div className="k">In</div><div className="v">{pred?.days_until_next ?? "–"} days</div></div>
          <div><div className="k">Fertility</div><div className="v">{pred?.has_data ? (pred.is_fertile ? "Est. window" : "Outside est.") : "Unknown"}</div></div>
        </div>
      </div>

      <p className="sub" style={{ marginTop: 8, fontSize: 11.5 }}>Cycle and fertile-window estimates are approximate and not contraception.</p>

      <div className="card log-panel">
        <div className="log-label">Import cycle history</div>
        <p className="sub">Preview a CSV before importing. This demo uses a shared account: do not upload personal health data here unless you accept that other demo users may see it.</p>
        <label className="btn ghost small" style={{ marginTop: 12 }}>
          {importBusy ? "Working…" : "Choose CSV"}
          <input type="file" accept=".csv,text/csv" onChange={previewCsv} disabled={importBusy} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} />
        </label>
        {importError && <p className="chat-error" role="alert">{importError}</p>}
        {importPreview && <div className="sub" style={{ marginTop: 12 }}>
          <strong>{importPreview.rows.length} records · {importPreview.period_days} period days</strong>
          <p>{importPreview.errors.length} invalid rows · {importPreview.warnings_count} records need review</p>
          <p>Missing end dates import only the start day. Predicted dates are not imported. Existing logs are preserved. Records marked as simulated are rejected.</p>
          {importPreview.errors.map((e, i) => <p key={`e${i}`}>Row {e.row}: {e.reason}</p>)}
          {importPreview.rows.filter((r) => r.warnings.length).map((r) => <p key={r.start_date}>{r.start_date}: {r.warnings.join(" ")}</p>)}
          <button className="btn small" style={{ marginTop: 10 }} disabled={importBusy || !importPreview.rows.length || !!importPreview.errors.length || importPreview.rows.some((r) => r.warnings.some((w) => w.includes("Overlaps")))} onClick={confirmImport}>Confirm import to demo account</button>
        </div>}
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
            Stored in the shared demo account. These fields are not automatically sent to the AI or considered in chat. Do not enter sensitive data here.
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

      <div className="sec-title">Privacy &amp; settings</div>
      <div className="card" style={{ padding: 14 }}><p className="sub">Biometric lock, privacy blur and proactive nudges are not implemented in this demo.</p></div>

      <p className="sub center" style={{ marginTop: 14, fontSize: 11.5 }}>
        Demo only · Health data is stored in the demo database; do not treat this as private medical care.<br />
        Mira v1.0 · Phase 1 MVP
      </p>
    </div>
  );
}
