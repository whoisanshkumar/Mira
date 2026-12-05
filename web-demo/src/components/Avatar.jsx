import React from "react";

/**
 * Mira's 2D avatar — Rive-style animated orb (SVG + CSS).
 * Blinking eyes, gentle float, orbiting sparkle ring.
 * `emotion` comes from MIRA's [EMOTION: ...] protocol tag and re-renders the face.
 */
const EMOTION_FACES = {
  EMPATHETIC: { mouth: "M87 120 Q100 128 113 120", blush: 0.42 },
  CALM_INFORMATIVE: { mouth: "M86 118 Q100 129 114 118", blush: 0.35 },
  ENCOURAGING: { mouth: "M84 116 Q100 134 116 116", blush: 0.5 },
  URGENT_ALERT: { mouth: "M92 121 Q100 127 108 121", blush: 0.15 },
};

export default function Avatar({ size = 150, moodTag, emotion }) {
  const id = "miraOrb";
  const face = EMOTION_FACES[emotion] || EMOTION_FACES.CALM_INFORMATIVE;
  const urgent = emotion === "URGENT_ALERT";
  const faceGradient = urgent
    ? [
        <stop key="a" offset="0%" stopColor="#fecaca" />,
        <stop key="b" offset="40%" stopColor="#fb7185" />,
        <stop key="c" offset="80%" stopColor="#e11d48" />,
        <stop key="d" offset="100%" stopColor="#9f1239" />,
      ]
    : [
        <stop key="a" offset="0%" stopColor="#fde68a" />,
        <stop key="b" offset="35%" stopColor="#fda4af" />,
        <stop key="c" offset="75%" stopColor="#c084fc" />,
        <stop key="d" offset="100%" stopColor="#7c3aed" />,
      ];

  return (
    <div className="avatar-stage">
      <svg
        className={`avatar-orb ${urgent ? "urgent" : ""}`}
        width={size}
        height={size}
        viewBox="0 0 200 200"
        aria-label={`Mira avatar — ${emotion || "calm"}`}
      >
        <defs>
          <radialGradient id={`${id}-face`} cx="38%" cy="30%" r="80%">
            {faceGradient}
          </radialGradient>
          <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="60%" stopColor="rgba(255,255,255,0)" />
            <stop offset="100%" stopColor={urgent ? "rgba(244,63,94,0.55)" : "rgba(196,181,253,0.55)"} />
          </radialGradient>
          <linearGradient id={`${id}-ring`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fda4af" />
            <stop offset="50%" stopColor="#c4b5fd" />
            <stop offset="100%" stopColor="#67e8f9" />
          </linearGradient>
        </defs>

        {/* soft outer glow */}
        <circle cx="100" cy="100" r="92" fill={`url(#${id}-glow)`} />

        {/* orbiting sparkles */}
        <g className="avatar-ring">
          <circle cx="100" cy="14" r="4" fill="#fda4af" />
          <circle cx="178" cy="132" r="3" fill="#a5b4fc" />
          <circle cx="26" cy="136" r="3.4" fill="#67e8f9" />
          <circle cx="156" cy="42" r="2.6" fill="#fde68a" />
          <circle cx="44" cy="46" r="2.2" fill="#f9a8d4" />
        </g>

        {/* face orb */}
        <circle cx="100" cy="100" r="66" fill={`url(#${id}-face)`} />
        {/* glossy highlight */}
        <ellipse cx="78" cy="72" rx="22" ry="14" fill="rgba(255,255,255,0.45)" transform="rotate(-18 78 72)" />

        {/* eyes — blink (concerned brows when urgent) */}
        <g className="avatar-blink">
          {urgent && (
            <g stroke="#4c0519" strokeWidth="4" strokeLinecap="round">
              <line x1="71" y1="83" x2="88" y2="88" />
              <line x1="129" y1="83" x2="112" y2="88" />
            </g>
          )}
          <ellipse cx="80" cy="98" rx="7" ry={urgent ? 7 : 9} fill="#3b1d52" />
          <ellipse cx="120" cy="98" rx="7" ry={urgent ? 7 : 9} fill="#3b1d52" />
          <circle cx="82.5" cy="95" r="2.4" fill="#fff" />
          <circle cx="122.5" cy="95" r="2.4" fill="#fff" />
        </g>

        {/* mouth — shaped by emotion */}
        <path d={face.mouth} stroke="#3b1d52" strokeWidth="4.5" fill="none" strokeLinecap="round" />

        {/* cheek blush */}
        <circle cx="70" cy="112" r="7" fill={`rgba(244,63,94,${face.blush})`} />
        <circle cx="130" cy="112" r="7" fill={`rgba(244,63,94,${face.blush})`} />
      </svg>
      {moodTag && <div className="mood-tag">{moodTag}</div>}
    </div>
  );
}
