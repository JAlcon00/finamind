# Sistema de diseño de FinaMind (FM-27)

Fuente única de color: `src/theme/tokens.json`. De ahí salen las clases de NativeWind (`tailwind.config.js`) y los valores en JS (`src/theme/colors.ts`). No uses grises ni colores de Tailwind sueltos (`slate-500`, `red-700`…): usa el rol.

## Roles de color

La identidad es **FinaMind, lima y tinta** (docs/IDENTIDAD.md). Aquí están sus valores como roles. Cada rol tiene versión clara y oscura: `text-ink dark:text-ink-dark`. Un relleno de marca (lima) lleva `bg-brand dark:bg-brand-dark` y su texto `text-on-brand dark:text-on-brand-dark` (tinta). Enlaces e íconos de acción van en `text-link dark:text-link-dark`, nunca en lima.

| Rol                  | Claro             | Oscuro            | Para qué                                       | Contraste medido           |
| -------------------- | ----------------- | ----------------- | ---------------------------------------------- | -------------------------- |
| `canvas`             | #F2F4F1 (niebla)  | #000000           | Fondo de pantalla                              | —                          |
| `card`               | #FFFFFF           | #1C1C1E           | Tarjetas y listas                              | —                          |
| `fill`               | #E6EAE4           | #2C2C2E           | Pistas de barras, segmentos, filas presionadas | —                          |
| `raised`             | #FFFFFF           | #48484A           | Segmento seleccionado                          | —                          |
| `line`               | #E2E6E0           | #38383A           | Separadores                                    | —                          |
| `ink`                | #151B26 (tinta)   | #F8FAFC           | Texto principal                                | ≥15:1                      |
| `ink2`               | #475569           | #A3B0C2           | Texto secundario                               | 6.9:1 sobre niebla / 7.7:1 |
| `brand`              | #A3E635 (lima)    | #A3E635           | Botón principal, chips elegidos, botón +       | Relleno; no es texto       |
| `on-brand`           | #151B26           | #151B26           | Texto sobre lima                               | 11.5:1                     |
| `link`               | #15803D           | #4ADE80           | Enlaces, íconos de acción, pestaña activa      | 4.5:1 sobre niebla / 9.8:1 |
| `brand-soft`         | #F0F8E0           | #1B2612           | Botones secundarios, fondos de realce          | link encima 4.6:1 / 9.0:1  |
| `grafito`            | #1E2533           | #94A3B8           | Pagos fijos, títulos de apoyo en ayudas        | 15.4:1 / 5.4:1 sobre fill  |
| `lime-text`          | #4D7C0F           | #BEF264           | Lima legible (estrellas de metas y logros)     | 5.0:1 / 13:1               |
| `positive`           | #15803D           | #4ADE80           | Ingresos, metas cumplidas                      | 5.0:1 / 9.8:1              |
| `danger`             | #B91C1C           | #F87171           | Borrar, excedido, vencido (solo eso)           | 6.5:1 / 6.2:1              |
| `warning`            | #B45309           | #FBBF24           | Avisos                                         | 4.5:1 sobre su fondo suave |
| `income` / `expense` | #15803D / #64748B | #4ADE80 / #94A3B8 | Gráficas: gasto en neutral, no en rojo         | 5.0:1 / 4.8:1              |

Otros grupos en `tokens.json`: `buckets` (Pagos fijos grafito, Ahorro verde, Para gastar lima, excedido rojo; de oscuro a claro, con degradado sutil del mismo tono), `health` (semáforo con ≥3.4:1 en cada modo), `tiles` (cuadros de íconos de Ajustes, decorativos) y `hero` (tarjeta "Puedes gastar hoy": tinta → grafito con monto blanco 15.4:1 y etiqueta lima 10.2:1).

## Movimiento (`src/theme/motion.ts`)

| Token           | Uso                                                          |
| --------------- | ------------------------------------------------------------ |
| `spring.snappy` | Respuesta al toque: escalar botones, levantar una fila       |
| `spring.smooth` | Barras, anillo del semáforo, filas que se acomodan           |
| `spring.bouncy` | Celebraciones (subir de nivel en metas)                      |
| `enterCard(i)`  | Entrada escalonada de tarjetas (45 ms entre cada una)        |
| `layoutSpring`  | Reacomodo cuando algo aparece, desaparece o cambia de tamaño |

"Reducir movimiento" del iPhone: Reanimated lo respeta por defecto; montos y reordenamiento saltan directo al valor final.

## Hápticos (`src/services/haptics.ts`)

`select` al cambiar de opción o al pasar sobre otra fila al arrastrar; `lift`/`drop` al levantar y soltar; `tap` en el botón +; `success`/`warning` al confirmar o borrar. No en cada toque.

## Gestos

