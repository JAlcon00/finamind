/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  // 'class' permite elegir Claro / Oscuro / Automático desde Ajustes.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#208AEF', dark: '#4BA3F5' },
      },
    },
  },
  plugins: [],
};
