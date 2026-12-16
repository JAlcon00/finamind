import { formatCentsInput, parseMXN } from '@/domain';

// Sin React: lo usan pantallas y lógica de formularios que se prueba con Jest.

/** Convierte el texto del campo de monto a centavos positivos (o null). */
export function moneyValue(text: string): number | null {
  const c = parseMXN(text);
  return c !== null && c > 0 ? c : null;
}

/** Texto para precargar el campo de monto (vacío si es cero). */
export function moneyText(cents: number): string {
  return cents ? formatCentsInput(cents) : '';
}
