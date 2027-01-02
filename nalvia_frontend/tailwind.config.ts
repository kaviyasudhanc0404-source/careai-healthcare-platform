import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";
import { rampPlugin, surfaceColors, textColors } from "./src/theme/palette";

const token = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;
const pair = (name: string) => ({ DEFAULT: token(name), foreground: token(`${name}-foreground`) });

export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Host Grotesk Variable", "Host Grotesk", "system-ui", "sans-serif"],
        display: ["Host Grotesk Variable", "Host Grotesk", "sans-serif"],
      },
      colors: {
        ...surfaceColors,
        border: token("border"),
        input: token("input"),
        ring: token("ring"),
        background: token("background"),
        foreground: token("foreground"),
        /** Always-dark brand surface (dock, hero panels) and the apricot highlight */
        ink: pair("ink"),
        spark: pair("spark"),
        /** The three brand lights; the same in both themes */
        glow: { 1: token("glow-1"), 2: token("glow-2"), 3: token("glow-3") },
        primary: { ...pair("primary"), hover: token("primary-hover") },
        secondary: pair("secondary"),
        accent: pair("accent"),
        destructive: pair("destructive"),
        success: pair("success"),
        warning: pair("warning"),
        muted: pair("muted"),
        popover: pair("popover"),
        card: pair("card"),
      },
      // Text needs different steps from surfaces in dark mode
      textColor: {
        ...textColors,
        primary: { DEFAULT: token("primary-text"), foreground: token("primary-foreground") },
        secondary: { DEFAULT: token("secondary-text"), foreground: token("secondary-foreground") },
        success: { DEFAULT: token("success-text"), foreground: token("success-foreground") },
        warning: { DEFAULT: token("warning-text"), foreground: token("warning-foreground") },
        destructive: { DEFAULT: token("destructive-text"), foreground: token("destructive-foreground") },
      },
      backgroundColor: { white: token("card") },
      gradientColorStops: { white: token("card") },
      borderRadius: {
        sm: "0.5rem",
        md: "0.75rem",
        lg: "0.875rem",
        xl: "1rem",
        "2xl": "1.375rem",
        "3xl": "1.75rem",
        /** Icon tiles and small cards; large cards */
        tile: "0.95rem",
        panel: "2rem",
      },
      boxShadow: {
        sm: "0 1px 2px hsl(var(--shadow) / 0.05)",
        DEFAULT: "0 1px 3px hsl(var(--shadow) / 0.07)",
        md: "0 4px 14px -6px hsl(var(--shadow) / 0.14)",
        lg: "0 10px 28px -14px hsl(var(--shadow) / 0.2)",
        xl: "0 18px 44px -20px hsl(var(--shadow) / 0.26)",
        "2xl": "0 28px 64px -26px hsl(var(--shadow) / 0.34)",
      },
      transitionTimingFunction: { smooth: "cubic-bezier(0.22, 1, 0.36, 1)" },
      keyframes: {
        "fade-up": { from: { opacity: "0", transform: "translateY(14px)" }, to: { opacity: "1", transform: "none" } },
        shimmer: { "0%": { backgroundPosition: "200% 0" }, "100%": { backgroundPosition: "-200% 0" } },
        scan: { "0%, 100%": { top: "4%" }, "50%": { top: "94%" } },
        /* Background light: two slow, unequal paths so it never visibly repeats */
        drift: { "0%, 100%": { transform: "translate(0, 0) scale(1)" }, "33%": { transform: "translate(7%, 9%) scale(1.12)" }, "66%": { transform: "translate(-8%, 4%) scale(0.94)" } },
        /* Logo capsules grow one after another */
        capsule: { "0%, 70%, 100%": { transform: "scaleY(1)", opacity: "1" }, "35%": { transform: "scaleY(0.45)", opacity: "0.5" } },
        /* Nalan: drops leave the centre, orbit and flow back; the voice bars move while it writes */
        "drop-idle": { "0%, 100%": { transform: "translateY(0) scale(1)" }, "50%": { transform: "translateY(1.6px) scale(0.93)" } },
        "drop-orbit": { "0%, 100%": { transform: "translateY(3px) scale(0.86)" }, "50%": { transform: "translateY(-5.5px) scale(0.56)" } },
        "drop-speak": { "0%, 100%": { transform: "translateY(0) scale(1)" }, "40%": { transform: "translateY(-1.6px) scale(1.08)" } },
        voice: { "0%, 100%": { transform: "scaleY(1)" }, "30%": { transform: "scaleY(0.45)" }, "65%": { transform: "scaleY(1.45)" } },
        ripple: { "0%": { transform: "scale(0.7)", opacity: "0.55" }, "100%": { transform: "scale(1.55)", opacity: "0" } },
        /* Arrow of a row with more to see */
        nudge: { "0%, 100%": { transform: "translateX(-1px)" }, "50%": { transform: "translateX(2px)" } },
        "edge-turn": { to: { "--edge": "360deg" } },
      },
      animation: {
        "fade-up": "fade-up 0.5s cubic-bezier(0.22, 1, 0.36, 1) both",
        shimmer: "shimmer 2.2s linear infinite",
        scan: "scan 2.6s ease-in-out infinite",
        drift: "drift 26s ease-in-out infinite",
        capsule: "capsule 1.3s ease-in-out infinite",
        "drop-idle": "drop-idle 4.5s ease-in-out infinite",
        "drop-orbit": "drop-orbit 1.8s cubic-bezier(0.65, 0, 0.35, 1) infinite",
        "drop-speak": "drop-speak 0.9s ease-in-out infinite",
        voice: "voice 0.8s ease-in-out infinite",
        ripple: "ripple 3.6s ease-out infinite",
        nudge: "nudge 1.6s ease-in-out infinite",
        "edge-turn": "edge-turn 3.2s linear infinite",
      },
    },
  },
  plugins: [animate, rampPlugin],
} satisfies Config;
