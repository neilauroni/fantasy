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
        espn: {
          dark: "#1a1a1a",
          darker: "#0f0f0f",
          gray: "#2a2a2a",
          lightgray: "#3a3a3a",
          accent: "#ff6b00",
          green: "#00c853",
          blue: "#2196f3",
        },
      },
      keyframes: {
        'toast-life': {
          '0%': { opacity: '0', transform: 'scale(0.3)' },
          '15%': { opacity: '1', transform: 'scale(1.08)' },
          '25%': { transform: 'scale(1)' },
          '70%': { opacity: '1', transform: 'scale(1)' },
          '100%': { opacity: '0', transform: 'scale(0.9)' },
        },
        'cooldown-fill': {
          '0%': { width: '0%' },
          '100%': { width: '100%' },
        },
        'sway-buzzed': {
          '0%, 100%': { transform: 'rotate(0deg) translateX(0px)' },
          '25%': { transform: 'rotate(0.4deg) translateX(1px)' },
          '75%': { transform: 'rotate(-0.4deg) translateX(-1px)' },
        },
        'sway-tipsy': {
          '0%, 100%': { transform: 'rotate(0deg) translateX(0px) skewX(0deg)' },
          '20%': { transform: 'rotate(0.8deg) translateX(3px) skewX(0.3deg)' },
          '50%': { transform: 'rotate(-0.3deg) translateX(-1px) skewX(-0.2deg)' },
          '80%': { transform: 'rotate(-0.8deg) translateX(-3px) skewX(0.2deg)' },
        },
        'sway-drunk': {
          '0%, 100%': { transform: 'rotate(0deg) translateX(0px) translateY(0px) skewX(0deg)' },
          '15%': { transform: 'rotate(1.8deg) translateX(5px) translateY(-2px) skewX(0.5deg)' },
          '35%': { transform: 'rotate(-0.5deg) translateX(-2px) translateY(1px) skewX(-0.3deg)' },
          '55%': { transform: 'rotate(-1.5deg) translateX(-5px) translateY(-1px) skewX(-0.5deg)' },
          '75%': { transform: 'rotate(0.8deg) translateX(3px) translateY(2px) skewX(0.3deg)' },
        },
        'sway-wasted': {
          '0%': { transform: 'rotate(0deg) translateX(0px) translateY(0px) skewX(0deg) skewY(0deg)' },
          '10%': { transform: 'rotate(2.5deg) translateX(8px) translateY(-3px) skewX(1deg) skewY(0.3deg)' },
          '25%': { transform: 'rotate(-1.5deg) translateX(-4px) translateY(2px) skewX(-0.5deg) skewY(-0.2deg)' },
          '40%': { transform: 'rotate(3deg) translateX(10px) translateY(-4px) skewX(1.2deg) skewY(0.4deg)' },
          '55%': { transform: 'rotate(-2deg) translateX(-6px) translateY(1px) skewX(-0.8deg) skewY(-0.3deg)' },
          '70%': { transform: 'rotate(1.5deg) translateX(5px) translateY(-2px) skewX(0.6deg) skewY(0.2deg)' },
          '85%': { transform: 'rotate(-3deg) translateX(-9px) translateY(3px) skewX(-1deg) skewY(-0.4deg)' },
          '100%': { transform: 'rotate(0deg) translateX(0px) translateY(0px) skewX(0deg) skewY(0deg)' },
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '1', boxShadow: '0 0 15px rgba(255, 165, 0, 0.5)' },
          '50%': { opacity: '0.9', boxShadow: '0 0 30px rgba(255, 165, 0, 0.8)' },
        },
        'ticker-scroll': {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        'rainbow-cycle': {
          '0%': { filter: 'blur(1.8px) hue-rotate(0deg) saturate(1.6) brightness(0.9)' },
          '16%': { filter: 'blur(1.8px) hue-rotate(60deg) saturate(1.6) brightness(0.9)' },
          '33%': { filter: 'blur(1.8px) hue-rotate(120deg) saturate(1.6) brightness(0.9)' },
          '50%': { filter: 'blur(1.8px) hue-rotate(180deg) saturate(1.6) brightness(0.9)' },
          '66%': { filter: 'blur(1.8px) hue-rotate(240deg) saturate(1.6) brightness(0.9)' },
          '83%': { filter: 'blur(1.8px) hue-rotate(300deg) saturate(1.6) brightness(0.9)' },
          '100%': { filter: 'blur(1.8px) hue-rotate(360deg) saturate(1.6) brightness(0.9)' },
        },
      },
      animation: {
        'toast-life': 'toast-life 1.8s ease-out forwards',
        'cooldown-fill': 'cooldown-fill 1.5s linear forwards',
        'sway-buzzed': 'sway-buzzed 4s ease-in-out infinite',
        'sway-tipsy': 'sway-tipsy 3s ease-in-out infinite',
        'sway-drunk': 'sway-drunk 2.5s ease-in-out infinite',
        'sway-wasted': 'sway-wasted 2s ease-in-out infinite',
        'rainbow-cycle': 'rainbow-cycle 6s linear infinite',
        'sway-wasted-rainbow': 'sway-wasted 2s ease-in-out infinite, rainbow-cycle 6s linear infinite',
        'pulse-glow': 'pulse-glow 2s ease-in-out infinite',
        'ticker-scroll': 'ticker-scroll 30s linear infinite',
      },
    },
  },
  plugins: [],
};
export default config;
