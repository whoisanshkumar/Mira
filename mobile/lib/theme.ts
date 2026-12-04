export const theme = {
  ink: "#2b1b3d",
  inkSoft: "#6d5b80",
  cream: "#fff9f5",
  card: "#ffffff",
  rose: "#f43f5e",
  roseDeep: "#e11d48",
  violet: "#8b5cf6",
  violetDeep: "#7c3aed",
  peach: "#fdba74",
  mint: "#34d399",
  line: "rgba(43,27,61,0.09)",
  gradientPhases: {
    menstrual: "#e11d48",
    follicular: "#059669",
    ovulatory: "#db2777",
    luteal: "#7c3aed",
  } as Record<string, string>,
};

export const phaseEmoji: Record<string, string> = {
  menstrual: "🩸",
  follicular: "🌱",
  ovulatory: "🌸",
  luteal: "🌙",
};
