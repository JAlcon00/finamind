/**
 * Apariencia de tarjetas físicas (crédito y débito): diseños, red y etiqueta.
 * Solo datos y reglas; la tarjeta se dibuja en `src/components/payment-card.tsx`.
 */

/** Proporción ISO/IEC 7810 ID-1: 85.60 × 53.98 mm. */
export const CARD_ASPECT_RATIO = 85.6 / 53.98;

export type CardNetwork = 'visa' | 'mastercard' | 'amex' | 'carnet' | 'other';

/** Las redes se muestran como texto, sin logotipos de marca registrada. */
export const CARD_NETWORKS: { value: CardNetwork; label: string }[] = [
  { value: 'visa', label: 'Visa' },
  { value: 'mastercard', label: 'Mastercard' },
  { value: 'amex', label: 'American Express' },
  { value: 'carnet', label: 'Carnet' },
  { value: 'other', label: 'Otra' },
];

export const networkLabel = (n: CardNetwork | undefined): string | undefined => CARD_NETWORKS.find((x) => x.value === n)?.label;

export interface CardDesign {
  key: string;
  name: string;
  /** Degradado de la esquina superior izquierda a la inferior derecha. */
  gradient: [string, string];
  /** Texto sobre la tarjeta: debe tener ≥4.5:1 contra los dos extremos del degradado. */
  ink: string;
  /** Texto secundario (tipo, etiqueta): ≥4.5:1 también. */
  ink2: string;
}

const WHITE = '#FFFFFF';
const WHITE2 = '#E2E8F0';
const DARK = '#111827';
const DARK2 = '#374151';

/** Paleta inspirada en Emerald Wealth más tonos clásicos de tarjeta. El primero es el de marca. */
export const CARD_DESIGNS: CardDesign[] = [
  { key: 'esmeralda', name: 'Esmeralda', gradient: ['#0A6E53', '#043D2E'], ink: WHITE, ink2: WHITE2 },
  { key: 'petroleo', name: 'Petróleo', gradient: ['#2B4F68', '#102D40'], ink: WHITE, ink2: WHITE2 },
  { key: 'medianoche', name: 'Medianoche', gradient: ['#334155', '#0B1220'], ink: WHITE, ink2: WHITE2 },
  { key: 'cobalto', name: 'Cobalto', gradient: ['#1D4ED8', '#0B2F6B'], ink: WHITE, ink2: WHITE2 },
  { key: 'morado', name: 'Amatista', gradient: ['#6D28D9', '#3B0F70'], ink: WHITE, ink2: WHITE2 },
  { key: 'vino', name: 'Vino', gradient: ['#9F1239', '#4C0519'], ink: WHITE, ink2: WHITE2 },
  { key: 'cobre', name: 'Cobre', gradient: ['#B4410E', '#6B2408'], ink: WHITE, ink2: WHITE2 },
  { key: 'oro', name: 'Oro', gradient: ['#E9D9AE', '#C6AA6B'], ink: DARK, ink2: DARK2 },
  { key: 'platino', name: 'Platino', gradient: ['#F1F5F9', '#C3CBD6'], ink: DARK, ink2: DARK2 },
  { key: 'negro', name: 'Negro', gradient: ['#3F3F46', '#09090B'], ink: WHITE, ink2: WHITE2 },
];

/** Hash estable de un texto (FNV-1a de 32 bits). */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Diseño de una tarjeta. Las tarjetas guardadas antes de existir los diseños no tienen uno:
 * reciben siempre el mismo según su id, para que no cambien de color entre aperturas.
 */
export function cardDesign(id: string, key?: string | null): CardDesign {
  return CARD_DESIGNS.find((d) => d.key === key) ?? CARD_DESIGNS[hash(id) % CARD_DESIGNS.length];
}

/** Últimos 4 dígitos como en el plástico: "•••• 1234". Sin dígitos devuelve undefined. */
export function maskedNumber(last4: string | undefined | null): string | undefined {
  return last4 && /^\d{4}$/.test(last4) ? `•••• ${last4}` : undefined;
}

/** Limpia lo que escribe el usuario: solo dígitos, máximo 4. */
export const cleanLast4 = (text: string): string => text.replace(/\D/g, '').slice(0, 4);

/** Etiqueta corta (p. ej. "Nómina", "Gastos de casa"): sin espacios sobrantes y máximo 24 caracteres. */
export const LABEL_MAX = 24;
export function cleanCardLabel(text: string): string | undefined {
  const t = text.trim().replace(/\s+/g, ' ').slice(0, LABEL_MAX);
  return t || undefined;
}

/** Sugerencias de etiqueta para no empezar en blanco. */
export const LABEL_SUGGESTIONS = ['Nómina', 'Personal', 'Gastos de casa', 'Compras en línea', 'Viajes', 'Negocio', 'Emergencias'];

export type CardKind = 'credit' | 'debit';

/** Lo que VoiceOver lee de la tarjeta como un solo elemento. */
export function cardSpokenLabel(c: { kind: CardKind; name: string; label?: string; last4?: string; network?: CardNetwork }): string {
  const parts = [`Tarjeta de ${c.kind === 'credit' ? 'crédito' : 'débito'} ${c.name}`];
  if (c.label) parts.push(`etiqueta ${c.label}`);
  if (maskedNumber(c.last4)) parts.push(`terminación ${c.last4!.split('').join(' ')}`);
  const net = networkLabel(c.network);
  if (net && c.network !== 'other') parts.push(net);
  return parts.join(', ');
}

// ---------- Contraste (WCAG 2.x) ----------

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** Relación de contraste entre dos colores #RRGGBB (1 a 21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Peor contraste de un color de texto contra todo el degradado del diseño. */
export const worstContrast = (d: CardDesign, text: string): number => Math.min(...d.gradient.map((g) => contrastRatio(text, g)));

/** Convierte lo capturado en el formulario en la apariencia que se guarda. */
export function cardLookFromInput(input: { label: string; last4: string; network?: CardNetwork; design?: string }): {
  label?: string;
  last4?: string;
  network?: CardNetwork;
  design?: string;
} {
  const last4 = cleanLast4(input.last4);
  return { label: cleanCardLabel(input.label), last4: last4.length === 4 ? last4 : undefined, network: input.network, design: input.design };
}

/** Diseño sugerido para una tarjeta nueva: va rotando para que no salgan todas iguales. */
export const nextDesignKey = (existing: number): string => CARD_DESIGNS[existing % CARD_DESIGNS.length].key;
