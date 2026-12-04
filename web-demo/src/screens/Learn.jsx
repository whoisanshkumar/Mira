import React, { useEffect, useState } from "react";
import { api } from "../api.js";
import { IconPlay, IconVerified } from "../components/Icons.jsx";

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

  const load = () => {
    api.get("/reels").then(setReels).catch(() => {}).finally(() => setLoading(false));
    api.get("/consultations").then(setBookings).catch(() => {});
  };
  useEffect(load, []);

  const filtered = reels.filter((r) => topic === "all" || r.topic === topic);

  function openBooking(doc) {
    const slots = ["Today 5:30 PM", "Today 7:00 PM", "Tomorrow 10:00 AM", "Tomorrow 6:30 PM"];
    setSheet({ type: "book", doc, slots, slot: slots[0] });
  }

  async function confirmBooking() {
    const { doc, slot } = sheet;
    const when = slot.startsWith("Today")
      ? new Date(Date.now() + 2 * 3600e3)
      : new Date(Date.now() + 26 * 3600e3);
    try {
      await api.post("/consultations", {
        doctor_name: doc.name,
        specialty: doc.spec,
        scheduled_at: when.toISOString(),
        fee_inr: doc.fee,
      });
      setSheet(null);
      showToast(`✅ Consultation booked with ${doc.name} — pay on the call`);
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
        Short reels from <b>verified gynecologists</b> — plus 1-on-1 video consultations.
      </p>

      <div className="chips scroll" style={{ marginBottom: 14 }}>
        {TOPICS.map((t) => (
          <button key={t.id} className={`chip ${topic === t.id ? "on" : "plain"}`} onClick={() => setTopic(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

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
              {r.verified && <span className="badge-verified"><IconVerified /> Mira Verified</span>}
              <span className="vw" style={{ marginLeft: "auto" }}>{fmtViews(r.views)} views</span>
            </div>
          </div>
        </div>
      ))}

      <div className="sec-title">Book a 1-on-1 consultation</div>
      {DOCTORS.map((d) => (
        <div key={d.name} className="doc-book">
          <span className={`doc-ava ${d.g}`} style={{ width: 44, height: 44, fontSize: 15 }}>{d.initials}</span>
          <div className="info">
            <div className="nm">{d.name}</div>
            <div className="sp">{d.spec} · <b>₹{d.fee}</b></div>
          </div>
          <button className="btn small" onClick={() => openBooking(d)}>Book</button>
        </div>
      ))}

      {bookings.length > 0 && (
        <>
          <div className="sec-title">Your consultations</div>
          <div className="card">
            {bookings.map((b) => (
              <div key={b.id} className="contact-row">
                <span className="contact-ava g-violet">{b.doctor_name.split(" ").slice(-2).map((w) => w[0]).join("")}</span>
                <div style={{ flex: 1 }}>
                  <div className="nm">{b.doctor_name}</div>
                  <div className="ph">{new Date(b.scheduled_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} · ₹{b.fee_inr}</div>
                </div>
                <span className="badge-verified" style={{ background: "#ede9fe", color: "#6d28d9" }}>{b.status}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {sheet?.type === "book" && (
        <div className="sheet-backdrop" onClick={() => setSheet(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="grab" />
            <h3>Book {sheet.doc.name}</h3>
            <p className="sub" style={{ marginBottom: 14 }}>
              Encrypted 1-on-1 video call · payment via Razorpay in production · <b>₹{sheet.doc.fee}</b>
            </p>
            <div className="log-label">Pick a slot</div>
            <div className="chips" style={{ marginBottom: 16 }}>
              {sheet.slots.map((s) => (
                <button key={s} className={`chip ${sheet.slot === s ? "on" : "plain"}`}
                  onClick={() => setSheet({ ...sheet, slot: s })}>{s}</button>
              ))}
            </div>
            <button className="btn" style={{ width: "100%" }} onClick={confirmBooking}>
              Confirm booking
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
