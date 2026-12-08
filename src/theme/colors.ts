import tokens from './tokens.json';

/**
 * Colores que necesitan valores en JS (íconos, gráficas, barras de pestañas).
 * Misma fuente que las clases de NativeWind: `src/theme/tokens.json`.
 */
export const palette = {
  light: { ...tokens.light, text: tokens.light.ink, muted: tokens.light.ink2, background: tokens.light.canvas, tint: tokens.light.brand },
  dark: { ...tokens.dark, text: tokens.dark.ink, muted: tokens.dark.ink2, background: tokens.dark.canvas, tint: tokens.dark.brand },
} as const;

export type Palette = (typeof palette)['light'] | (typeof palette)['dark'];

/** Degradados de las barras de cubetas (inicio → fin). */
export const bucketGradient = (key: string, over: boolean): [string, string] => {
  const g = tokens.buckets as Record<string, string[]>;
  const pair = over ? g.over : (g[key] ?? g.extra);
  return [pair[0], pair[1]];
};

/** Fondos de los íconos de Ajustes (decorativos: el texto de la fila lleva el significado). */
export const tiles = tokens.tiles;

/** Tarjeta principal "Libre para gastar hoy": blanco y etiqueta ≥ 5:1 en todo el degradado. */
export const hero = tokens.hero;

/** Semáforo con al menos 3:1 sobre la tarjeta en cada modo (los colores del dominio son de referencia). */
export const healthColor = (key: string, dark: boolean): string => (tokens.health[dark ? 'dark' : 'light'] as Record<string, string>)[key] ?? '#8E8E93';
