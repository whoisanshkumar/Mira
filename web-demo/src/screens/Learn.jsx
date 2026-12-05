import React, { useEffect, useState } from "react";
import { api } from "../api.js";
import { IconPlay } from "../components/Icons.jsx";

const TOPICS = [
  { id: "all", label: "All" },
  { id: "periods", label: "Periods" },
  { id: "sex-ed", label: "Sex-ed" },
  { id: "mental-health", label: "Mental health" },
  { id: "menopause", label: "Menopause" },
];

const DOCTORS = [
  { name: "Dr. Meera Nair", spec: "Gynecologist · 12 yrs", fee: 499, g: "g-rose", initials: "MN" },
  { name: "Dr. Aisha Khan", spec: "Adolescent health · 9 yrs", fee: 399, g: "g-violet", initials: "AK" },
  { name: "Dr. Sanya Kapoor", spec: "General gynecology · 15 yrs", fee: 599, g: "g-mint", initials: "SK" },
];

function fmtViews(n) {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : `${n}`;
}

export default function Learn({ showToast, sheet, setSheet }) {
  const [reels, setReels] = useState([]);
  const [topic, setTopic] = useState("all");
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syntheticData, setSyntheticData] = useState(null);
  const [fedcycle, setFedcycle] = useState(null);

  const load = () => {
    api.get("/reels").then(setReels).catch(() => {}).finally(() => setLoading(false));
    api.get("/consultations").then(setBookings).catch(() => {});
    api.get("/datasets/synthetic-questionnaire").then(setSyntheticData).catch(() => setSyntheticData({ available: false }));
    api.get("/datasets/fedcycle-summary").then(setFedcycle).catch(() => setFedcycle({ available: false }));
  };
  useEffect(load, []);

  const filtered = reels.filter((r) => topic === "all" || r.topic === topic);

  function openBooking(doc) {
    const slots = [2, 4, 26, 30].map((hours) => new Date(Date.now() + hours * 3600e3).toISOString());
    setSheet({ type: "book", doc, slots, slot: slots[0] });
  }

  async function confirmBooking() {
    const { doc, slot } = sheet;
    try {
      await api.post("/consultations", {
        doctor_name: doc.name,
        specialty: doc.spec,
        scheduled_at: slot,
        fee_inr: doc.fee,
      });
      setSheet(null);
      showToast(`Demo appointment saved for ${doc.name}; no booking was made`);
      load();
    } catch (e) {
      showToast("Booking failed, try again");
    }
  }

  return (
    <div className="page">
      <div className="h-row" style={{ marginTop: 6 }}>
        <div className="h2">Learn &amp; Consult</div>
        <span className="chip plain">{bookings.length} booking{bookings.length === 1 ? "" : "s"}</span>
      </div>
      <p className="sub" style={{ margin: "4px 2px 12px" }}>
        The YouTube video is real; the other video cards, clinicians and appointments are fictional demos, not verified care.
      </p>

      {fedcycle?.available && <details className="card synthetic-dataset" style={{ marginBottom: 14 }}>
        <summary><strong>📊 FedCycle research data</strong> · {fedcycle.rows} cycle rows</summary>
        <p className="sub" style={{ margin: "8px 0" }}>Research-data description only—not a population norm, prediction, diagnosis, treatment guidance or contraception. Records can repeat for the same client. Origin and reuse rights of this uploaded copy are not verified.</p>
        <div className="dataset-row"><span>Distinct non-empty client IDs</span><strong>{fedcycle.unique_client_ids}</strong></div>
        <div className="dataset-row"><span>Repeated client/cycle keys</span><strong>{fedcycle.duplicate_client_cycle_rows}</strong></div>
        <div className="dataset-row"><span>Mean cycle length, per row</span><strong>{fedcycle.cycle_length_mean_days == null ? "Unavailable" : `${fedcycle.cycle_length_mean_days.toFixed(2)} days`}</strong></div>
        <p className="sub" style={{ marginTop: 8 }}>Length mean uses {fedcycle.cycle_length_numeric_rows} numeric rows; {fedcycle.cycle_length_missing_or_invalid} missing or invalid. Estimated ovulation day missing in {fedcycle.estimated_ovulation_missing} rows. Individual rows are not displayed.</p>
        <p className="sub">Possible source (not verified against this file): <a href="https://epublications.marquette.edu/data_nfp/7/" target="_blank" rel="noopener noreferrer">Fehring, Menstrual Cycle Data (2012)</a>. The source lists noncommercial and no-derivatives conditions.</p>
      </details>}

      {syntheticData?.available && <details className="card synthetic-dataset" style={{ marginBottom: 14 }}>
        <summary><strong>🧪 Synthetic questionnaire demo</strong> · {syntheticData.rows} fictional responses</summary>
        <p className="sub" style={{ margin: "8px 0" }}>Test data only—not real participants, medical evidence, or your personal health history. These numbers do not train Mira or guide its medical responses.</p>
        <div className="log-label">Tracking comfort · fictional responses</div>
        {syntheticData.tracking_comfort.map((item) => <div className="dataset-row" key={item.label}>
          <span>{item.label}</span><strong>{item.count}</strong>
        </div>)}
        <p className="sub" style={{ marginTop: 8 }}>Missing mid-cycle answer: {syntheticData.quality.midcycle_changes_missing}. No missing answer was filled in.</p>
      </details>}

      <div className="chips scroll" style={{ marginBottom: 14 }}>
        {TOPICS.map((t) => (
          <button key={t.id} className={`chip ${topic === t.id ? "on" : "plain"}`} onClick={() => setTopic(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {(topic === "all" || topic === "periods") && (
        <div className="card reel-card period-video-card">
          <div className="video-embed">
            <iframe
              src="https://www.youtube-nocookie.com/embed/uU6Hjs4bb-4"
              title="Periods video on YouTube"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
          <div className="reel-meta">
            <div className="title">Periods video</div>
            <div className="sub" style={{ marginTop: 5 }}>From YouTube · Shared by you</div>
            <a className="video-link" href="https://www.youtube.com/watch?v=uU6Hjs4bb-4" target="_blank" rel="noopener noreferrer">
              Watch on YouTube ↗
            </a>
          </div>
        </div>
      )}

      {loading && [0, 1].map((i) => (
        <div key={i} className="card reel-card"><div className="skel" style={{ height: 150, borderRadius: 0 }} /><div style={{ padding: 15 }}><div className="skel" style={{ height: 16, width: "85%" }} /><div className="skel" style={{ height: 12, width: "50%", marginTop: 10 }} /></div></div>
      ))}

      {filtered.map((r) => (
        <div key={r.id} className="card reel-card">
          <div className={`reel-cover g-${r.gradient}`}>
            <span className="topic-tag">{r.topic.replace("-", " ")}</span>
            <button className="play" onClick={() => showToast("▶︎ Video would stream via Mux in production")}>
              <IconPlay />
            </button>
            <span className="dur">{Math.floor(r.duration_sec / 60)}:{String(r.duration_sec % 60).padStart(2, "0")}</span>
          </div>
          <div className="reel-meta">
            <div className="title">{r.title}</div>
            <div className="doc-row">
              <span className={`doc-ava g-${r.gradient}`}>{r.doctor_name.split(" ").slice(-2).map((w) => w[0]).join("")}</span>
              <span className="nm">{r.doctor_name}</span>
              <span className="badge-verified">Demo card · not verified</span>
              <span className="vw" style={{ marginLeft: "auto" }}>{fmtViews(r.views)} views</span>
            </div>
          </div>
        </div>
      ))}

      <div className="sec-title">Demo consultation records</div>
      {DOCTORS.map((d) => (
        <div key={d.name} className="doc-book">
          <span className={`doc-ava ${d.g}`} style={{ width: 44, height: 44, fontSize: 15 }}>{d.initials}</span>
          <div className="info">
            <div className="nm">{d.name}</div>
            <div className="sp">{d.spec} · <b>₹{d.fee}</b></div>
          </div>
          <button className="btn small" onClick={() => openBooking(d)}>Save demo</button>
        </div>
      ))}

      {bookings.length > 0 && (
        <>
          <div className="sec-title">Demo appointments</div>
          <div className="card">
            {bookings.map((b) => (
              <div key={b.id} className="contact-row">
                <span className="contact-ava g-violet">{b.doctor_name.split(" ").slice(-2).map((w) => w[0]).join("")}</span>
                <div style={{ flex: 1 }}>
                  <div className="nm">{b.doctor_name}</div>
                  <div className="ph">{new Date(b.scheduled_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} · ₹{b.fee_inr}</div>
                </div>
                <span className="badge-verified" style={{ background: "#ede9fe", color: "#6d28d9" }}>demo only</span>
              </div>
            ))}
          </div>
        </>
      )}

      {sheet?.type === "book" && (
        <div className="sheet-backdrop" onClick={() => setSheet(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="grab" />
            <h3>Demo appointment: {sheet.doc.name}</h3>
            <p className="sub" style={{ marginBottom: 14 }}>
              Fictional clinician and illustrative fee ₹{sheet.doc.fee}. This only saves a demo record; no booking, video call or payment is arranged.
            </p>
            <div className="log-label">Pick a slot</div>
            <div className="chips" style={{ marginBottom: 16 }}>
              {sheet.slots.map((s) => (
                <button key={s} className={`chip ${sheet.slot === s ? "on" : "plain"}`}
                  onClick={() => setSheet({ ...sheet, slot: s })}>{new Date(s).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</button>
              ))}
            </div>
            <button className="btn" style={{ width: "100%" }} onClick={confirmBooking}>
              Save demo appointment
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
