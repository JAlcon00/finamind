/** Comparaciones tolerantes de nombres y montos para detectar capturas repetidas. */

/** Minúsculas, sin acentos ni signos: "Pago BBVA (1/6)" → "pago bbva 1 6". */
export function normalizeName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Montos parecidos: a lo más 5% de diferencia (o $1 en montos chicos). */
export function nearAmount(a: number, b: number): boolean {
  return b > 0 && Math.abs(a - b) <= Math.max(100, Math.round(b * 0.05));
}
