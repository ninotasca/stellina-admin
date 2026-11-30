/** @type {import('tailwindcss').Config} */
export default {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: { brand: { 50: '#eef5f6', 100: '#dcebed', 300: '#a0c3ca', 500: '#487985', 600: '#37626d', 700: '#30535e' } },
    },
  },
  plugins: [],
}
