import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#F47B20", dark: "#D9650F", light: "#FFF1E6" },
        ink: "#242424",
        surface: "#F5F5F5",
        muted: "#777777",
        success: "#198754",
        danger: "#DC3545",
      },
      fontFamily: { sans: ["var(--font-inter)", "system-ui", "sans-serif"] },
      borderRadius: { card: "6px" },
    },
  },
  plugins: [],
};

export default config;
