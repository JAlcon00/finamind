# FinaMind: Backlog priorizado

Versión 1.0 · 7 de diciembre de 2026 · Fuente de requerimientos: `SRS.md`

## 1. Cómo se prioriza

Tres herramientas, cada una con un trabajo distinto:

1. **MoSCoW decide si entra.** Must = MVP, Should = v1, Could = después de v1, Won't = no por ahora.
2. **Complejidad ciclomática (CC) decide el orden de construcción.** Dentro de cada nivel MoSCoW se construye primero la historia más compleja cuyas dependencias ya estén listas. Lo más complejo es lo más propenso a errores en dinero, así que se programa y se prueba cuando hay más energía y queda más tiempo para corregir. La CC también fija el mínimo de casos de prueba (una prueba por camino).
3. **RICE desempata** y ordena lo que entre como Could.

### Criticidad por CC

| Banda   | CC         | Cobertura exigida |
| ------- | ---------- | ----------------- |
| Crítica | 15 o más   | 100% de ramas     |
| Alta    | 10 a 14    | 90%               |
| Media   | 5 a 9      | 80%               |
| Baja    | menos de 5 | Prueba de humo    |

**Origen de la CC.** "Medido" sale de correr la regla `complexity` de ESLint sobre el borrador del motor (por ejemplo `healthSignals` = 21, `payDatesInMonth` = 17, `bucketSpending` = 9). "Est." es una estimación por puntos de decisión de lo que aún no existe. Se vuelve a medir al terminar cada historia y se actualiza esta tabla.

### RICE (adaptado a uso personal)

- Reach: veces al mes que usarás la función.
- Impact: 3 enorme, 2 alto, 1 medio, 0.5 bajo.
- Confidence: 100%, 80% o 50%.
- Effort: horas.
- RICE = Reach × Impact × Confidence ÷ Effort.

**Qué cambiaría el orden:** si una historia medida resulta con más CC de lo estimado sube de lugar; si FM-15 (pagar todo) sube su confianza al 80% tras probar FM-14, su RICE pasa de 1.5 a 2.4.

## 2. Backlog en orden de construcción

| #   | ID    | Historia                                                               | MoSCoW | CC                 | Criticidad | RICE  | Horas | Horas acumuladas | Depende de          |
| --- | ----- | ---------------------------------------------------------------------- | ------ | ------------------ | ---------- | ----- | ----- | ---------------- | ------------------- |
| 1   | FM-01 | Proyecto Expo + TS + NativeWind, tabs nativas y tema claro/oscuro/auto | Must   | 2 (est.)           | Baja       | 30.0  | 1.0   | 1.0              | -                   |
| 2   | FM-02 | SQLite + Drizzle: esquema, migraciones, repositorios y catálogos       | Must   | 3 (est.)           | Baja       | 32.0  | 1.5   | 2.5              | FM-01               |
| 3   | FM-03 | Motor: calendario de ingresos y conversión al periodo elegido          | Must   | 21 (17 medido + 4) | Crítica    | 90.0  | 1.0   | 3.5              | FM-02               |
| 4   | FM-07 | Gastos fijos con frecuencia y fechas (mensual a anual) y prorrateo     | Must   | 12 (est.)          | Alta       | 12.8  | 1.0   | 4.5              | FM-03               |
| 5   | FM-05 | Motor: reparto por prioridades con compromisos fijos                   | Must   | 16 (14 medido + 2) | Crítica    | 90.0  | 1.0   | 5.5              | FM-03, FM-07        |
| 6   | FM-06 | Motor: ciclo de tarjeta (corte, fecha límite, saldo por pagar)         | Must   | 9 (9 medido)       | Media      | 40.0  | 0.75  | 6.25             | FM-02               |
| 7   | FM-04 | Motor: semáforo de 6 niveles con topes                                 | Must   | 23 (21 medido + 2) | Crítica    | 48.0  | 1.0   | 7.25             | FM-05, FM-06        |
| 8   | FM-12 | Metas con aportación sugerida y barra de progreso gamificada           | Must   | 8 (4 medido + 4)   | Media      | 16.0  | 1.0   | 8.25             | FM-05               |
| 9   | FM-09 | Capturar movimiento en 3 toques con cuenta y forma de pago             | Must   | 7 (est.)           | Media      | 144.0 | 1.25  | 9.5              | FM-02               |
| 10  | FM-10 | Lista de movimientos: filtros, edición y devoluciones                  | Must   | 6 (est.)           | Media      | 32.0  | 1.0   | 10.5             | FM-09               |
| 11  | FM-11 | Saldos por cuenta como etiquetas (efectivo, débito, banco)             | Must   | 5 (est.)           | Media      | 21.3  | 0.75  | 11.25            | FM-02               |
| 12  | FM-08 | Onboarding obligatorio en el primer arranque                           | Must   | 10 (est.)          | Alta       | 1.5   | 2.0   | 13.25            | FM-03, FM-07, FM-11 |
| 13  | FM-13 | Dashboard: indicadores, dona, top 5, cubetas y semáforo                | Must   | 4 (est.)           | Baja       | 60.0  | 1.5   | 14.75            | FM-04, FM-05        |
| 14  | FM-14 | Compras a meses sin intereses agendadas como gasto fijo                | Should | 10 (est.)          | Alta       | 2.4   | 2.0   | 16.75            | FM-06, FM-07        |
| 15  | FM-15 | Plan "quiero pagar todo lo que debo" por tarjeta                       | Should | 14 (est.)          | Alta       | 1.5   | 2.0   | 18.75            | FM-05, FM-06, FM-14 |
| 16  | FM-18 | Recordatorios locales y calendario de próximos pagos                   | Should | 7 (est.)           | Media      | 6.4   | 2.0   | 20.75            | FM-03, FM-06, FM-07 |
| 17  | FM-16 | Cierre de periodo: sobrante a Ahorro o a Libre                         | Should | 6 (est.)           | Media      | 6.4   | 1.0   | 21.75            | FM-05               |
| 18  | FM-21 | Respaldo: exportar e importar JSON con validación                      | Should | 6 (est.)           | Media      | 3.0   | 1.0   | 22.75            | FM-02               |
| 19  | FM-17 | Retiro de una meta con aviso y recálculo opcional                      | Should | 5 (est.)           | Media      | 0.5   | 0.75  | 23.5             | FM-12               |
| 20  | FM-20 | Categorías propias y cubetas extra                                     | Should | 4 (est.)           | Baja       | 1.6   | 1.0   | 24.5             | FM-05               |
| 21  | FM-22 | Bloqueo con Face ID o código                                           | Should | 3 (est.)           | Baja       | 20.0  | 0.75  | 25.25            | FM-01               |
| 22  | FM-19 | Dashboard reordenable y tendencia de 6 meses                           | Should | 3 (est.)           | Baja       | 6.0   | 2.0   | 27.25            | FM-13               |
| 23  | FM-24 | Compilar en tu Mac e instalar en tu iPhone                             | Should | 1 (est.)           | Baja       | 48.0  | 1.0   | 28.25            | FM-13               |
| 24  | FM-23 | Revisión de accesibilidad y flujos E2E con Maestro                     | Should | 1 (est.)           | Baja       | 15.0  | 1.0   | 29.25            | todas               |

