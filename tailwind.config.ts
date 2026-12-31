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
          bg: "#0D0E10",
          card: "#1A1B1F",
          elevated: "#26282D",
          tertiary: "#34363C",
          separator: "#2B2D32",
          accent: "#FF8A3D",
          ink: "#16100B",
          green: "#30d158",
          blue: "#0a84ff",
          red: "#ff453a",
          yellow: "#ffd60a",
          orange: "#ff9f0a",
        },
        label: {
          primary: "#ffffff",
          soft: "#C9CBD1",
          secondary: "#A9ACB4",
          tertiary: "#92959E",
          quaternary: "#858892",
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
