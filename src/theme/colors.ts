/** Colores que necesitan valores en JS (íconos, barras de pestañas). El resto va en clases de NativeWind. */
export const palette = {
  light: {
    text: '#0f172a',
    muted: '#64748b',
    background: '#F5F7F5',
    card: '#ffffff',
    tint: '#064E3B',
    onTint: '#ffffff',
    // FM-26: un color fijo por cubeta, en todas las pantallas (≥3:1 contra la pista de la barra).
    buckets: { fixed: '#102D40', savings: '#064E3B', free: '#9A7F45', other: '#475569' },
    positive: '#15803D',
    negative: '#B91C1C',
    neutral: '#64748B',
  },
  dark: {
    text: '#f8fafc',
    muted: '#94a3b8',
    background: '#000000',
    card: '#1c1c1e',
    tint: '#34D399',
    onTint: '#022C22',
    buckets: { fixed: '#8FB3CC', savings: '#34D399', free: '#D4BC8A', other: '#94a3b8' },
    positive: '#4ade80',
    negative: '#f87171',
    neutral: '#94a3b8',
  },
} as const;
