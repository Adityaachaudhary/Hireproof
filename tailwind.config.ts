import type { Config } from "tailwindcss";

/**
 * Design system: calm, solid colours — no gradients.
 *
 * Every colour is a CSS variable (RGB triplet) defined in app/globals.css,
 * with one set of values for light mode (:root) and one for dark mode
 * (.dark, toggled by next-themes). Components only ever use these tokens,
 * so the whole UI switches theme without per-component dark: classes.
 *
 * - ink-100 … ink-950: neutral scale (950 = strongest text). Inverts in dark mode.
 * - paper: page background · surface: cards, panels, inputs.
 * - accent: the one brand colour (deep teal) for primary actions, active
 *   states, focus and progress.
 * - success / warning / danger: muted status colours, always paired with
 *   a glyph or label so meaning never depends on colour alone.
 *
 * Typefaces: Space Grotesk runs the interface chrome; IBM Plex Serif runs
 * anything the user reads and studies from; IBM Plex Mono marks ids and data.
 */
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: v("ink-950"),
          800: v("ink-800"),
          700: v("ink-700"),
          600: v("ink-600"),
          500: v("ink-500"),
          400: v("ink-400"),
          300: v("ink-300"),
          200: v("ink-200"),
          100: v("ink-100"),
        },
        paper: v("paper"),
        surface: v("surface"),
        accent: {
          DEFAULT: v("accent"),
          hover: v("accent-hover"),
          fg: v("accent-fg"),
          soft: v("accent-soft"),
          ink: v("accent-ink"),
        },
        success: { DEFAULT: v("success"), soft: v("success-soft") },
        warning: { DEFAULT: v("warning"), soft: v("warning-soft") },
        danger: { DEFAULT: v("danger"), soft: v("danger-soft") },
      },
      fontFamily: {
        sans: ["var(--font-grotesk)", "system-ui", "sans-serif"],
        serif: ["var(--font-plex-serif)", "Georgia", "serif"],
        mono: ["var(--font-plex-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        sm: "5px",
        DEFAULT: "8px",
        md: "10px",
        lg: "12px",
        xl: "16px",
        "2xl": "20px",
      },
      boxShadow: {
        none: "none",
        sm: "0 1px 2px 0 rgb(var(--shadow) / 0.06)",
        card: "0 1px 2px 0 rgb(var(--shadow) / 0.05), 0 1px 3px 0 rgb(var(--shadow) / 0.05)",
        pop: "0 10px 30px -12px rgb(var(--shadow) / 0.25), 0 4px 10px -6px rgb(var(--shadow) / 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