**Fundación primero:** FM-01 y FM-02 tienen CC baja, pero todo depende de ellas.

## 3. Detalle RICE

| ID    | Reach (usos/mes) | Impact | Confidence | Effort (h) | RICE  |
| ----- | ---------------- | ------ | ---------- | ---------- | ----- |
| FM-09 | 60               | 3      | 100%       | 1.25       | 144.0 |
| FM-03 | 30               | 3      | 100%       | 1.0        | 90.0  |
| FM-05 | 30               | 3      | 100%       | 1.0        | 90.0  |
| FM-13 | 30               | 3      | 100%       | 1.5        | 60.0  |
| FM-04 | 30               | 2      | 80%        | 1.0        | 48.0  |
| FM-24 | 30               | 2      | 80%        | 1.0        | 48.0  |
| FM-06 | 10               | 3      | 100%       | 0.75       | 40.0  |
| FM-02 | 30               | 2      | 80%        | 1.5        | 32.0  |
| FM-10 | 20               | 2      | 80%        | 1.0        | 32.0  |
| FM-01 | 30               | 1      | 100%       | 1.0        | 30.0  |
| FM-11 | 20               | 1      | 80%        | 0.75       | 21.3  |
| FM-22 | 30               | 0.5    | 100%       | 0.75       | 20.0  |
| FM-12 | 8                | 2      | 100%       | 1.0        | 16.0  |
| FM-23 | 30               | 1      | 50%        | 1.0        | 15.0  |
| FM-07 | 8                | 2      | 80%        | 1.0        | 12.8  |
| FM-16 | 4                | 2      | 80%        | 1.0        | 6.4   |
| FM-18 | 8                | 2      | 80%        | 2.0        | 6.4   |
| FM-19 | 30               | 0.5    | 80%        | 2.0        | 6.0   |
| FM-21 | 1                | 3      | 100%       | 1.0        | 3.0   |
| FM-14 | 3                | 2      | 80%        | 2.0        | 2.4   |
| FM-20 | 2                | 1      | 80%        | 1.0        | 1.6   |
| FM-08 | 1                | 3      | 100%       | 2.0        | 1.5   |
| FM-15 | 2                | 3      | 50%        | 2.0        | 1.5   |
| FM-17 | 0.5              | 1      | 80%        | 0.75       | 0.5   |

## 4. Capacidad y plan

| Bloque      | Horas | Historias     |
| ----------- | ----- | ------------- |
| Must (MVP)  | 14.75 | FM-01 a FM-13 |
| Should (v1) | 14.5  | FM-14 a FM-24 |
| Total       | 29.25 | 24 historias  |

Con 8 h el día 1 y 2 h diarias después:

- **Día 1 (8 h):** FM-01, FM-02, FM-03, FM-07, FM-05, FM-06, FM-04 y la mitad de FM-12. El motor completo y probado queda listo el primer día.
- **Días 2 a 5:** termina el MVP (metas, captura, movimientos, cuentas, onboarding y dashboard). Primer uso real en tu iPhone el día 5.
- **Días 6 a 12:** v1 completa.

La ronda 3 agregó 6 historias (cuentas, gastos fijos por frecuencia, plan para pagar todo, cierre de periodo, retiro de metas y onboarding completo), así que la v1 ya no cabe en una semana: necesita unas 29 h contra las 20 h previstas.

## 5. Criterios de aceptación

Formato Dado / Cuando / Entonces. Cada historia también cumple la Definición de Terminado.

**FM-01 Proyecto base** (RF-73)

- Dado que abro la app, cuando el sistema está en modo oscuro, entonces la app se ve en oscuro; y al cambiar a Claro o Automático en Ajustes, cambia sin reiniciar.
- Dado el proyecto, cuando corro `tsc` y ESLint, entonces no hay errores y la regla `complexity` está activa.

**FM-02 Datos** (RNF-08)

- Dada una instalación nueva, cuando abro la app, entonces se crean las tablas y las categorías predefinidas.
- Dada una migración nueva, cuando actualizo la app, entonces conservo mis datos.

**FM-03 Calendario de ingresos** (RF-10, RF-11, RN-01, RN-02)

- Dado un sueldo de $2,092.80 semanal, cuando el periodo es mensual, entonces el equivalente es $9,068.80; quincenal $4,534.40.
- Dado un ingreso quincenal los días 15 y 30, cuando el mes es febrero, entonces paga el 15 y el 28 (o 29).
- Dado un ingreso semanal que empezó el 1 de diciembre, cuando pido los pagos de diciembre, entonces son 5 fechas.

**FM-07 Gastos fijos por frecuencia** (RF-23, RN-04)

- Dada la luz bimestral de $1,200, cuando el periodo es mensual, entonces Fijos reserva $600 al mes y el pago real se agenda en su fecha.
- Dado un seguro anual de $12,000 con periodo semanal, entonces se reservan $230.77 por semana.

**FM-05 Reparto** (RF-30, RF-31, RN-03, RN-05)

- Dado un ingreso de $30,000, Fijos 50% prioridad 1 y Ahorro 20% prioridad 2, cuando los compromisos son $18,000, entonces Fijos $18,000, Ahorro $6,000, Libre $6,000 y un aviso de recorte.
- Dado que desactivo Ahorro, entonces su % pasa a Libre.

**FM-06 Ciclo de tarjeta** (RF-40 a RF-42, RN-06, RN-07)

- Dada una tarjeta con corte el 20 y pago el 10, cuando hoy es 25 de noviembre, entonces la fecha límite es 10 de diciembre y la cuenta regresiva lo muestra.
- Dada una compra con tarjeta, entonces cuenta en su categoría y no descuenta de Libre; al pagar la tarjeta, descuenta de Fijos.

**FM-04 Semáforo** (RF-63, RN-15)

