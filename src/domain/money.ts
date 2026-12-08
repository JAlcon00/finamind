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

/** "65.5" o "65.5%" → 6550 puntos base. Acepta hasta 2 decimales; null si no es un porcentaje válido (0 a 999). */
export function parseRatePct(input: string): number | null {
  const clean = input.replace(/[%\s]/g, '').replace(',', '.');
  if (!/^\d{1,3}(\.\d{0,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

/** 6550 → "65.5%". */
export function formatRatePct(bp: number): string {
  return `${(bp / 100).toLocaleString('es-MX', { maximumFractionDigits: 2 })}%`;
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

/** Tope del campo de monto: $999,999,999.99. */
export const MAX_INPUT_DIGITS = 11;

/** Centavos como se ven en el campo de monto: "1,234.56" (sin signo de pesos). */
export function formatCentsInput(cents: Cents): string {
  const abs = Math.abs(Math.trunc(cents));
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${whole}.${String(abs % 100).padStart(2, '0')}`;
}

/**
 * Campo de monto al estilo Nu o Mercado Pago: cada dígito entra por la derecha como centavo
 * (1 → 0.01, 12 → 0.12, 1234 → 12.34, 123456 → 1,234.56) y borrar recorre al revés.
 * Sin dígitos (o solo ceros) regresa "" para que se vea el 0.00 de ejemplo.
 */
export function typeCents(text: string): string {
  const digits = text.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_INPUT_DIGITS);
  return digits ? formatCentsInput(Number(digits)) : '';
}
