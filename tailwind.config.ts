import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        app: {
          bg: "#000000",
          card: "#1c1c1e",
          elevated: "#2c2c2e",
          tertiary: "#3a3a3c",
          separator: "#38383a",
          accent: "#ff6b00",
          green: "#30d158",
          blue: "#0a84ff",
          red: "#ff453a",
          yellow: "#ffd60a",
          orange: "#ff9f0a",
        },
        label: {
          primary: "#ffffff",
          secondary: "#8e8e93",
          tertiary: "#636366",
          quaternary: "#48484a",
        },
      },
      keyframes: {
        'toast-life': {
          '0%': { opacity: '0', transform: 'translateY(20px) scale(0.95)' },
          '15%': { opacity: '1', transform: 'translateY(0) scale(1)' },
          '70%': { opacity: '1', transform: 'translateY(0) scale(1)' },
          '100%': { opacity: '0', transform: 'translateY(-10px) scale(0.95)' },
        },
        'cooldown-fill': {
          '0%': { width: '0%' },
          '100%': { width: '100%' },
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.8' },
        },
      },
      animation: {
        'toast-life': 'toast-life 1.8s ease-out forwards',
        'cooldown-fill': 'cooldown-fill 1.5s linear forwards',
        'pulse-glow': 'pulse-glow 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
export default config;