- **Reordenar** (`SortableList`): mantén presionada una fila 0.2 s, se levanta (escala y sombra) y la arrastras; las demás se apartan con resorte. Se usa en cubetas y categorías. Equivalente accesible: control ajustable con Subir/Bajar.
- **Widgets de Inicio** (FM-28, `src/features/dashboard/widget-grid.tsx`): cuadrícula de 2 columnas con tamaños pequeño 1×1, mediano 2×1 y grande 2×2; cada widget ocupa el primer hueco donde cabe (como Lego, sin huecos). La lógica es del dominio (`src/domain/widgets.ts`) y corre en el hilo de UI.
  - Mantén presionado un widget 0.35 s (o toca el botón de ajustes): entra a editar, los widgets tiemblan (menos los grandes) y el que tienes se levanta; arrástralo y los demás se apartan con resorte.
  - En edición, la esquina inferior derecha cambia el tamaño: tócala para pasar por pequeño → mediano → grande, o arrástrala para estirar/encoger. El "−" lo quita; abajo aparece en "Agregar widgets".
  - Al llevar un widget al borde de arriba o de abajo, la pantalla se desplaza con él (más rápido mientras más cerca del borde). Tocar fuera de los widgets sale del modo edición.
  - Contenido por tamaño (`widget-views.tsx`): pequeño = el dato clave, mediano = el dato y su contexto, grande = la tarjeta completa.
  - Se guarda en SQLite (preferencias en `expo-sqlite/kv-store`); los acomodos anteriores sin tamaños toman los tamaños por defecto.
  - VoiceOver: en edición cada widget es un elemento con acciones Mover antes/después, Hacer pequeño/mediano/grande y Quitar. Con "Reducir movimiento" no tiemblan y cambian de lugar sin animación.
- **Borrar movimiento**: desliza a la izquierda y toca Borrar (no hay barrido completo para evitar borrados accidentales). Aparece "Movimiento borrado · Deshacer" durante 5 s.

## Campos de monto

`MoneyField` (`src/components/form.tsx`) funciona como en Nu o Mercado Pago: teclado numérico, cada dígito entra por la derecha como centavo (1 → 0.01, 1234 → 12.34, 123456 → 1,234.56) y las comas y el punto se acomodan solos; borrar recorre al revés. Lógica en `typeCents` (`src/domain/money.ts`).

## Iconografía (`src/theme/icons.ts` y `src/components/icon.tsx`)

Un solo set en toda la app, nativo en cada plataforma y vía `expo-symbols` (ya viene en Expo Go):

- **iOS**: SF Symbols del sistema, idénticos a los de las apps de iPhone.
- **Android y web**: Material Symbols **Rounded** (`@expo-google-fonts/material-symbols-rounded`), el estilo de Google en Pixel y el más cercano a One UI de Samsung. Los SF Symbols `.fill` usan la variante rellena y los demás el contorno, igual que en iOS. Las fuentes solo se cargan fuera de iOS (`src/theme/android-icon-font.ios.ts`).
- Las pestañas en Android usan `md` de Expo Router, que dibuja Material Symbols con el estilo de contorno estándar. No se usan emojis, glifos de texto (‹, ⌫, ☆, −) ni íconos generados.

- Siempre `<Icon name="…" />`; nunca `SymbolView` directo. `name` es el nombre del SF Symbol y TypeScript solo acepta los que están en `ICONS`.
- Para agregar un ícono: añade la pareja SF Symbol → Material Symbol en `ICONS` (el tipo valida que ambos nombres existan).
- Los nombres guardados en la base (categorías, semáforo) pasan por `toIconName()`; si alguno ya no está en el set se muestra `ellipsis.circle.fill`, así que no hace falta migrar datos.
- Estilo: relleno (`.fill`) dentro de cuadros o círculos de color; contorno para estados inactivos. Tamaños usuales 13–18 en filas y 26–28 en estados vacíos y teclados.
- Accesibilidad: el ícono es decorativo y VoiceOver lo ignora porque el texto de al lado ya lo dice. Si va solo y comunica algo, pasa `label`. El color nunca va solo: el ícono o el texto también cambian.
- Las notificaciones solo llevan texto.

## Tarjetas (FM-29, `src/components/payment-card.tsx`)

- Proporción ISO ID-1 (`CARD_ASPECT_RATIO`), esquinas de 16 pt, chip dibujado con vistas y brillo diagonal sutil.
- Diseños en `CARD_DESIGNS` (`src/domain/card-design.ts`): cada uno trae su color de texto, y la prueba `card-design.test.ts` exige ≥4.5:1 contra los dos extremos del degradado. Para agregar un color, agrégalo ahí y corre las pruebas.
- La red va como texto con estilo propio, nunca con el logotipo registrado.
- VoiceOver lee la tarjeta como un solo elemento: tipo, nombre, etiqueta, terminación y red (`cardSpokenLabel`).
- En filas de listas se usa `PaymentCardThumb` (decorativa); en Cartera, `WalletStack` encima las tarjetas como Wallet.
