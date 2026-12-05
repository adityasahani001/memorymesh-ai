/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        mesh: {
          bg: "#090d16",
          panel: "#111827",
          card: "#161f32",
          border: "#25314a",
          accent: "#38bdf8",
          indigo: "#818cf8",
          emerald: "#34d399",
          amber: "#fbbf24",
          rose: "#fb7185",
        },
      },
    },
  },
  plugins: [],
};
