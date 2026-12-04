import React, { useEffect, useState } from "react";
import { api } from "./api.js";
import Home from "./screens/Home.jsx";
import Learn from "./screens/Learn.jsx";
import MapScreen from "./screens/MapScreen.jsx";
import SOS from "./screens/SOS.jsx";
import Profile from "./screens/Profile.jsx";
import { IconHome, IconLearn, IconMap, IconSOS, IconProfile, IconBattery, IconWifi, IconSignal } from "./components/Icons.jsx";

const TABS = [
  { id: "home", label: "Mira", ico: IconHome, Comp: Home },
  { id: "learn", label: "Learn", ico: IconLearn, Comp: Learn },
  { id: "map", label: "Map", ico: IconMap, Comp: MapScreen },
  { id: "sos", label: "SOS", ico: IconSOS, Comp: SOS, cls: "sos" },
  { id: "profile", label: "You", ico: IconProfile, Comp: Profile },
];

export default function App() {
  const [tab, setTab] = useState("home");
  const [user, setUser] = useState(null);
  const [toast, setToast] = useState(null);
  const [sheet, setSheet] = useState(null); // {type, ...}
  const [shared, setShared] = useState({}); // cross-tab data (predictions etc.)

  useEffect(() => {
    api.me().then(setUser).catch(() => {});
  }, []);

  function showToast(msg, ms = 2600) {
    setToast(msg);
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => setToast(null), ms);
  }

  const Active = TABS.find((t) => t.id === tab).Comp;

  return (
    <div className="stage">
      <aside className="brand">
        <h1>Meet Mira.</h1>
        <p className="tagline">
          An empathetic, AI-powered lifelong health, education &amp; safety companion for women —
          from puberty and first periods through menopause.
        </p>
        <div className="pillars">
          <span>💜 AI Avatar Companion</span>
          <span>🎬 EdTech &amp; Telehealth</span>
          <span>📍 Clinic Map</span>
          <span>🚨 SOS Safety Hub</span>
          <span>🗓 Cycle Tracker</span>
        </div>
        <p className="engine-hint">
          Live prototype · FastAPI + React · demo account <b>demo@mira.app / mira1234</b><br />
          Add <code>OPENAI_API_KEY</code> or <code>ANTHROPIC_API_KEY</code> in{" "}
          <code>backend/.env</code> to switch the companion from the built-in mock to a real LLM.
        </p>
      </aside>

      <div className="phone">
        <div className="screen">
          <div className="notch" />
          <div className="statusbar">
            <span>{new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
            <span className="icons">
              <IconSignal /> <IconWifi /> <IconBattery />
            </span>
          </div>

          <Active
            user={user}
            shared={shared}
            setShared={setShared}
            showToast={showToast}
            sheet={sheet}
            setSheet={setSheet}
            go={setTab}
          />

          <nav className="tabbar">
            {TABS.map((t) => {
              const Ico = t.ico;
              return (
                <button
                  key={t.id}
                  className={`tab ${t.cls || ""} ${tab === t.id ? "active" : ""}`}
                  onClick={() => setTab(t.id)}
                >
                  <span className="tab-ico"><Ico /></span>
                  {t.label}
                </button>
              );
            })}
          </nav>

          {toast && <div className="toast">{toast}</div>}
        </div>
      </div>
    </div>
  );
}
