/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  // 'class' permite elegir Claro / Oscuro / Automático desde Ajustes.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // FM-25: #0B6BCB da 5.3:1 sobre blanco (texto blanco encima también); #4BA3F5 es para texto en modo oscuro.
        brand: { DEFAULT: '#0B6BCB', dark: '#4BA3F5' },
      },
    },
  },
  plugins: [],
};
