import React, { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { IconBox } from "../components/Icons.jsx";

export default function SOS({ showToast, sheet, setSheet }) {
  const [armed, setArmed] = useState(false);
  const [status, setStatus] = useState("");
  const [activeAlert, setActiveAlert] = useState(null);
  const [contacts, setContacts] = useState([]);
  const armTimer = useRef(null);

  useEffect(() => {
    api.get("/sos/contacts").then(setContacts).catch(() => {});
    api.get("/sos/alerts").then((a) => {
      const act = a.find((x) => x.status === "active");
      if (act) { setActiveAlert(act); setStatus("Demo alert saved — no one notified"); }
    }).catch(() => {});
    return () => { clearTimeout(armTimer.current); };
  }, []);

  async function triggerSOS(kind, message) {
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
      showToast("Saved to demo account only. No notification or dispatch was sent.");
      return true;
    } catch {
      showToast("Couldn't save the demo record");
      return false;
    }
  }

  function onPressSOS() {
    if (armed) {
      clearTimeout(armTimer.current);
      setArmed(false);
      triggerSOS("panic", "Emergency SOS triggered from Mira app");
    } else {
      setArmed(true);
      setStatus("Tap again to save a demo alert; no one will be notified");
      armTimer.current = setTimeout(() => { setArmed(false); setStatus(""); }, 4000);
    }
  }

  async function resolveAlert() {
    if (!activeAlert) return;
    try {
      await api.patch(`/sos/alerts/${activeAlert.id}/resolve`, {});
      setActiveAlert(null);
      setStatus("Demo record marked resolved");
      showToast("Demo record marked resolved");
    } catch { showToast("Couldn't update the demo record"); }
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
          Demo only: saves a record in the shared account. No contacts or services are notified.
          In immediate danger, call <a href="tel:112">112</a> in India or your local emergency number.
        </p>

        <div className="sos-btn-wrap">
          <span className="sos-pulse" /><span className="sos-pulse" /><span className="sos-pulse" />
          <button className={`sos-btn ${armed ? "armed" : ""}`} onClick={onPressSOS}>
            {armed ? "SURE?" : "SOS"}
          </button>
        </div>
        <div className="sos-status">{status || (activeAlert ? "Alert active" : "Tap twice to save a demo alert")}</div>

        {activeAlert && (
          <button className="btn flat small" style={{ marginTop: 8 }} onClick={resolveAlert}>
            Mark alert resolved
          </button>
        )}
      </div>

      <div className="sos-grid">
        <div className="sos-tile"><span className="tt">Live location unavailable</span><span className="ss">Location is not shared with contacts.</span></div>
        <div className="sos-tile"><span className="tt">Audio recording unavailable</span><span className="ss">No audio is recorded or attached.</span></div>

        <button className="sos-tile" onClick={() => triggerSOS("sos_pad", "Urgent sanitary supplies needed")}>
          <span className="ic" style={{ background: "#fce7f3", color: "#be185d" }}><IconBox /></span>
          <span className="tt">SOS Pad</span>
          <span className="ss">Demo record only — no dispatch</span>
        </button>

        <button className="sos-tile" onClick={() => setSheet({ type: "harass" })}>
          <span className="ic" style={{ background: "#ede9fe", color: "#6d28d9" }}>⚖️</span>
          <span className="tt">Report</span>
          <span className="ss">Demo record only — no report sent</span>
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
            <button className="del" onClick={async () => { try { await api.del(`/sos/contacts/${c.id}`); setContacts((x) => x.filter((y) => y.id !== c.id)); } catch { showToast("Couldn't delete contact"); } }}>×</button>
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
        Contacts are stored in the shared demo account and are not notified automatically.
      </p>

      {sheet?.type === "harass" && (
        <div className="sheet-backdrop" onClick={() => setSheet(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="grab" />
            <h3>Report harassment</h3>
            <p className="sub" style={{ marginBottom: 12 }}>
              This saves a demo record in the shared account only. It is not anonymous and is not sent to a safety team or authorities. Do not enter sensitive details.
            </p>
            <form onSubmit={async (e) => {
              e.preventDefault();
              const text = new FormData(e.target).get("details");
              if (await triggerSOS("harassment", String(text))) setSheet(null);
            }}>
              <textarea className="input" name="details" rows={4} required placeholder="What happened? (date, place, person…)" />
              <button className="btn" style={{ width: "100%", marginTop: 12 }} type="submit">
                Save demo record
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
