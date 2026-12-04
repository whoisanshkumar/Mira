import React from "react";

const s = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };

export const IconHome = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" {...s}>
    <path d="M12 21s-7-4.6-9.3-9A5.4 5.4 0 0 1 12 6.6 5.4 5.4 0 0 1 21.3 12C19 16.4 12 21 12 21z" />
  </svg>
);
export const IconLearn = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" {...s}>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <path d="M10 9.5v5l4.5-2.5z" fill="currentColor" stroke="none" />
  </svg>
);
export const IconMap = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" {...s}>
    <path d="M12 21s-6-5.7-6-10a6 6 0 1 1 12 0c0 4.3-6 10-6 10z" />
    <circle cx="12" cy="11" r="2.2" />
  </svg>
);
export const IconSOS = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" {...s}>
    <path d="M12 3.5 2.8 19.5h18.4z" />
    <path d="M12 9.5v4.2M12 16.6h.01" />
  </svg>
);
export const IconProfile = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" {...s}>
    <circle cx="12" cy="8" r="3.6" />
    <path d="M4.8 20c1.3-3.4 3.9-5 7.2-5s5.9 1.6 7.2 5" />
  </svg>
);
export const IconSend = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 12 20 4.5 15.5 20l-4.2-6.1z" />
    <path d="M11.3 13.9 20 4.5" />
  </svg>
);
export const IconVerified = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
    <path d="m12 1.8 2.6 2 3.2-.3 1.3 3 2.9 1.5-.8 3.1.8 3.1-2.9 1.5-1.3 3-3.2-.3-2.6 2-2.6-2-3.2.3-1.3-3-2.9-1.5.8-3.1-.8-3.1 2.9-1.5 1.3-3 3.2.3z" />
    <path d="m8.4 12.2 2.3 2.3 4.7-4.8" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);
export const IconPlay = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg>
);
export const IconPhone = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" {...s}>
    <path d="M6.6 3.8 9 8.4 7.3 10a12.5 12.5 0 0 0 6.7 6.7L15.6 15l4.6 2.4-.7 3.1c-.1.6-.7 1-1.3 1C10.4 20.7 3.3 13.6 2.5 5.8c0-.6.4-1.2 1-1.3z" />
  </svg>
);
export const IconMic = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...s}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
  </svg>
);
export const IconShare = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...s}>
    <circle cx="6" cy="12" r="2.6" /><circle cx="17.5" cy="6" r="2.6" /><circle cx="17.5" cy="18" r="2.6" />
    <path d="m8.4 10.8 6.8-3.6M8.4 13.2l6.8 3.6" />
  </svg>
);
export const IconPin = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...s}>
    <path d="M12 21s-6-5.7-6-10a6 6 0 1 1 12 0c0 4.3-6 10-6 10z" /><circle cx="12" cy="11" r="2.2" />
  </svg>
);
export const IconBox = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" {...s}>
    <path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5z" /><path d="M4 8.5 12 13l8-4.5M12 13v7" />
  </svg>
);
export const IconChevron = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" {...s}><path d="m9 6 6 6-6 6" /></svg>
);

/* status bar */
export const IconSignal = () => (
  <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor">
    <rect x="0" y="8" width="3" height="4" rx="1" /><rect x="4.5" y="5.5" width="3" height="6.5" rx="1" />
    <rect x="9" y="3" width="3" height="9" rx="1" /><rect x="13" y="0.5" width="3" height="11.5" rx="1" />
  </svg>
);
export const IconWifi = () => (
  <svg width="15" height="12" viewBox="0 0 15 12" fill="currentColor">
    <path d="M7.5 10.8 9.6 8.6a3 3 0 0 0-4.2 0zM3.4 6.6l1.4 1.4a4.6 4.6 0 0 1 5.4 0l1.4-1.4a6.6 6.6 0 0 0-8.2 0zM.6 3.8 2 5.2a8.7 8.7 0 0 1 11 0l1.4-1.4a10.7 10.7 0 0 0-13.8 0z" />
  </svg>
);
export const IconBattery = () => (
  <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
    <rect x="0.5" y="0.5" width="20" height="11" rx="3" stroke="currentColor" opacity="0.4" />
    <rect x="2" y="2" width="15" height="8" rx="1.6" fill="currentColor" />
    <path d="M22 4v4a2 2 0 0 0 0-4z" fill="currentColor" opacity="0.5" />
  </svg>
);
