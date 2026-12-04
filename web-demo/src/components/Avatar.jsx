import React from "react";

/**
 * Mira's 2D avatar — Rive-style animated orb (SVG + CSS).
 * Blinking eyes, gentle float, orbiting sparkle ring.
 */
export default function Avatar({ size = 150, moodTag }) {
  const id = "miraOrb";
  return (
    <div className="avatar-stage">
      <svg className="avatar-orb" width={size} height={size} viewBox="0 0 200 200" aria-label="Mira avatar">
        <defs>
          <radialGradient id={`${id}-face`} cx="38%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="35%" stopColor="#fda4af" />
            <stop offset="75%" stopColor="#c084fc" />
            <stop offset="100%" stopColor="#7c3aed" />
          </radialGradient>
          <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="60%" stopColor="rgba(255,255,255,0)" />
            <stop offset="100%" stopColor="rgba(196,181,253,0.55)" />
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

        {/* eyes — blink */}
        <g className="avatar-blink">
          <ellipse cx="80" cy="98" rx="7" ry="9" fill="#3b1d52" />
          <ellipse cx="120" cy="98" rx="7" ry="9" fill="#3b1d52" />
          <circle cx="82.5" cy="95" r="2.4" fill="#fff" />
          <circle cx="122.5" cy="95" r="2.4" fill="#fff" />
        </g>

        {/* smile */}
        <path d="M86 118 Q100 131 114 118" stroke="#3b1d52" strokeWidth="4.5" fill="none" strokeLinecap="round" />

        {/* cheek blush */}
        <circle cx="70" cy="112" r="7" fill="rgba(244,63,94,0.35)" />
        <circle cx="130" cy="112" r="7" fill="rgba(244,63,94,0.35)" />
      </svg>
      {moodTag && <div className="mood-tag">{moodTag}</div>}
    </div>
  );
}