- Dado un pago de tarjeta vencido, cuando todo lo demás está perfecto, entonces el nivel máximo es Rojo claro.
- Dado que gasto más de lo que gano, entonces el nivel máximo es Naranja.
- Dado cada nivel, entonces se muestra con su color, ícono y texto.

**FM-12 Metas** (RF-50 a RF-52, RN-10)

- Dada una meta de $60,000 con $10,000 ahorrados y 25 semanas restantes, entonces la aportación sugerida es $2,000 por semana.
- Dado que la suma de aportaciones supera Ahorro, entonces aparece un aviso con lo que falta.
- Dado que mi avance cruza 25, 50, 75 o 100%, entonces la barra sube de nivel con animación y vibración.

**FM-09 Captura** (RF-12, RF-20, RNF-10)

- Dado el botón +, cuando escribo el monto, elijo categoría y guardo, entonces el gasto queda registrado en 3 toques con la cuenta por defecto.
- Dado que elijo tarjeta, entonces la app pregunta si es a MSI (cuando FM-14 exista).

**FM-10 Movimientos** (RF-24, RF-26, RN-14)

- Dado un gasto, cuando lo edito o lo borro, entonces el reparto, el semáforo y el saldo de la cuenta se recalculan.
- Dada una devolución de $300 en Restaurantes, entonces el gasto de esa categoría baja $300.

**FM-11 Cuentas** (RF-25, RN-13)

- Dado un saldo inicial de $5,000 en Débito y un gasto de $800 etiquetado en Débito, entonces Débito muestra $4,200.

**FM-08 Onboarding** (RF-01 a RF-08)

- Dado el primer arranque, entonces no puedo entrar al dashboard sin terminar los pasos obligatorios.
- Dado que cierro la app en el paso 3, cuando la abro de nuevo, entonces continúo en el paso 3.
- Dado que capturo una tarjeta con un MSI vigente de 6 meses restantes, entonces se registra como gasto fijo de la tarjeta con 6 pagos restantes (con FM-07; FM-14 después lo convierte en plan MSI).

**FM-13 Dashboard** (RF-60 a RF-63, RNF-02)

- Dado un mes con datos, entonces veo indicadores, dona, top 5, barras por cubeta y semáforo.
- Dados 5,000 movimientos, entonces el dashboard abre en menos de 1.5 s.

**FM-14 MSI** (RF-43, RN-08)

- Dada una compra de $10,000 a 3 MSI, entonces las mensualidades son $3,333.33, $3,333.33 y $3,333.34, desde el siguiente corte.

**FM-15 Pagar todo lo que debo** (RF-44, RN-09)

- Dada una deuda de $7,200 y un disponible de $9,000 en el periodo, entonces la app propone un solo pago.
- Dada una deuda de $20,000 y un disponible de $4,000 al mes, entonces propone 5 pagos de $4,000 con fechas, nunca menores al mínimo.
- Dado que acepto el plan, entonces cada pago se agenda como gasto fijo de la tarjeta.

**FM-18 Recordatorios** (RF-13, RF-70)

- Dado un corte el día 20, entonces recibo una notificación local el 19 y otra el día límite de pago.

**FM-16 Cierre de periodo** (RF-33, RN-12)

- Dado que me sobran $1,500 de Libre al cerrar la semana, entonces la app pregunta "¿Lo mando a Ahorro o lo dejo en Libre?" y aplica mi respuesta.

**FM-21 Respaldo** (RF-71)

- Dado un respaldo exportado, cuando lo importo en otro teléfono, entonces recupero todos mis datos; un archivo de otra versión o dañado se rechaza sin borrar nada.

**FM-17 Retiro de meta** (RF-53, RN-11)

- Dado que retiro $5,000 del fondo de emergencia, entonces veo el aviso de responsabilidad, el avance baja y la app me ofrece recalcular la aportación.

**FM-20 Categorías y cubetas extra** (RF-22, RF-32)

- Dada una categoría nueva con ícono y color, entonces aparece en la captura; al ocultarla, deja de aparecer pero su historial se conserva.

**FM-22 Bloqueo** (RF-72)

- Dado el bloqueo activo, cuando abro la app, entonces pide Face ID y, si falla, el código.

**FM-19 Dashboard reordenable** (RF-64)

- Dado que mantengo presionada una tarjeta del dashboard, entonces puedo arrastrarla, ocultarla, y el orden se guarda.

**FM-24 Instalación** (R-03)

- Dado mi iPhone conectado a la Mac, cuando compilo con Xcode, entonces FinaMind queda instalada y funciona en modo avión.

**FM-23 Accesibilidad y E2E** (RNF-06)

- Dado VoiceOver activo, entonces cada control se lee con su etiqueta.
- Dados los flujos de onboarding, captura y pago de tarjeta, entonces pasan en Maestro.

**FM-27 Gestos y animaciones** (RF-64, RNF-06) — ver docs/DISENO.md

- Dado el dashboard, cuando mantengo presionada una tarjeta, entonces entra a Personalizar y reordeno arrastrando; el orden se guarda al soltar.
- Dadas las cubetas o las categorías, cuando mantengo presionada una fila y la arrastro, entonces cambia la prioridad u orden.
- Dado VoiceOver, entonces cada lista reordenable tiene Subir y Bajar sin arrastrar.
- Dado un movimiento, cuando deslizo a la izquierda y toco Borrar, entonces se borra y puedo deshacerlo durante 5 s.
- Dados los colores, entonces todos salen de `tokens.json` (valores de Emerald Wealth) y el texto cumple 4.5:1 en claro y oscuro.

**FM-28 Dashboard de widgets** (RF-64, RNF-06) — ver docs/DISENO.md

- Dado Inicio, entonces los widgets forman una cuadrícula de 2 columnas en tamaño pequeño (1×1), mediano (2×1) o grande (2×2) y se acomodan sin huecos.
- Dado un widget, cuando lo mantengo presionado, entonces entro a editar (los widgets tiemblan) y puedo arrastrarlo a otro lugar; los demás se apartan.
- Dado el modo edición, cuando toco o arrastro la esquina de un widget, entonces cambia de tamaño y su contenido se adapta; cuando toco "−", se quita y puedo volver a agregarlo abajo.
- Dado que cierro la app, cuando la abro, entonces el acomodo, los tamaños y los widgets quitados siguen igual (SQLite).
- Dado VoiceOver, entonces cada widget en edición tiene acciones Mover antes/después, Hacer pequeño/mediano/grande y Quitar.
- Dado "Reducir movimiento", entonces los widgets no tiemblan y cambian de lugar sin animación.

