import type { Config } from "tailwindcss";

/*
 * TheAgriDoctor design tokens.
 *
 * The app's components were written with Tailwind's stock palette (emerald, slate, amber,
 * red, sky…). Instead of rewriting thousands of class names, those palette names are
 * re-pointed at an earthy, field-notebook palette here, so every screen picks up the
 * same look:
 *   leaf  – forest green, the one action colour        (emerald, green, teal, lime)
 *   soil  – warm neutrals for text, borders and paper   (slate, gray, and decorative hues)
 *   ochre – warnings and highlights                     (amber, orange, yellow)
 *   rust  – critical / destructive                      (red, rose)
 *   water – rain, humidity and informational states     (sky, blue, cyan)
 */
const leaf = {
  50: "#F1F5EE", 100: "#E0EBDA", 200: "#C2D7B9", 300: "#98BB8C", 400: "#6C9A60",
  500: "#4B8042", 600: "#2F6A3A", 700: "#265631", 800: "#1F4528", 900: "#193822", 950: "#0D2014",
};
const soil = {
  50: "#F7F4EC", 100: "#EFEAE0", 200: "#E2DBCC", 300: "#CCC3B1", 400: "#A1988A",
  500: "#776F62", 600: "#5B5449", 700: "#453F36", 800: "#2E2A24", 900: "#1F1C18", 950: "#13110E",
};
const ochre = {
  50: "#FBF5E6", 100: "#F5E7C4", 200: "#ECCF8C", 300: "#E0B357", 400: "#D2992F",
  500: "#BA801C", 600: "#9A6615", 700: "#7A4F13", 800: "#613F14", 900: "#4F3413", 950: "#2C1B08",
};
const rust = {
  50: "#FAF0EC", 100: "#F4DDD3", 200: "#EABAA8", 300: "#DC9177", 400: "#CA6A4B",
  500: "#B55133", 600: "#9C3E24", 700: "#81331F", 800: "#692C1E", 900: "#56271C", 950: "#2F120C",
};
const water = {
  50: "#EEF3F5", 100: "#DAE5EB", 200: "#B7CCD8", 300: "#8BAFC1", 400: "#5F8FA7",
  500: "#43748E", 600: "#345E75", 700: "#2C4D5F", 800: "#283F4E", 900: "#243643", 950: "#16222B",
};

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        white: "#FFFEFA",
        leaf, soil, ochre, rust, water,
        emerald: leaf, green: leaf, teal: leaf, lime: leaf,
        slate: soil, gray: soil, zinc: soil, neutral: soil, stone: soil,
        indigo: soil, violet: soil, purple: soil, pink: soil, fuchsia: soil,
        amber: ochre, orange: ochre, yellow: ochre,
        red: rust, rose: rust,
        sky: water, blue: water, cyan: water,
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
      borderRadius: {
        lg: "8px",
        xl: "10px",
        "2xl": "12px",
        "3xl": "14px",
      },
      boxShadow: {
        sm: "0 1px 0 rgba(31, 28, 24, 0.04)",
        DEFAULT: "0 1px 2px rgba(31, 28, 24, 0.06)",
        md: "0 2px 6px rgba(31, 28, 24, 0.07)",
        lg: "0 6px 18px rgba(31, 28, 24, 0.08)",
        xl: "0 10px 30px rgba(31, 28, 24, 0.12)",
      },
    },
  },
  plugins: [],
};
export default config;
