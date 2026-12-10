import tokens from './tokens.json';

/**
 * Colores que necesitan valores en JS (íconos, gráficas, barras de pestañas).
 * Misma fuente que las clases de NativeWind: `src/theme/tokens.json`.
 */
export const palette = {
  light: { ...tokens.light, text: tokens.light.ink, muted: tokens.light.ink2, background: tokens.light.canvas, tint: tokens.light.link },
  dark: { ...tokens.dark, text: tokens.dark.ink, muted: tokens.dark.ink2, background: tokens.dark.canvas, tint: tokens.dark.link },
} as const;

export type Palette = (typeof palette)['light'] | (typeof palette)['dark'];

/**
 * Barras de cubetas: cada apartado tiene su color fijo (Pagos fijos grafito, Ahorro verde, Para gastar lima; docs/IDENTIDAD.md),
 * que se distinguen por claridad (oscuro, medio, claro), con un degradado sutil del mismo tono. Excedido va en negativo.
 */
export const bucketGradient = (key: string, over: boolean, dark: boolean): [string, string] => {
  const g = tokens.buckets[dark ? 'dark' : 'light'] as Record<string, string[]>;
  const pair = over ? g.over : (g[key] ?? g.extra);
  return [pair[0], pair[1]];
};

/** Fondos de los íconos de Ajustes (decorativos: el texto de la fila lleva el significado). */
export const tiles = tokens.tiles;

/** Tarjeta principal "Puedes gastar hoy": tinta → grafito; blanco 15.4:1 y etiqueta lima 10.2:1 en todo el degradado. */
export const hero = tokens.hero;

/** Semáforo con al menos 3:1 sobre la tarjeta en cada modo (los colores del dominio son de referencia). */
export const healthColor = (key: string, dark: boolean): string => (tokens.health[dark ? 'dark' : 'light'] as Record<string, string>)[key] ?? '#8E8E93';

/** Color propio de cada widget de Inicio (ficha del ícono y tinte de fondo). El glifo blanco tiene ≥3:1 en todo el degradado. */
export const widgetAccents: Record<string, string[]> = tokens.widgets;
export const widgetAccent = (key: string): [string, string] => {
  const pair = widgetAccents[key] ?? [tokens.light.link, tokens.light.link];
  return [pair[0], pair[1]];
};

/** `#RRGGBB` con transparencia (0 a 1), para tintes suaves sobre la tarjeta. */
export const withAlpha = (hex: string, alpha: number): string =>
  `${hex.slice(0, 7)}${Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0')}`;