**FM-29 Tarjetas como las físicas** (RF-40, RF-05) — ver docs/DISENO.md

- Dado que agrego una tarjeta de crédito o de débito, entonces le pongo nombre, una etiqueta opcional (p. ej. "Nómina"), últimos 4, red (Visa, Mastercard, American Express, Carnet, como texto) y color, y veo una vista previa en vivo.
- Dada una tarjeta, entonces se dibuja con la proporción ISO ID-1 (85.6 × 54 mm), degradado, chip, nombre, etiqueta, "•••• 1234", tipo y red; todo el texto tiene ≥4.5:1 contra el degradado.
- Dada la Cartera (Ajustes → Cartera), entonces las tarjetas se enciman como en Wallet y al tocar una abro su detalle o la personalizo.
- Dadas tarjetas guardadas antes de esta versión, entonces reciben un color estable según su id sin perder datos.
- Débito sigue siendo una cuenta (su saldo sale de los movimientos); la apariencia vive en columnas nuevas de `accounts` y `cards`.

**FM-30 Fijos en pesos** (RF-06, RF-31, RN-05)

- Dado el onboarding o Ajustes → Categorías y cubetas, cuando configuro Fijos, entonces elijo "En pesos" o "En %"; en pesos capturo con el campo de monto tipo Nu.
- Dado que capturo Fijos en pesos, entonces veo el % equivalente sobre el ingreso del periodo, y en % veo su equivalente en pesos.
- Dado que ya registré gastos fijos, MSI o tarjetas que vencen, entonces el onboarding precarga Fijos con esa suma y en ambos lugares puedo tocar "Usar $X".
- Dado que mis compromisos reales superan lo asignado, entonces se avisa cuánto falta, y el reparto lo avisa con el monto ("superan lo que asignaste a Fijos").
- Dado que Fijos en pesos más las demás cubetas piden más que el ingreso, entonces no puedo guardar y se muestra el % total.
- El monto vive en `buckets.amount_cents` (nulo = por %); el semáforo usa el % equivalente como meta de fijos.

**FM-31 Estado de resultados del mes** (RF-60, RN-01, RN-03)

- Dado un sueldo semanal de $2,092.80 que empezó el 3/11/2026, entonces diciembre 2026 muestra 5 pagos ($10,464.00), noviembre 4 ($8,371.20) y el promedio mensual $9,068.80 (× 52 ÷ 12), sin importar el periodo de presupuesto elegido.
- Dado que registro cada pago ligado a mi sueldo, entonces veo "Recibido" y "Por llegar"; si registro más de lo esperado, cuenta lo recibido.
- Ingresos del mes − gastos del mes (con compras a tarjeta y devoluciones) = Resultado; el ahorro a metas se muestra aparte, no como gasto.
- Se ve arriba de Movimientos (con flechas para cambiar de mes) y como widget "Estado del mes" en Inicio (s, m, l).
- Al registrar un ingreso, el formulario propone el primer ingreso fijo en vez de "Variable" para no contarlo doble.

**FM-32 Ingresos y tarjetas ligados a cuentas** (RF-03, RF-25, RF-41, RF-42, RN-05, RN-06, RN-13)

- Cada ingreso fijo puede ligarse a una cuenta de efectivo, débito o banco (onboarding y Ajustes › Ingresos). Al registrar su pago se propone esa cuenta y su saldo sube.
- Cada tarjeta de crédito es un compromiso de Fijos: en su detalle elijo cuánto apartar (sin intereses, mínimo u otro monto, nunca más que el saldo) y desde qué cuenta la pago; el pago se propone con ese monto y esa cuenta.
- Gastos fijos que pago con la tarjeta (gym, recargas) se ligan desde el detalle de la tarjeta: se apartan en su categoría y su cargo mensual se resta del pago de la tarjeta en Fijos, para no contarlos dos veces. Igual con MSI y planes para pagar todo.
- Onboarding reordenado: periodo, cuentas, tarjetas (con MSI), ingresos (¿dónde te lo depositan?), gastos fijos (¿cómo lo pagas?: débito/efectivo o una tarjeta), reparto y metas. Así cada ingreso y gasto fijo se liga al capturarlo y el reparto ya ve todos los compromisos.
- Sin doble conteo: una compra con tarjeta cuenta una vez en su categoría; pagar la tarjeta es transferencia (baja la cuenta y la deuda, no es gasto en categorías ni en el estado del mes). El saldo capturado ya incluye lo anterior a su corte; si pasa otro corte sin actualizarlo, se arrastra con las compras y pagos posteriores.

**FM-33 Números correctos de MSI, pagos únicos e ingresos** (RF-41, RF-43, RN-03, RN-04, RN-08, RN-09; auditoría del 8/12/2026)

- Dada una TV de $12,000 a 12 MSI comprada el 25/11 en una tarjeta con corte 20 y saldo capturado de $6,000, cuando pasa el corte del 20/12 sin actualizar el saldo, entonces el saldo es $7,000 ($6,000 + la mensualidad de $1,000), no $18,000.
- La compra a MSI no aparece como cargo del periodo; sus mensualidades que aún no entran a un estado de cuenta se muestran como "MSI pendientes" y sí cuentan en el uso de línea.
- "Pagar todo" no cuenta dos veces la compra a MSI: deuda = saldo por pagar + cargos desde el corte + MSI pendientes.
- Un pago único (empieza y termina el mismo día, como los del plan "pagar todo") se aparta completo en el periodo de su fecha y en ninguno más; ya no se promedia por semana.
- Un gasto fijo cargado a la tarjeta que todavía no empieza no se resta del pago de esa tarjeta.
- Un ingreso fijo cuyo primer pago es posterior al periodo no cuenta en ese periodo; un cobro ligado a un ingreso borrado o pausado cuenta como variable.
- El aviso de compromisos ya no dice "Se recortó de: Fijos".
- Toda escritura de varias filas en SQLite es atómica (callback síncrono con `.run()`): borrar y deshacer movimientos, MSI, cierres, retiros, cuentas, "pagar todo", categorías, cubetas, semilla y restaurar respaldo.

**FM-34 Criterio único para contar el dinero** (RN-05, RN-06, RN-12, RN-12b; decisión de Jesús del 8/12/2026)

