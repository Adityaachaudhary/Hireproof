import type { Config } from "tailwindcss";

/**
 * Design system: "case file" — a study dossier, not a SaaS dashboard.
 *
 * Color is strictly grayscale (achromatic). No accent hue anywhere,
 * including in status states — priority/status is conveyed by weight,
 * fill vs. outline, and icon glyphs, never by color. This is a hard
 * requirement from the brief, not a stylistic default.
 *
 * Two typefaces with distinct jobs: Space Grotesk (geometric, a little
 * technical) runs the interface chrome — nav, labels, buttons, headings.
 * IBM Plex Serif runs anything the user actually reads and studies from
 * — company brief text, question prompts/answer outlines, flashcard
 * faces — because this product's core interaction is reading, not
 * skimming a dashboard. IBM Plex Mono marks stable ids and durations
 * (r1, q3, 45 min) since those are functional/data labels, not prose.
 */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0A0A0A",
          800: "#1F1F1F",
          700: "#333333",
          600: "#4A4A4A",
          500: "#666666",
          400: "#8A8A8A",
          300: "#B0B0AE",
          200: "#D6D6D3",
          100: "#EAEAE7",
        },
        paper: "#F6F6F4",
        surface: "#FFFFFF",
      },
      fontFamily: {
        sans: ["var(--font-grotesk)", "system-ui", "sans-serif"],
        serif: ["var(--font-plex-serif)", "Georgia", "serif"],
        mono: ["var(--font-plex-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        sm: "2px",
        DEFAULT: "3px",
      },
      boxShadow: {
        none: "none",
      },
    },
  },
  plugins: [],
};

export default config;
