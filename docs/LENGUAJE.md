# FinaMind: cómo hablamos

FinaMind es para gente que quiere controlar su dinero y **no sabe de finanzas**. Cada texto de la app
tiene que entenderlo alguien que nunca ha leído un estado de cuenta con calma.

## Reglas

1. **Palabras de todos los días.** Si tu tía no la usaría en la comida del domingo, cámbiala.
2. **Habla de lo que la persona hace, no del concepto.** "Te entró", "gastaste", "te queda", no "ingreso", "egreso", "resultado".
3. **Di la consecuencia.** No "pago mínimo", sino "pago mínimo: lo menos que puedes pagar; lo demás te cobra intereses".
4. **Usa la palabra real del periodo.** "esta semana", "esta quincena", "este mes" (`thisPeriod()` y `PERIOD_WORD` en `src/domain/period.ts`), nunca "periodo".
5. **Los números con su sentido.** "Te faltan $500", no "Resultado: −$500".
6. **Una palabra del banco solo si la persona la va a ver en su estado de cuenta** (día de corte, pago mínimo, tasa de interés). Entonces se queda, pero con su explicación al lado y en "¿Qué significa?".
7. **Tú, no usted.** La app habla en primera persona ("te aviso", "lo conté una vez").
8. Toda palabra de dinero nueva va en `src/features/help/glossary.ts` (pantalla Ajustes › ¿Qué significa?).
9. **Explica con un «?».** Junto a cada palabra del banco o cada número que pueda confundir, pon un `<HelpButton topic="…" />`
   (o `help="…"` en `CardTitle`, `Field`, `StepIntro` y `SubForm`). El texto sale del glosario: qué es, **por qué importa**
   (por qué la app lo hace así) y un **consejo**. No escribas la explicación dos veces.

## Diccionario

| Antes (jerga) | Ahora | Dónde |
|---|---|---|
| Cubetas | Apartados | Ajustes, Inicio, filtros |
| Fijos (cubeta) | Pagos fijos | Todo |
| Libre | Para gastar | Todo (`FREE_LABEL`) |
| Libre para gastar hoy | Puedes gastar hoy | Inicio |
| Reparto / Reparte tu ingreso | Tus apartados / Divide tu dinero | Inicio, onboarding |
| Prioridad | "Lo de arriba se llena primero" | Apartados |
| Semáforo / Salud financiera | ¿Cómo vas? | Inicio |
| Estado de resultados | Lo que entró y salió | Inicio, Movimientos |
| Trofeos / logros desbloqueados | Logros y medallas (Bronce, Plata, Oro, Esmeralda) y puntos | Metas, Mis logros |
| Utilización de la línea de crédito | Uso de tu límite | Mis logros |
| Resultado | Te queda / Te faltan | Estado del mes |
| Al cierre del mes | Al final del mes | Estado del mes |
| Ingreso / Gasto (KPI) | Te entra / Gastaste / Ahorraste | Inicio |
| Ingresos variables / Variable | Dinero extra / Extra | Movimiento, estado del mes |
| Compromisos fijos | Pagos fijos | Avisos |
| Reparto por quincena / nómina | De tu pago / Apártalo así | Inicio, pantalla del pago |
| Recortar de | Lo tomé de | Avisos |
| Periodo | semana / quincena / mes | Todo |
| Cierre de periodo / Sobrante | Te sobró dinero | Pantalla de cierre |
| Aportación / Aportar | Guardar dinero | Metas |
| Retirar | Sacar | Metas |
| Fecha límite (meta) | ¿Para cuándo? | Metas |
| Saldo por pagar | Lo que debes / ¿Cuánto debes hoy? | Tarjetas |
| Límite de crédito | ¿Cuánto te presta la tarjeta? | Tarjetas |
| Uso de línea | Llevas usado X% de lo que te prestan (lo sano: 30% o menos) | Tarjetas |
| Día límite de pago / Fecha límite | Último día para pagar | Tarjetas, recordatorios |
| Corte / Próximo corte | Día de corte (con explicación) / Tu tarjeta cierra el… | Tarjetas, recordatorios |
| Cargos desde el corte | Compras desde que cerró | Tarjetas |
| MSI | Meses sin intereses / a meses | Todo |
| Tasa de interés anual | ¿Cuánto interés te cobra al año? | Tarjetas |
| Sin intereses / Mínimo (modo de pago) | Todo / Lo mínimo | Tarjetas |
| Liquidar | Terminar de pagar | Plan de pago |
| Ingreso proyectado − gasto variable promedio | Lo que esperas ganar menos lo que sueles gastar | Plan de pago |
| Pagar todo | Plan para dejar de deber | Plan de pago |
| Transferencia (pago de TDC) | Solo pasas dinero de tu cuenta a la tarjeta | Movimiento |
| Devolución o reembolso | Me regresaron este dinero | Movimiento |
| Al corriente / Vencida | Al día / Se pasó la fecha | Tarjetas |
| Catorcenal | Cada 14 días | Estado del mes |

## Palabras que se quedan

Ingreso, gasto, ahorro, cuenta, saldo, tarjeta de crédito y débito, meta, IVA, movimientos: son de uso diario.
Día de corte, pago mínimo, estado de cuenta e intereses se quedan porque vienen en los papeles del banco,
siempre con su explicación.

## Lo que no cambia

Las claves internas (`fixed`, `free`, `savings`, `bucket`) y los nombres en el código siguen igual. Los
apartados guardados con el nombre viejo "Fijos" se muestran como "Pagos fijos" (`bucketLabel()` en
`src/domain/defaults.ts`) sin migrar la base de datos.