- Dada una cena de $1,500 con tarjeta, entonces gasta Libre ese día; pagar la tarjeta después no gasta ninguna cubeta y la barra de Libre coincide con el filtro "Libre" de Movimientos.
- La tarjeta solo pide en Fijos la deuda que no salió del presupuesto (saldo capturado − compras registradas − cargos automáticos + pagos), hasta el pago elegido (sin intereses, mínimo u otro monto). Los pagos se aplican primero a esa deuda.
- Una compra a MSI y los gastos fijos cargados a la tarjeta (gym, recargas, MSI del onboarding) se cobran solos: gastan Fijos en su fecha, entran al saldo de la tarjeta y no se registran a mano.
- Estado del mes, tendencia y dona cuentan la mensualidad MSI del mes, no la compra completa.
- Fijos se acumula: con renta de $3,500 y sueldo semanal de $2,092.80, cada semana guarda lo que no usa y la semana de la renta lo usa. Si no alcanza, lo que falta se descuenta de Libre y se avisa. El tope es un pago completo de cada gasto fijo; lo que pasa del tope vuelve como sobrante.
- El cierre de periodo ofrece solo el sobrante real (Libre que quedó − lo que Fijos gastó de más + lo que Fijos no necesita guardar).

**FM-35 Ahorro sin doble conteo y estado del mes honesto** (RF-25, RF-60, RN-13; auditoría del 8/12/2026)

- Dado que aporto $1,000 a una meta desde Débito, entonces Débito baja $1,000 y la meta sube $1,000; retirar regresa el dinero a la cuenta.
- El monto inicial de una meta es solo lo que está guardado aparte (el formulario lo explica).
- Estado del mes: "Resultado hasta hoy" = ingresos recibidos − gastos hasta hoy; "Al cierre del mes" = ingresos esperados − gastos hasta hoy − gastos por venir (gastos fijos desde tus cuentas, cargos automáticos a tarjeta y movimientos a futuro). El 5 de enero ya no dice que ganaste $10,464 sin haber cobrado.
- El widget del estado muestra Recibido, Gastos y Resultado, más lo que falta por llegar y el cierre esperado.

**FM-36 "Pagar todo" con intereses y calendario sin duplicados** (RF-13, RF-44, RN-09; auditoría del 8/12/2026)

- Cada tarjeta guarda pago mínimo y tasa de interés anual sin IVA (alta y detalle de la tarjeta, junto con el saldo del estado de cuenta).
- "Pagar todo" planea la deuda que no salió del presupuesto (FM-34); los MSI no se adelantan porque no generan intereses.
- El plan cobra intereses con IVA cada mes sobre el saldo que queda (saldo × tasa ÷ 12 × 1.16) y muestra el total estimado; si falta la tasa lo dice.
- Un solo disponible para todas las tarjetas: primero el mínimo de cada una y lo demás a la de tasa más alta (avalancha). Avisa si no alcanza para los mínimos y si la deuda no baja.
- Aceptar el plan ya no reduce el disponible al volver a abrirlo.
- Calendario y recordatorios: un gasto fijo cargado a tarjeta aparece como "Cargo automático" (no "Gasto fijo hoy") y los pagos del plan no se repiten junto a la fecha límite.

**FM-37 Lenguaje sencillo para gente que no sabe de finanzas** (RNF-06, RNF-07; pedido del 8/12/2026)

- Ningún texto visible dice cubeta, Libre, Fijos, periodo, semáforo, estado de resultados, aportación, MSI, uso de línea, liquidar, ingreso proyectado ni transferencia. Diccionario y reglas en `docs/LENGUAJE.md`.
- Dado un presupuesto semanal, cuando un aviso habla del periodo, entonces dice "esta semana" (quincenal: "esta quincena"; mensual: "este mes").
- Dado un usuario que ya tenía el apartado "Fijos", cuando abre la app, entonces lo ve como "Pagos fijos" sin perder datos.
- Día de corte, pago mínimo, estado de cuenta y tasa de interés se quedan (vienen en los papeles del banco) pero siempre con su explicación al lado.
- Ajustes › Ayuda › "¿Qué significa?" explica 18 palabras con ejemplos en pesos.

**FM-38 Reparto de cada pago** (RF-31, RN-05; pedido del 8/12/2026)

- Dado que cobro $2,092.80 cada viernes con 50% pagos fijos y 20% ahorro, cuando abro Inicio, entonces el widget "De tu pago" dice: pagos fijos $1,046.40, ahorro $418.56 y para gastar $627.84 (suman el pago exacto).
- Si el presupuesto es mensual y cobro semanal (o quincenal), cada pago lleva su parte del mes en la misma proporción.
- Muestra lo que vence desde el día del pago hasta el día antes del siguiente: gastos fijos, cargos a tarjeta (gym, meses sin intereses), pagos del plan para dejar de deber y lo que debías de la tarjeta antes de usar la app.
- Si lo que ya juntaste para pagos fijos más lo de este pago no alcanza para lo que vence, sube pagos fijos tomando primero de "Para gastar" y luego de los demás apartados (el último en prioridad primero), y lo explica. Si aun así no alcanza, dice cuánto falta.
- La pantalla "De tu pago" deja ver el pago anterior y el siguiente. El widget llega hasta arriba de Inicio también a quien ya lo tenía acomodado.
- Usa el mismo cálculo que Tus apartados (computeBudget); no hay una segunda regla.

**FM-39 Cada deuda se cuenta una sola vez** (RN-06; pedido del 9/12/2026)

- Cada pago fijo guarda de dónde sale: gasto, compra a meses, plan para pagar todo o préstamo (`source`). Los datos viejos se deducen con la misma regla de antes y la migración 0008 los guarda.
- Dado que mi tarjeta BBVA ya está registrada, cuando agrego un pago fijo "Pago BBVA" (o "tarjeta", "crédito", o un monto ±5% de su pago planeado o mínimo) pagado desde una cuenta, entonces la app pregunta "¿Esto ya lo tienes registrado?" y puedo no agregarlo.
- Lo mismo si el pago fijo se parece (nombre o mensualidad ±5%) a una compra a meses vigente de esa tarjeta o a un préstamo.
- Dado que el gym ($500) se cobra solo a mi tarjeta el día 5, cuando registro a mano un gasto con esa tarjeta de $490 a $525 entre el día 1 y el 10, entonces la app pregunta "¿Es el cargo de Gym?". Si digo que sí, el movimiento toma la categoría del gym, gasta Pagos fijos y el cargo automático deja de sumarse: el gym cuenta una vez en apartados, categorías, el mes y la tarjeta.
- Un cargo ya registrado no se ofrece otra vez; al editar, el vínculo se conserva mientras siga con la misma tarjeta.

