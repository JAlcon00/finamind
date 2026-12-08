const tokens = require('./src/theme/tokens.json');

/** "brandSoft" → "brand-soft". Cada rol genera `bg-rol` (claro) y `dark:bg-rol-dark` (oscuro). */
const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const roles = Object.fromEntries(Object.keys(tokens.light).map((k) => [kebab(k), { DEFAULT: tokens.light[k], dark: tokens.dark[k] }]));

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  // 'class' permite elegir Claro / Oscuro / Automático desde Ajustes.
  darkMode: 'class',
  theme: {
    extend: {
      // Roles semánticos (docs/DISENO.md). Los contrastes están medidos ahí; no uses grises de Tailwind sueltos.
      colors: roles,
    },
  },
  plugins: [],
};
