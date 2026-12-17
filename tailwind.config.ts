import type { Config } from "tailwindcss";

const withOpacity = (variable: string) => `rgb(var(${variable}) / <alpha-value>)`;

const config: Config = {
  darkMode: ["class", '[data-theme="dark"]'],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: withOpacity("--c-canvas"),
        sidebar: withOpacity("--c-sidebar"),
        surface: withOpacity("--c-surface"),
        raised: withOpacity("--c-raised"),
        inset: withOpacity("--c-inset"),
        line: withOpacity("--c-line"),
        "line-strong": withOpacity("--c-line-strong"),
        ink: withOpacity("--c-ink"),
        muted: withOpacity("--c-muted"),
        faint: withOpacity("--c-faint"),
        accent: withOpacity("--c-accent"),
        "accent-strong": withOpacity("--c-accent-strong"),
        "accent-soft": withOpacity("--c-accent-soft"),
        danger: withOpacity("--c-danger"),
        "danger-soft": withOpacity("--c-danger-soft"),
        success: withOpacity("--c-success"),
        "success-soft": withOpacity("--c-success-soft"),
        warning: withOpacity("--c-warning"),
        "warning-soft": withOpacity("--c-warning-soft"),
        "p-urgent": withOpacity("--c-p-urgent"),
        "p-high": withOpacity("--c-p-high"),
        "p-medium": withOpacity("--c-p-medium"),
        "p-low": withOpacity("--c-p-low"),
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          "sans-serif",
        ],
        mono: [
          '"JetBrains Mono"',
          '"SFMono-Regular"',
          "Consolas",
          '"Liberation Mono"',
          "Menlo",
          "monospace",
        ],
      },
      boxShadow: {
        panel:
          "0 24px 60px -18px rgb(var(--c-shadow) / 0.45), 0 0 0 1px rgb(var(--c-line) / 1)",
        card: "0 1px 2px rgb(var(--c-shadow) / 0.14)",
        "card-drag": "0 22px 45px -12px rgb(var(--c-shadow) / 0.5)",
        pop: "0 18px 45px -12px rgb(var(--c-shadow) / 0.5), 0 0 0 1px rgb(var(--c-line) / 1)",
        glow: "0 0 0 1px rgb(var(--c-accent) / 0.35), 0 8px 30px -8px rgb(var(--c-accent) / 0.45)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "translateY(6px) scale(0.985)" },
          to: { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        "slide-in-right": {
          from: { transform: "translateX(100%)" },
          to: { transform: "translateX(0)" },
        },
        "slide-up": {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "toast-in": {
          from: { opacity: "0", transform: "translateY(12px) scale(0.97)" },
          to: { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "spin-slow": {
          to: { transform: "rotate(360deg)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.18s ease-out",
        "scale-in": "scale-in 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
        "slide-in-right": "slide-in-right 0.26s cubic-bezier(0.16, 1, 0.3, 1)",
        "slide-up": "slide-up 0.24s cubic-bezier(0.16, 1, 0.3, 1)",
        "toast-in": "toast-in 0.22s cubic-bezier(0.16, 1, 0.3, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
