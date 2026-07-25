import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        silver: "#E9ECF0",
        ink: "#10151C",
        line: "#C9D0DA",
        act: "#159FDC",
        healthy: "#6FA80E",
        alert: "#E01F1F",
        mute: "#3A4453",
        soft: "#10151C",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
