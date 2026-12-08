# Sistema de diseño de FinaMind (FM-26)

Fuente única de color: `src/theme/tokens.json`. De ahí salen las clases de NativeWind (`tailwind.config.js`) y los valores en JS (`src/theme/colors.ts`). No uses grises ni colores de Tailwind sueltos (`slate-500`, `red-700`…): usa el rol.

## Roles de color

Cada rol tiene versión clara y oscura: `text-ink dark:text-ink-dark`.

| Rol | Claro | Oscuro | Para qué | Contraste medido |
|---|---|---|---|---|
| `canvas` | #F2F2F7 | #000000 | Fondo de pantalla (agrupado iOS) | — |
| `card` | #FFFFFF | #1C1C1E | Tarjetas y listas | — |
| `fill` | #E5E5EA | #2C2C2E | Pistas de barras, segmentos, filas presionadas | — |
| `raised` | #FFFFFF | #48484A | Segmento seleccionado | — |
| `line` | #D8D8DE | #38383A | Separadores | — |
| `ink` | #111114 | #F5F5F7 | Texto principal | 18.9:1 / 15.6:1 |
| `ink2` | #5C5C66 | #A8A8B3 | Texto secundario, etiquetas | 6.6:1 (5.3 sobre fill) / 7.2:1 |
| `brand` | #4F46E5 | #9D9BFF | Acento único: acción principal, selección, links | 6.3:1 / 6.9:1 |
| `brand-soft` | #ECEBFF | #26244F | Fondo de botones secundarios y chips de marca | brand encima 5.4:1 / 5.9:1 |
| `positive` | #15803D | #4ADE80 | Ingresos, ahorro, pagado | 5.0:1 / 9.8:1 |
| `danger` | #C4251C | #FF6B63 | Borrar, excedido, vencido (solo eso) | 5.8:1 / 6.1:1 |
| `warning` | #9A5700 | #FFB340 | Avisos | 5.6:1 / 9.5:1 |
| `income` / `expense` | #0E9F6E / #D97706 | #34D399 / #FBBF24 | Gráficas: verde azulado contra ámbar, distinguibles con daltonismo rojo-verde | ≥3.2:1 / ≥8.8:1 |

Reglas: el rojo es solo para lo destructivo y lo excedido; un gasto normal va en `ink`, no en rojo. El color nunca va solo: siempre con ícono o texto. Medido con `contrast_check.py` (WCAG 2.x).

Otros grupos en `tokens.json`: `buckets` (degradados de cubetas: Fijos azul, Ahorro verde, Libre índigo, excedido rojo), `health` (semáforo con ≥3.4:1 en cada modo), `tiles` (cuadros de íconos de Ajustes, decorativos) y `hero` (tarjeta "Libre para gastar hoy", texto ≥5:1).

## Movimiento (`src/theme/motion.ts`)

| Token | Uso |
|---|---|
| `spring.snappy` | Respuesta al toque: escalar botones, levantar una fila |
| `spring.smooth` | Barras, anillo del semáforo, filas que se acomodan |
| `spring.bouncy` | Celebraciones (subir de nivel en metas) |
| `enterCard(i)` | Entrada escalonada de tarjetas (45 ms entre cada una) |
| `layoutSpring` | Reacomodo cuando algo aparece, desaparece o cambia de tamaño |

"Reducir movimiento" del iPhone: Reanimated lo respeta por defecto; montos y reordenamiento saltan directo al valor final.

## Hápticos (`src/services/haptics.ts`)

`select` al cambiar de opción o al pasar sobre otra fila al arrastrar; `lift`/`drop` al levantar y soltar; `tap` en el botón +; `success`/`warning` al confirmar o borrar. No en cada toque.

## Gestos

- **Reordenar** (`SortableList`): mantén presionada una fila 0.2 s, se levanta (escala y sombra) y la arrastras; las demás se apartan con resorte. Se usa en el dashboard (modo Personalizar), cubetas y categorías. Equivalente accesible: control ajustable con Subir/Bajar.
- **Personalizar Inicio**: mantén presionada cualquier tarjeta o toca el botón de ajustes junto al +.
- **Borrar movimiento**: desliza a la izquierda y toca Borrar (no hay barrido completo para evitar borrados accidentales). Aparece "Movimiento borrado · Deshacer" durante 5 s.
