/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  // 'class' permite elegir Claro / Oscuro / Automático desde Ajustes.
  darkMode: 'class',
  theme: {
    extend: {
      // FM-26: identidad "Emerald Wealth". Contrastes medidos contra WCAG 2.2 AA (texto 4.5:1, gráficos 3:1).
      colors: {
        // Esmeralda: 9.7:1 sobre blanco. En oscuro #34D399 (8.9:1) con texto `ink` encima (7.9:1).
        brand: { DEFAULT: '#064E3B', dark: '#34D399', ink: '#022C22' },
        // Azul petróleo: confianza; 14.3:1 sobre blanco. `light` para modo oscuro.
        petroleo: { DEFAULT: '#102D40', light: '#8FB3CC' },
        // Dorado champán: solo barras e insignias. Como texto usa `text` (5.4:1) o `light` en oscuro.
        gold: { DEFAULT: '#B89B5E', text: '#7A6230', light: '#D4BC8A', bar: '#9A7F45' },
        // Verde salvia: fondos de realce, nunca texto ni bordes.
        sage: '#DCECE4',
        // Blanco mineral: fondo de pantalla en claro.
        mineral: '#F5F7F5',
      },
    },
  },
  plugins: [],
};
