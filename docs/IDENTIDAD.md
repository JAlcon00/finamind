# Identidad visual: FinaMind (lima y tinta)

Sustituye a Emerald Wealth (FM-26). La fuente de color en código es `src/theme/tokens.json`. De ahí salen las clases (`tailwind.config.js`) y los valores en JS (`src/theme/colors.ts`). Los contrastes se miden con la fórmula de WCAG 2.2 y las parejas clave tienen prueba en `src/theme/__tests__/identity-contrast.test.ts`.

## Concepto

Monograma FM de un solo trazo: la F abre la tapa y la M guarda. La marca hace **un solo gesto audaz, el lima**, y todo lo demás se retira. Nada de alcancías, signos de pesos, flechas de gráfica ni la pareja verde oscuro con dorado.

## Colores de marca

| Token (`tokens.json`) | Claro   | Oscuro  | Uso                                                        | Contraste                        |
| --------------------- | ------- | ------- | ---------------------------------------------------------- | -------------------------------- |
| `brand` (lima)        | #A3E635 | #A3E635 | Botón principal, chips elegidos, botón +, Para gastar      | Relleno: nunca texto sobre claro |
| `onBrand` (tinta)     | #151B26 | #151B26 | Texto e íconos sobre lima                                  | 11.5:1                           |
| `link` (verde texto)  | #15803D | #4ADE80 | Enlaces, íconos de acción, pestaña activa                  | 4.5:1 sobre niebla / 9.8:1       |
| `brandSoft`           | #F0F8E0 | #1B2612 | Botones secundarios y fondos de realce (con `link` encima) | 4.6:1 / 9.0:1                    |
| `grafito`             | #1E2533 | #94A3B8 | Segundo tono oscuro; apartado Pagos fijos                  | 15.4:1 sobre blanco              |
| `limeText`            | #4D7C0F | #BEF264 | Lima cuando hay que leerlo (estrellas de metas y logros)   | 5.0:1 / 13:1                     |
| `canvas` (niebla)     | #F2F4F1 | #000000 | Fondo de pantalla                                          | —                                |
| `ink` (tinta)         | #151B26 | #F8FAFC | Texto principal                                            | 15.6:1 sobre niebla              |

## Colores funcionales (sin cambios)

| Estado                               | Claro   | Oscuro  |
| ------------------------------------ | ------- | ------- |
| Positivo (ingresos, metas cumplidas) | #15803D | #4ADE80 |
| Negativo (vencido, excedido)         | #B91C1C | #F87171 |
| Advertencia                          | #B45309 | #FBBF24 |
| Neutral (gastos normales)            | #64748B | #94A3B8 |

## Reglas

- El lima es relleno, nunca texto sobre fondo claro (1.5:1). Encima de lima va tinta. Si hay que leer algo en lima, usa `limeText`.
- Enlaces y botones de texto van en `link` (verde), no en lima.
- Cada apartado tiene un color fijo en todas las pantallas y se distinguen por **claridad**: Pagos fijos grafito (el más oscuro), Ahorro verde #22C55E (medio), Para gastar lima (el más claro).
- Puedes gastar hoy: degradado tinta → grafito, monto blanco y etiqueta lima.
- El dorado solo sobrevive en la medalla de Oro y en el chip de las tarjetas.
- Los gastos presupuestados van en neutral; el rojo solo para lo que requiere atención.
- El color nunca es el único indicador: positivo lleva "+", excedido lleva el ícono de advertencia.
- Sin sombras de color: las sombras son tinta con poca opacidad.
- Tipografía: Roboto en toda la app (números tabulares, respeta Texto más grande). Manrope solo vive en el logotipo, que viene contorneado, y en piezas fuera de la app.

## Ícono y pantalla de carga

- iOS: `assets/finamind.icon` (formato de Icon Composer). Fondo lima con el monograma tinta; en modo oscuro, fondo tinta con el monograma lima. El vidrio lo pone el sistema: la capa no lleva brillos.
- Android: ícono adaptable con primer plano tinta dentro del círculo seguro de 66 dp, fondo lima y versión monocromática blanca (`assets/images/android-icon-*.png`).
- `assets/images/icon.png` (1024 px) es el respaldo plano para donde no aplica el `.icon`.
- Pantalla de carga: lima con monograma tinta en claro y tinta con monograma lima en oscuro, monograma a 76 pt de ancho (`splash-icon.png` y `splash-icon-dark.png`, recortados al trazo).
- Expo Go muestra su propio ícono y pantalla de carga: estos solo se ven en una build propia (`npx expo run:ios`, EAS o TestFlight).

## Logo dentro de la app (`src/components/brand.tsx`)

- `BrandLogo`: logo horizontal (símbolo + logotipo). Tinta en claro; en oscuro, símbolo lima y logotipo blanco. Va en la bienvenida y en la pantalla de bloqueo.
- `BrandBadge`: la insignia (monograma tinta en su cuadro lima), como el ícono. Tapa la app en el selector de apps.
- `BrandMark`: el monograma solo (mínimo 16 pt de alto).
- Los trazos se copian tal cual de los SVG de la identidad: no se redibujan ni se escribe "FinaMind" con otra fuente.
- Medallas (`src/features/achievements/medal.tsx`): la forma del ícono con el monograma acuñado en Bronce, Plata, Oro o Esmeralda; el ícono del logro va en una ficha chica en la esquina.
- Radios: botón 14, tarjeta 16, widget y Puedes gastar hoy 22.

## Widgets de Inicio: fichas de color con ícono (FM-44)

- Cada widget tiene un color propio en `tokens.json › widgets` (pareja de degradado). Lo usan la ficha del ícono (`IconTile`) y un tinte suave que baja desde la esquina (13% en claro, 26% en oscuro).
- Colores: De tu pago verde oliva (familia lima legible), Puedes gastar hoy tinta (tarjeta completa), Lo que entró y salió grafito, ¿Cómo vas? el color de su nivel, Apartados verde, 6 meses verde azulado, Próximos pagos índigo, Tarjetas violeta, ¿En qué gastas? rosa, Cuentas azul, Días seguidos naranja.
- El glifo siempre es blanco y tiene al menos 3:1 contra todo el degradado (prueba en `src/theme/__tests__/widget-accents.test.ts`).
- Piezas en `src/features/dashboard/widget-kit.tsx`: `WidgetShell` (marco), `IconTile`, `Money` (monto animado) y `useWidgetBox` (tamaño real para decidir cuánto cabe).
