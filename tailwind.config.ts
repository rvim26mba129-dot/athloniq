import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        charcoal: { DEFAULT: "#161616", light: "#222222" },
        lime: { DEFAULT: "#c6ff00" },
      },
    },
  },
  plugins: [],
};
export default config;
