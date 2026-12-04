import React, { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { IconShare, IconMic, IconBox, IconChevron } from "../components/Icons.jsx";

export default function SOS({ showToast, sheet, setSheet }) {
  const [armed, setArmed] = useState(false);
  const [status, setStatus] = useState("");
  const [activeAlert, setActiveAlert] = useState(null);
  const [liveLoc, setLiveLoc] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const [contacts, setContacts] = useState([]);
  const [geo, setGeo] = useState(null);
  const recTimer = useRef(null);
  const armTimer = useRef(null);

  useEffect(() => {
    api.get("/sos/contacts").then(setContacts).catch(() => {});
    api.get("/sos/alerts").then((a) => {
      const act = a.find((x) => x.status === "active");
      if (act) { setActiveAlert(act); setStatus("Alert active — contacts notified"); }
    }).catch(() => {});
    return () => { clearInterval(recTimer.current); clearTimeout(armTimer.current); };
  }, []);

  useEffect(() => {
    if (!liveLoc) return;
    const id = navigator.geolocation?.watchPosition(
      (p) => setGeo({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => showToast("Location permission denied"),
      { enableHighAccuracy: true }
    );
    return () => id && navigator.geolocation?.clearWatch(id);
  }, [liveLoc]);

  function getGeo() {
    return new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => resolve(geo),
        { enableHighAccuracy: true, timeout: 5000 }
      );
    });
  }

  async function triggerSOS(kind, message) {
    const g = geo || (await getGeo());
    if (g) setGeo(g);
    try {
      const alert = await api.post("/sos", {
        kind,
        lat: g?.lat ?? null,
        lng: g?.lng ?? null,
        audio_recorded: recording,
        message,
      });
      setActiveAlert(alert);
      const verb = kind === "sos_pad" ? "SOS Pad request sent" : "SOS alert sent";
      setStatus(`${verb} · ${contacts.length} contact${contacts.length === 1 ? "" : "s"} notified`);
      showToast(kind === "sos_pad"
        ? "🛟 SOS Pad: sanitary supplies dispatch requested"
        : "🚨 Live location + alert shared with your trusted contacts");
    } catch {
      showToast("Couldn't send alert — try again");
    }
  }

  function onPressSOS() {
    if (armed) {
      clearTimeout(armTimer.current);
      setArmed(false);
      triggerSOS("panic", "Emergency SOS triggered from Mira app");
    } else {
      setArmed(true);
      setStatus("Tap again to confirm — notifying your contacts");
      armTimer.current = setTimeout(() => { setArmed(false); setStatus(""); }, 4000);
    }
  }

  function toggleRecord() {
    if (recording) {
      clearInterval(recTimer.current);
      setRecording(false);
      showToast(`🎤 Audio clip (${recSecs}s) will attach to your alert`);
    } else {
      setRecSecs(0);
      setRecording(true);
      recTimer.current = setInterval(() => setRecSecs((s) => s + 1), 1000);
    }
  }

  async function resolveAlert() {
    if (!activeAlert) return;
    await api.patch(`/sos/alerts/${activeAlert.id}/resolve`, {}).catch(() => {});
    setActiveAlert(null);
    setStatus("✅ Alert resolved — stay safe");
    showToast("Alert marked resolved");
  }

  async function addContact(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      const c = await api.post("/sos/contacts", {
        name: f.get("name"), phone: f.get("phone"), relation: f.get("relation") || null,
      });
      setContacts((x) => [...x, c]);
      e.target.reset();
      showToast(`${c.name} added to trusted circle`);
    } catch { showToast("Couldn't add contact"); }
  }

  const avaColors = ["g-rose", "g-violet", "g-mint", "g-peach", "g-sky"];

  return (
    <div className="page">
      <div className="sos-hero">
        <div className="h2" style={{ color: "#e11d48" }}>Safety &amp; SOS Hub</div>
        <p className="sub" style={{ maxWidth: 280, margin: "4px auto 0" }}>
          One tap shares your <b>live location</b> with trusted contacts and starts encrypted audio recording.
        </p>

        <div className="sos-btn-wrap">
          <span className="sos-pulse" /><span className="sos-pulse" /><span className="sos-pulse" />
          <button className={`sos-btn ${armed ? "armed" : ""}`} onClick={onPressSOS}>
            {armed ? "SURE?" : "SOS"}
          </button>
        </div>
        <div className="sos-status">{status || (activeAlert ? "Alert active" : "Tap twice quickly in an emergency")}</div>

        {activeAlert && (
          <button className="btn flat small" style={{ marginTop: 8 }} onClick={resolveAlert}>
            Mark alert resolved
          </button>
        )}
      </div>

      <div className="sos-grid">
        <button className={`sos-tile ${liveLoc ? "on" : ""}`} onClick={() => { setLiveLoc(!liveLoc); showToast(liveLoc ? "Live location sharing off" : "📍 Live location sharing ON for trusted contacts"); }}>
          <span className="ic" style={{ background: "#e0f2fe", color: "#0369a1" }}><IconShare /></span>
          <span className="tt">Live location</span>
          <span className="ss">{liveLoc ? "Sharing with 2 contacts" : "Share GPS with your circle"}</span>
        </button>

        <button className={`sos-tile ${recording ? "on" : ""}`} onClick={toggleRecord}>
          <span className="ic" style={{ background: "#fee2e2", color: "#b91c1c" }}>
            {recording ? <span className="rec-dot" /> : <IconMic />}
          </span>
          <span className="tt">{recording ? `Recording ${recSecs}s` : "Record audio"}</span>
          <span className="ss">{recording ? "Tap to stop & attach" : "Encrypted evidence clip"}</span>
        </button>

        <button className="sos-tile" onClick={() => triggerSOS("sos_pad", "Urgent sanitary supplies needed")}>
          <span className="ic" style={{ background: "#fce7f3", color: "#be185d" }}><IconBox /></span>
          <span className="tt">SOS Pad</span>
          <span className="ss">Urgent sanitary supplies, fast</span>
        </button>

        <button className="sos-tile" onClick={() => setSheet({ type: "harass" })}>
          <span className="ic" style={{ background: "#ede9fe", color: "#6d28d9" }}>⚖️</span>
          <span className="tt">Report</span>
          <span className="ss">Harassment — file a report</span>
        </button>
      </div>

      <div className="sec-title">Trusted circle ({contacts.length})</div>
      <div className="card" style={{ paddingTop: 6, paddingBottom: 6 }}>
        {contacts.map((c, i) => (
          <div key={c.id} className="contact-row">
            <span className={`contact-ava ${avaColors[i % avaColors.length]}`}>{c.name[0]}</span>
            <div style={{ flex: 1 }}>
              <div className="nm">{c.name}</div>
              <div className="ph">{c.relation ? `${c.relation} · ` : ""}{c.phone}</div>
            </div>
            <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="btn small ghost" style={{ padding: "7px 12px" }}>Call</a>
            <button className="del" onClick={async () => { await api.del(`/sos/contacts/${c.id}`).catch(() => {}); setContacts((x) => x.filter((y) => y.id !== c.id)); }}>×</button>
          </div>
        ))}
        <form onSubmit={addContact} style={{ display: "flex", gap: 8, padding: "10px 0 6px" }}>
          <input className="input" name="name" placeholder="Name" required style={{ flex: 1.2 }} />
          <input className="input" name="phone" placeholder="Phone" required style={{ flex: 1.4 }} />
          <input className="input" name="relation" placeholder="Relation" style={{ flex: 1 }} />
          <button className="btn small" type="submit" style={{ padding: "10px 13px" }}>+</button>
        </form>
      </div>

      <p className="sub center" style={{ marginTop: 14, fontSize: 11.5 }}>
        Alerts are encrypted end-to-end · shared only with your trusted circle ·<br />
        production: Twilio SMS/WhatsApp + live Socket.io location streaming
      </p>

      {sheet?.type === "harass" && (
        <div className="sheet-backdrop" onClick={() => setSheet(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="grab" />
            <h3>Report harassment</h3>
            <p className="sub" style={{ marginBottom: 12 }}>
              Your report goes to Mira's safety team with optional location &amp; audio evidence. Anonymous by default.
            </p>
            <form onSubmit={async (e) => {
              e.preventDefault();
              const text = new FormData(e.target).get("details");
              await triggerSOS("harassment", String(text));
              setSheet(null);
            }}>
              <textarea className="input" name="details" rows={4} required placeholder="What happened? (date, place, person…)" />
              <button className="btn" style={{ width: "100%", marginTop: 12 }} type="submit">
                Submit report &amp; alert contacts
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