**FM-40 Préstamos como deuda** (RN-06, RN-09; pedido del 9/12/2026)

- En Ajustes › Préstamos (y desde el paso de pagos fijos del onboarding) registro un préstamo: nombre, tipo (personal, auto, casa, tienda, otro), cuánto debo hoy, mensualidad, próximo pago, tasa anual opcional y cuenta de pago.
- Dado que debo $10,000 y pago $3,000 al mes sin tasa, entonces la app dice que termino en 4 pagos (el último de $1,000). Con tasa, suma intereses con IVA (la hipoteca sin IVA) y dice cuánto me falta de intereses; si la mensualidad no cubre los intereses, me avisa que la deuda no baja.
- La mensualidad entra sola a Pagos fijos, al calendario, a "De tu pago" y a "Lo que entró y salió" hasta el último pago, como gasto fijo de origen préstamo (no se guarda un pago fijo aparte).
- Si al agregarlo ya tengo un pago fijo con nombre parecido o el mismo monto (±5%), me pregunta si es su mensualidad y lo quita. Los pagos fijos que por nombre parecen préstamo (Coppel, crédito, mensualidad…) se pueden cambiar a préstamo.
- "Pagar todo lo que debo" planea tarjetas y préstamos juntos: la mensualidad es el mínimo y lo que sobra va primero a la deuda que cobra más interés. En cada préstamo se ve cuánto abonar de más y cuántos meses e intereses me ahorro.
- Un respaldo de antes de los préstamos se sigue importando.

**FM-41 Logros y medallas** (pedido del 9/12/2026)

- Hay 51 logros en 4 grupos (¿Cómo vas?, Ahorro y metas, Deudas y tarjetas, Hábitos) con medallas de Bronce (10 puntos), Plata (25), Oro (50) y Esmeralda (100). Muchos vienen en escalera sobre la misma medida (por ejemplo, 1, 3, 6 y 12 periodos seguidos en "Vas bien").
- Las medidas por periodo se revisan en los periodos ya terminados desde el primer movimiento: calificación de ¿Cómo vas? (Vas bien ≥ 70, Excelente ≥ 85, De regreso = de < 55 a ≥ 70), no pasarse de Para gastar, gastar menos de lo que entra, guardar ≥ 20% de lo que entra, tarjetas sin pagos vencidos, en ceros y con uso ≤ 30% del límite. La racha de ahorro también cuenta el periodo en curso.
- Dado que mis datos cumplen un logro, cuando abro la app o guardo algo, entonces se guarda con la fecha de hoy, vibra y sale "¡Ganaste un logro!" con botón Ver. Un logro ganado nunca se pierde, aunque después baje o borre el movimiento.
- En Metas › Mis logros veo mis puntos, cuántos llevo por medalla y, por grupo, las ganadas a color con su fecha y las que faltan en gris con candado, lo que hay que hacer y cuánto llevo ("4 de 6").
- Los logros viajan en el respaldo; un respaldo de antes se sigue importando. "Borrar todo" también los borra.

**FM-42 Me subieron el sueldo** (pedido del 9/12/2026)

- En Ajustes › Ingresos, cada ingreso tiene "Me subieron o bajaron lo que me pagan". Escribo el monto nuevo de cada pago y elijo desde qué pago aplica: el último que ya llegó, los 3 siguientes u "Otro día".
- Dado que mi sueldo de $10,000 sube a $12,000 desde el 15 de enero, entonces los pagos antes de esa fecha se quedan en $10,000 (historial, Lo que entró y salió, periodos pasados) y desde ese pago cuentan $12,000.
- Tus apartados, ¿Cómo vas?, el recordatorio y la pantalla del día de pago, y los logros usan el monto que aplica en cada periodo. Si el cambio cae a la mitad del periodo, se promedian los pagos de ese periodo.
- El plan para dejar de deber cuenta con el dinero nuevo desde el mes del aumento (si es en el futuro) y termina antes.
- Un cambio nuevo reemplaza los que estaban anotados para esa fecha o después; un cambio desde el primer pago corrige el monto original. La lista muestra el monto de hoy y el aviso "Desde el … te llegarán …".

**FM-43 Que la app me insista en anotar, como Duolingo** (pedido del 9/12/2026)

- En Ajustes › Avisos y seguridad está "Recordarme anotar" (apagado de inicio) y la hora del aviso: 1 pm, 6 pm, 8 pm (de inicio) o 10 pm.
- Solo insiste si ese día no anoté nada **y** mi "¿Cómo vas?" está en "Con cuidado" o peor. Si voy bien o ya anoté hoy, no suena.
- Un día cuenta si anoté un movimiento con esa fecha o toqué "Hoy no gasté nada" (widget de Inicio "Días seguidos anotando").
- Dado que llevo 5 días seguidos y hoy no he anotado, entonces a mi hora recibo "🔥 Tu racha de 5 días está en peligro". Al día siguiente "Se acabó tu racha", al tercero "¿Todo bien?".
- Después de 3 días sin anotar el aviso baja a uno cada 3 días, y después de 2 semanas para.
- El logro "días seguidos anotando" también cuenta los días sin gasto.

**FM-44 Que el dashboard tenga identidad, íconos protagonistas y se mueva** (pedido del 9/12/2026)

- Cada widget de Inicio tiene su color (Jesús eligió "fichas de color con ícono"): el ícono va en una ficha con degradado de ese color y la tarjeta lleva un tinte suave del mismo color, en claro y en oscuro. El ícono blanco tiene al menos 3:1 contra su ficha.
- El contenido de cada widget se acomoda a su tamaño real (pequeño, mediano, grande) en cualquier iPhone: las listas muestran solo las filas que caben y las cifras principales crecen con el widget. Nada se corta, ni con texto grande (tope de 125% dentro de los widgets, como en iOS).
- Cuando un monto cambia, la cifra cuenta hasta el valor nuevo y da un pequeño salto. Al abrir Inicio los widgets entran escalonados; un widget agregado entra solo; al cambiar de tamaño el contenido nuevo aparece con un fundido. Con "Reducir movimiento" no hay animaciones.

**FM-45 Que mis metas ganen rendimiento con interés compuesto** (pedido del 10/12/2026)

