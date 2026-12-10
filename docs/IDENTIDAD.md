# Identidad visual: Emerald Wealth (FM-26)

Tokens en `tailwind.config.js` (clases) y `src/theme/colors.ts` (valores para íconos y gráficas). Contrastes medidos con la fórmula de WCAG 2.2.

## Colores de marca

| Token | Hex | Uso | Contraste |
|---|---|---|---|
| `brand` | #064E3B | Botones, links, Ahorro | 9.7:1 sobre blanco |
| `brand-dark` | #34D399 | Lo mismo en modo oscuro (texto encima: `brand-ink` #022C22) | 8.9:1 sobre #1c1c1e |
| `petroleo` | #102D40 | Cubeta Fijos | 14.3:1 sobre blanco |
| `gold` | #B89B5E | Solo decoración sobre fondos oscuros; nunca texto en claro | 2.7:1 sobre blanco |
| `gold-text` | #7A6230 | Texto dorado (Libre) | 5.4:1 sobre mineral |
| `gold-bar` / `gold-light` | #9A7F45 / #D4BC8A | Barra de Libre en claro / oscuro | 3.1:1 / 5.6:1 sobre la pista |
| `sage` | #DCECE4 | Fondos de realce; nunca texto ni bordes | — |
| `mineral` | #F5F7F5 | Fondo de pantalla en claro | — |

## Colores funcionales

| Estado | Claro | Oscuro |
|---|---|---|
| Positivo (ingresos, metas cumplidas) | #15803D | #4ade80 |
| Negativo (vencido, excedido) | #B91C1C | #f87171 |
| Advertencia | #B45309 (amber-700) | amber-400 |
| Neutral (gastos normales) | #64748B | #94a3b8 |

## Reglas

- Los gastos presupuestados van en neutral; el rojo solo para lo que requiere atención.
- Cada cubeta tiene un color fijo en todas las pantallas: Fijos petróleo, Ahorro esmeralda, Libre dorado.
- El color nunca es el único indicador: positivo lleva "+", excedido lleva el ícono de advertencia (`exclamationmark.triangle.fill`).
- Sobre el fondo mineral el texto secundario es slate-600 (slate-500 queda en 4.4:1).
- Tipografía: SF Pro del sistema (respeta Texto más grande); montos con `tabular-nums`.
- Ícono de la app: pendiente (hoy es el de la plantilla de Expo).

## Widgets de Inicio: fichas de color con ícono (FM-44)

- Cada widget tiene un color propio en `tokens.json › widgets` (pareja de degradado). Lo usan la ficha del ícono (`IconTile`) y un tinte suave que baja desde la esquina (13% en claro, 26% en oscuro).
- Colores: De tu pago dorado, Puedes gastar hoy esmeralda (tarjeta completa), Lo que entró y salió petróleo, ¿Cómo vas? el color de su nivel, Apartados esmeralda, 6 meses verde azulado, Próximos pagos índigo, Tarjetas violeta, ¿En qué gastas? rosa, Cuentas azul, Días seguidos naranja.
- El glifo siempre es blanco y tiene al menos 3:1 contra todo el degradado (prueba en `src/theme/__tests__/widget-accents.test.ts`).
- Piezas en `src/features/dashboard/widget-kit.tsx`: `WidgetShell` (marco), `IconTile`, `Money` (monto animado) y `useWidgetBox` (tamaño real para decidir cuánto cabe).

