import type { Cents } from './types';

/** Convierte pesos (número) a centavos enteros. Solo para entradas y pruebas. */
export function toCents(pesos: number): Cents {
  return Math.round(pesos * 100);
}

/** Convierte un texto como "1,234.56" o "$80" a centavos. Devuelve null si no es válido. */
export function parseMXN(input: string): Cents | null {
  const clean = input.replace(/[$\s,]/g, '');
  if (!/^-?\d+(\.\d{0,2})?$/.test(clean)) return null;
  const negative = clean.startsWith('-');
  const [whole, frac = ''] = clean.replace('-', '').split('.');
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return negative ? -cents : cents;
}

const mxn = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formato de México: $1,234.56 (RNF-07). */
export function formatMXN(cents: Cents): string {
  return mxn.format(cents / 100);
}

export function sum(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0);
}

export function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}