- Al crear una meta (pantalla y onboarding) se pregunta "¿Este dinero te da rendimiento?" y la tasa anual (p. ej. cajita de Nu 6.25% o 13%). En el detalle de una meta ya creada se puede activar, cambiar o quitar, con "¿Estás seguro?".
- Lo guardado gana a diario con interés compuesto (tasa anual ÷ 365); $10,000 al 6.25% ganan $644.89 en un año. Lo ganado (aprox.) cuenta en el avance y en lo que se puede sacar.
- La aportación sugerida usa interés compuesto hasta la fecha límite, así que baja; la meta dice cuánto pone el rendimiento por ti y avisa si llegas sin guardar más.
- Al cambiar la tasa, lo ganado hasta hoy pasa a lo inicial y la tasa nueva cuenta desde ese día. Es aproximado: no descuenta la retención de impuesto del banco.

**Arreglo: el saldo capturado ya trae los pagos fijos con tarjeta** (RN-06; pedido del 10/12/2026)

- Dado que mi tarjeta debe hoy $6,000 y el gym ($530) se cobra solo a ella el día 5, cuando capturo «¿Cuánto debes hoy?» el día 10, entonces el gym del día 5 no se suma otra vez: la tarjeta muestra $6,000 y Pagos fijos aparta $6,000 en total ($530 del gym y $5,470 del resto).
- La tarjeta guarda el día en que capturaste el saldo (`balanceAsOf`). Los cargos de pagos fijos hasta ese día ya vienen en él; los de después sí se suman. Si anotaste a mano ese cargo, tampoco se suma.
- Al actualizar con el estado de cuenta («¿Cuánto debías cuando cerró…?») el día que cuenta es el del corte. Las mensualidades a meses siguen entrando por su fecha límite.
- Migración 0014: las tarjetas que ya existían toman como día de captura el día en que se dieron de alta (hora de México) si es posterior a su corte.

**FM-46 Mandar el ahorro de mi pago directo a mi meta** (pedido del 12/12/2026)

- Dado que en "De tu pago" me toca guardar $418.56 y tengo metas sin cumplir, entonces debajo del reparto la app pregunta "¿Lo mando a tu meta?" con la meta de fecha más cercana elegida, el monto editable y "Ahora no".
- Al decir que sí se anota un ahorro en esa meta con fecha de hoy (desde la cuenta principal) y su barra avanza. Con dos o más metas puedo "Repartir entre todas": cada una recibe según lo que le sugiero guardar por periodo (igual si ninguna tiene fecha), sin pasarse de lo que le falta.
- Lo que ya guardé desde el día del pago hasta antes del siguiente se descuenta; si ya está todo, no pregunta. Tampoco pregunta si aún no me pagan o no tengo metas sin cumplir.
- El widget "De tu pago" en Inicio avisa "¿Mando $X de ahorro a tu meta? Toca aquí" cuando falta mandarlo.

**FM-47 Que el pago de mi tarjeta cuente como gasto sin contar doble** (pedido del 12/12/2026)

- Dado que pago la tarjeta, la parte del pago que cubre deuda que nunca anoté como compra (lo que debía antes de usar la app, intereses y comisiones) cuenta como gasto: en el estado del mes, en gastos por categoría («Deuda de tarjetas»), en Pagos fijos y en el semáforo.
- Lo que paga compras que ya anoté no se vuelve a contar: esas compras contaron el día que las hice.
- Un pago antes del corte paga primero las compras anotadas que ya existían; uno después del corte va primero a la deuda sin anotar. Nunca cuenta como gasto más que esa deuda.
- Al guardar el siguiente estado de cuenta, la deuda vieja que ya pagué no se vuelve a apartar en Pagos fijos (antes se apartaba otra vez).
- En Movimientos, cada pago de tarjeta dice «Cuenta como gasto», «$X cuenta como gasto» o «Paga compras ya anotadas».

**FM-48 Pasar dinero entre mis cuentas** (pedido del 12/12/2026)

- Dado que me pagan en BanBajío (nómina) y lo paso todo a Nu, cuando anoto "Entre cuentas" de BanBajío a Nu por $15,000, entonces BanBajío baja $15,000 y Nu sube $15,000; no es gasto, no es otro ingreso, no gasta lo apartado y no cambia mi calificación.
- En Ajustes > Ingresos puedo decir "¿Lo pasas a otra cuenta en cuanto llega?" para cada ingreso fijo. Al anotar ese ingreso aparece "Ya lo pasé a Nu" encendido y se guarda también el paso a Nu con el mismo día y monto.
- Ese paso va ligado al ingreso: si edito el ingreso se ajusta, si lo borro se borra, y "Deshacer" regresa los dos. En Movimientos se ve "A Nu · De BanBajío · No es gasto", sin signo, y aparece al filtrar por cualquiera de las dos cuentas.
- Migración 0015: `transactions.to_account_id`, `transactions.from_tx_id` e `incomes.forward_to_account_id`.

**FM-49 Calcular el presupuesto por mes completo** (pedido del 12/12/2026)

- Dado que me pagan $3,500 cada viernes, en diciembre de 2026 "Te entra" es $14,000 (sus 4 pagos reales, los que ya llegaron y los que faltan), no el promedio de $15,167.
- Dado que mi tarjeta corta el 10 y se paga el 1, lo que se paga el 1 de enero se aparta en diciembre (sale de lo que gané en diciembre porque mi siguiente sueldo aún no llega) y no se vuelve a apartar en enero. Cada vencimiento le toca al mes de mi último pago antes de esa fecha; en mi primer mes en la app no se deja nada fuera.
- En Movimientos, "Te falta pagar" y "Al final del mes" incluyen lo que vence antes de mi primer sueldo del mes siguiente.
- El presupuesto es por mes de entrada: el onboarding ya no pregunta el periodo (cada cuánto me pagan se pregunta en cada ingreso). En Ajustes › Presupuesto por puedo elegir mes, quincena o semana; al cambiar, lo que aparté en pesos y las aportaciones elegidas a metas se convierten para valer lo mismo.
- Migración 0016: quien tenía semana o quincena pasa a mes una sola vez, con esos montos convertidos.
- En el Inicio, "Puedes gastar" tiene un botón Mes | Semana. Semana = lo que me quedaba de "Para gastar" al empezar la semana repartido entre los días que faltan del mes, menos lo que ya gasté esta semana. Si gasto de menos, la siguiente semana me toca más. (Reemplazado por FM-53.)

**FM-50 Un cargo automático cuenta como gasto cuando llega** (pedido del 12/12/2026)

- Dado que el gym (día 3), iCloud (20) y una mensualidad a meses (25) se cobran solos a mi tarjeta, el día 12 "Gastaste" y lo usado de Pagos fijos solo incluyen el gym; los demás cuentan al llegar su día.

