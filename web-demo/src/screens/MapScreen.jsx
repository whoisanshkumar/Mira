import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { IconPin, IconVerified, IconPhone } from "../components/Icons.jsx";

// Mathura centre fallback
const CENTER = { lat: 27.4924, lng: 77.6737 };

/** Normalize lat/lng into the 0..400 / 0..240 SVG space with padding. */
function project(clinics, center) {
  if (!clinics.length) return () => [200, 120];
  const lats = clinics.map((c) => c.lat).concat(center.lat);
  const lngs = clinics.map((c) => c.lng).concat(center.lng);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  const pad = 42;
  const spanLat = Math.max(maxLat - minLat, 0.01);
  const spanLng = Math.max(maxLng - minLng, 0.01);
  return (c) => [
    pad + ((c.lng - minLng) / spanLng) * (400 - 2 * pad),
    pad + ((maxLat - c.lat) / spanLat) * (240 - 2 * pad),
  ];
}

export default function MapScreen({ showToast, go }) {
  const [clinics, setClinics] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loc, setLoc] = useState(null); // {lat,lng, label}

  const load = (coords) => {
    setLoading(true);
    const q = coords ? `?lat=${coords.lat}&lng=${coords.lng}&radius_km=30` : "";
    api.get(`/clinics${q}`)
      .then((rows) => { setClinics(rows); setSelected((s) => s && rows.find((c) => c.id === s.id) || rows[0] || null); })
      .catch(() => showToast("Couldn't load clinics"))
      .finally(() => setLoading(false));
  };
  useEffect(() => load(loc), [loc?.lat, loc?.lng]);

  const pos = useMemo(() => project(clinics, loc || CENTER), [clinics, loc]);

  function useMyLocation() {
    if (!navigator.geolocation) { showToast("Geolocation not available"); return; }
    showToast("Locating you…", 1500);
    navigator.geolocation.getCurrentPosition(
      (p) => setLoc({ lat: p.coords.latitude, lng: p.coords.longitude, label: "You" }),
      () => { showToast("Permission denied — showing Mathura centre"); load(CENTER); },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  const origin = loc || CENTER;

  return (
    <div className="page">
      <div className="h-row" style={{ marginTop: 6 }}>
        <div className="h2">Nearest Clinics</div>
        <button className="chip" onClick={useMyLocation}>📍 Use my location</button>
      </div>
      <p className="sub" style={{ margin: "4px 2px 10px" }}>
        <b>Mira Verified</b> gynecologists &amp; clinics near you, with community reviews.
      </p>

      <div className="map-wrap">
        <svg className="map-svg" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice">
          {/* base */}
          <rect width="400" height="240" fill="#eef2ff" />
          {/* parks */}
          <rect x="16" y="150" width="110" height="76" rx="14" fill="#d1fae5" />
          <rect x="272" y="18" width="112" height="70" rx="14" fill="#d1fae5" />
          {/* Yamuna river */}
          <path d="M-10 40 C 80 70, 120 140, 90 250" stroke="#bae6fd" strokeWidth="26" fill="none" strokeLinecap="round" />
          {/* roads */}
          <path d="M0 120 H400" stroke="#fff" strokeWidth="14" />
          <path d="M0 120 H400" stroke="#fda4af" strokeWidth="3" strokeDasharray="14 10" />
          <path d="M200 0 V240" stroke="#fff" strokeWidth="12" />
          <path d="M0 60 H400" stroke="#fff" strokeWidth="7" />
          <path d="M0 190 H400" stroke="#fff" strokeWidth="7" />
          <path d="M300 0 V240" stroke="#fff" strokeWidth="7" />
          <path d="M90 0 V240" stroke="#fff" strokeWidth="7" />
          {/* blocks */}
          {[[120, 70], [220, 70], [320, 130], [130, 135], [215, 135], [315, 70], [20, 70]].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="55" height="34" rx="6" fill="#e5e7eb" opacity="0.75" />
          ))}

          {/* clinic pins */}
          {clinics.map((c) => {
            const [x, y] = pos(c);
            const on = selected?.id === c.id;
            return (
              <g key={c.id} className="pin" onClick={() => setSelected(c)} transform={`translate(${x} ${y}) scale(${on ? 1.25 : 1})`}>
                <ellipse cx="0" cy="2" rx="7" ry="2.5" fill="rgba(0,0,0,0.18)" />
                <path d="M0 0 C -11 -13, -11 -26, 0 -26 C 11 -26, 11 -13, 0 0 Z" fill={on ? "#e11d48" : "#7c3aed"} />
                <circle cx="0" cy="-17" r="5.4" fill="#fff" />
                <path d="M0 -19.6 v5.2 M-2.6 -17 h5.2" stroke={on ? "#e11d48" : "#7c3aed"} strokeWidth="1.8" strokeLinecap="round" />
                {on && (
                  <g>
                    <rect x="-58" y="-48" width="116" height="17" rx="8" fill="#2b1b3d" />
                    <text x="0" y="-36" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff">{c.name.slice(0, 22)}</text>
                  </g>
                )}
              </g>
            );
          })}

          {/* you */}
          {(() => {
            const [x, y] = pos(origin);
            return (
              <g>
                <circle cx={x} cy={y} r="12" fill="rgba(56,189,248,0.25)" />
                <circle cx={x} cy={y} r="5.5" fill="#0284c7" stroke="#fff" strokeWidth="2.5" />
              </g>
            );
          })()}
        </svg>
        <div className="map-controls">
          <button className="map-btn" onClick={useMyLocation} title="My location"><IconPin /></button>
        </div>
      </div>

      <div className="sec-title">
        {loading ? "Finding clinics…" : `${clinics.length} clinic${clinics.length === 1 ? "" : "s"} nearby`}
      </div>

      {clinics.map((c) => (
        <div
          key={c.id}
          className="clinic-card"
          style={selected?.id === c.id ? { outline: "2px solid #c4b5fd" } : {}}
          onClick={() => setSelected(c)}
        >
          <span className="clinic-ico"><IconPin /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="nm">
              {c.name}
              {c.verified && <span className="badge-verified"><IconVerified /> Verified</span>}
            </div>
            <div className="ad">{c.specialty} · {c.address}</div>
            <div className="row2">
              <span className="stars">★ {c.rating}</span>
              <span className="muted" style={{ fontWeight: 600 }}>({c.review_count})</span>
              {c.distance_km != null && <span className="dist">{c.distance_km} km</span>}
              <span style={{ color: c.open_now ? "#059669" : "#9ca3af" }}>
                {c.open_now ? "● Open now" : "○ Closed"}
              </span>
              {c.phone && (
                <a
                  href={`tel:${c.phone.replace(/\s/g, "")}`}
                  onClick={(e) => e.stopPropagation()}
                  className="btn small flat"
                  style={{ marginLeft: "auto", padding: "6px 10px" }}
                >
                  <IconPhone /> Call
                </a>
              )}
            </div>
          </div>
        </div>
      ))}

      <button className="btn ghost" style={{ width: "100%", marginTop: 6 }} onClick={() => go("sos")}>
        🚨 In danger? Open SOS Hub
      </button>
    </div>
  );
}
