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
    },
  },
  plugins: [],
};
export default config;