**FM-51 Compras a meses con lo que te falta pagar** (pedido del 12/12/2026)

- Dado que en el onboarding anoto mi iPhone con "Lo que me falta" = $24,595.92 y 2 pagos, entonces se aparta $12,297.96 al mes, no $24,595.92. También puedo anotar "Cada mensualidad" y antes de guardar veo "2 pagos de $X al mes".
- Dado que presupuesto por mes y me pagan el 12, la mensualidad del 1 de febrero se aparta en enero y febrero ya no la aparta: un iPhone a 2 pagos se aparta en 2 meses, no en 3.
- Dado que capturo "¿Cuánto debes hoy?" después del último día para pagar (el 12, con pago el 1), entonces la tarjeta no sale vencida: ese saldo es del ciclo en curso y entra al siguiente estado de cuenta, junto con las mensualidades que se cobran en él.

**FM-52 Repartir el sueldo por semana, quincena o mes** (pedido del 12/12/2026)

- Dado que anoté "Sueldo $14,000 mensual" pero me pagan cada semana desde que entré el 11 de diciembre, en Ajustes › Ingresos › «Corregir cuánto y cada cuánto me pagan» elijo Semanal, escribo $14,000 en «Lo que gano al mes» y la app me dice que cada pago es $3,219.78 ($14,000 × 12 ÷ 52.18 semanas, proporcional al año contando bisiestos y años de 53 pagos, como eligió Jesús). Diciembre ya no cuenta $14,000 cerrados: solo los pagos desde mi primer pago.
- Puedo anotar «Lo de cada pago» si mi recibo dice otra cifra; la app me dice cuánto es al mes en promedio. Lo mismo en el onboarding.
- Corregir no es un aumento: reemplaza monto, frecuencia y fecha del primer pago y borra los cambios de monto anteriores. Lo que ya anoté como recibido no cambia.
- En Ajustes › Presupuesto por elijo el día en que empieza mi semana (si cortan el jueves, empieza el viernes) y, si presupuesto por mes o quincena, el día del mes en que empieza (mes: 1 a 28, el 5 = del 5 al 4; quincena: 1 a 13 y la otra 15 días después). Pide confirmación.
- Migración 0017: `settings.period_start_day` (1 por omisión).

**FM-53 Ver solo la planeación del mes, la quincena o la semana** (pedido del 14/12/2026)

- Arriba del Inicio hay un filtro Mes | Quincena | Semana. Lo que elijo cambia todo el Inicio a la vez: las fechas de arriba, "Puedes gastar", "Te entra", "Gastaste", ¿Cómo vas?, los apartados y la dona. Nada del mes se mezcla con lo de la semana (antes "Puedes gastar" tenía su propio botón Mes | Semana y la semana mostraba "Queda del mes").
- Dado que presupuesto por mes y gano $24,000 al mes, en Semana "Te entra" es $5,538 ($24,000 × 12 ÷ 52) y solo cuenta lo que gasté esta semana; en Quincena es la mitad del mes.
- Lo que aparté en pesos y las aportaciones a metas se ven convertidas al periodo elegido, sin cambiar mis Ajustes. Si mi mes empieza el 20, mis quincenas van del 5 al 19 y del 20 al 4.
- Al abrir la app sale el periodo de Ajustes › Presupuesto por; si elijo otro, la app lo recuerda. "Lo que entró y salió" y la tendencia siguen siendo por mes.

**FM-54 Anotar un gasto en 3 toques** (pedido del 16/12/2026, estrategia «FinaMind: estrategia para hacerla sencilla»)

- Dado que toco «+», arriba solo elijo Gasto o Ingreso; escribo el monto, toco la categoría y Guardar. Fecha (hoy), nota y «Es una devolución» van en «Más opciones», que se abre solo si el movimiento ya tiene otra fecha, nota o es devolución.
- «Pagar con» solo aparece si tengo más de una cuenta o una tarjeta. Con tarjeta veo una sola fila «De contado · 3 · 6 · 9 · 12 · 18 · 24 meses» (sin interruptor).
- En un ingreso, «¿Qué te pagaron?» solo sale si tengo ingresos fijos y «¿A qué cuenta?» si tengo más de una. Si configuré pasarlo a otra cuenta, se anota solo y puedo tocar «Esta vez no».
- Pago de tarjeta se abre desde la tarjeta («Registrar pago») y Mover dinero desde el widget Cuentas o Ajustes › cuenta › «Mover dinero a otra cuenta». Editar uno ya guardado sigue igual.
- Si un gasto con tarjeta parece un cargo que se cobra solo, se junta sin preguntar y aparece «Lo junté con el cargo de X · Deshacer»; al deshacer vuelve la categoría que elegí.

**FM-55 Onboarding de 3 pasos y «Completa tu perfil»** (pedido del 16/12/2026)

- Dado que abro la app por primera vez, en el paso 1 elijo cada cuánto me pagan (Semanal, Catorcenal, Quincenal, Mensual), cuánto me llega cada vez y mi próximo pago, y acepto los Términos. La app crea sola la cuenta «Mi dinero» y ahí cae mi sueldo. La semana empieza en lunes (se cambia en Ajustes).
- En el paso 2 escribo un solo número con lo que pago fijo al mes, o toco «No tengo pagos fijos». Pagos fijos va primero y se guarda 10 % de ahorro sin preguntarme porcentajes ni prioridades.
- En el paso 3 veo «Este mes puedes gastar $X» y toco «Empezar».
- En el Inicio aparece una tarjeta «Completa tu perfil» con una sugerencia a la vez: tarjeta de crédito, pagos fijos uno por uno, otras cuentas y metas. Abre los mismos formularios de antes. Se quita cuando ya tengo datos de ese tipo o toco «Ahora no».
- Quien ya terminó el onboarding no ve cambios en sus datos.

## 6. Definición de Listo (para empezar una historia)

- Tiene RF y RN enlazados, criterios de aceptación y CC estimada.
- Sus dependencias están terminadas.

## 7. Definición de Terminado

- Pruebas en verde con la cobertura de su banda de CC.
- Ninguna función nueva con CC mayor a 15; si pasa, se divide.
- Sin errores de TypeScript ni ESLint.
- Probada en claro y oscuro y en tu iPhone.
- Commit en GitHub y CC real anotada en este backlog.

## 8. Después de v1

- **Could:** estimación de intereses de tarjeta, gráficas en Skia, widgets, reportes PDF o CSV.
- **Won't por ahora:** login, nube, límites del plan gratuito, anuncios, premium (pendiente de decidir qué incluye).
