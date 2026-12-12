# FinaMind: Especificación de Requerimientos de Software (SRS)

Versión 1.0 · 7 de diciembre de 2026 · Autor: Jesús Almanza, con Claude
Formato: IEEE 29148, versión ligera para control interno.
Documentos hermanos: `BACKLOG.md` (historias, criterios de aceptación, prioridad) y el plan del MVP (stack, UI/UX, arquitectura).

---

## 1. Introducción

### 1.1 Propósito
Definir qué debe hacer FinaMind v1 para que Jesús controle sus ingresos, gastos, tarjetas, metas y salud financiera desde su iPhone, y servir de referencia única al programar con Claude (cada historia del backlog apunta a los RF y RN de aquí).

### 1.2 Alcance
FinaMind es una app móvil (iOS primero, Android compatible) 100% local, en pesos mexicanos, sin conexión bancaria. Reparte el ingreso en cubetas con prioridad, sigue tarjetas de crédito y MSI, calcula metas y muestra un semáforo financiero de 6 niveles.

Fuera de alcance en v1: login, nube, sincronización, multimoneda, importación bancaria, anuncios y plan premium (pendiente de decidir).

### 1.3 Definiciones
| Término | Significado |
|---|---|
| Periodo de presupuesto | Semana, quincena o mes. El usuario lo elige en el onboarding. |
| Cubeta | Destino del ingreso con % y prioridad: Fijos, Ahorro, Libre y extras. |
| Libre | Cubeta residual: recibe lo que sobra después de las demás. |
| Compromiso fijo | Gasto fijo del periodo, mensualidad MSI o pago de tarjeta que vence en el periodo. |
| Cuenta | Etiqueta del origen del dinero: efectivo, débito, banco u otra. |
| MSI | Compra a meses sin intereses. |
| CC | Complejidad ciclomática: número de caminos independientes de una función. Se usa como medida de criticidad y como mínimo de casos de prueba. |

---

## 2. Descripción general

### 2.1 Usuario
Un solo usuario por teléfono (Jesús). Ingreso principal semanal ($2,092.80). Usa iPhone y Mac.

### 2.2 Restricciones
| ID | Restricción |
|---|---|
| R-01 | Expo SDK 58 + React Native + TypeScript estricto; SQLite con Drizzle; Zustand; NativeWind v4. |
| R-02 | Sin red para datos: ningún dato financiero sale del teléfono. Desde el sprint de deuda técnica solo hay dos conexiones: revisar actualizaciones OTA (expo-updates) y reportes de fallos sin datos financieros (Sentry). Ver `docs/PRIVACIDAD.md`. |
| R-03 | Costo $0 para desarrollar: Expo Go, Xcode con Apple ID gratuito (firma de 7 días) o build de desarrollo. TestFlight y App Store requieren Apple Developer Program (99 USD al año). Builds y OTA con EAS (`eas.json`, `docs/PUBLICAR.md`). |
| R-04 | Montos en centavos enteros. Solo MXN. |
| R-05 | Arquitectura de monolito modular con dominio en TypeScript puro y repositorios, lista para agregar login y nube. |

### 2.3 Supuestos
- S-01: Sin intereses de tarjeta en los cálculos de v1. Si el usuario paga menos del total, solo se muestra un aviso.
- S-02: Las aportaciones a metas son manuales.
- S-03: La barra de metas "gamificada" significa niveles visuales (25, 50, 75 y 100%) con animación y háptica al cruzar cada nivel. Pendiente de confirmar con Jesús.

---

## 3. Requerimientos funcionales

Prioridad MoSCoW: M = Must (MVP), S = Should (v1). La columna Historia apunta a `BACKLOG.md`.

### 3.1 Onboarding
| ID | Requerimiento | MoSCoW | Historia |
|---|---|---|---|
| RF-01 | El onboarding es obligatorio en el primer arranque y no se puede saltar. Se puede retomar si la app se cierra a la mitad. | M | FM-08 |
| RF-02 | Paso 1: bienvenida y día en que empieza la semana. El presupuesto es mensual de entrada (FM-49); en Ajustes se puede cambiar a quincenal o semanal. Cada cuánto le pagan se pregunta en cada ingreso. | M | FM-08, FM-49 |
| RF-03 | Paso 2: ingresos fijos con monto, frecuencia y fecha del primer pago. | M | FM-08 |
| RF-04 | Paso 3: gastos fijos con monto, frecuencia y fechas de pago. | M | FM-08 |
| RF-05 | Paso 4: cuentas y su saldo inicial. | M | FM-08 |
| RF-06 | Paso 5: % y prioridad de cubetas con vista previa del reparto. | M | FM-08 |
| RF-07 | Paso 6 (opcional): tarjetas con saldo actual y MSI vigentes (meses restantes). | M | FM-08 |
| RF-08 | Paso 7 (opcional): metas con el monto ya ahorrado. | M | FM-08 |

### 3.2 Ingresos
| ID | Requerimiento | MoSCoW | Historia |
|---|---|---|---|
| RF-10 | Registrar varios ingresos en dos subcuentas: Fijos (sueldo) y Variables. | M | FM-03 |
| RF-11 | Un ingreso fijo se captura en su frecuencia (semanal, catorcenal, quincenal, mensual, anual o único) y se convierte al periodo de presupuesto. | M | FM-03 |
| RF-12 | Un ingreso variable se registra cuando llega. Aguinaldo, PTU y prima vacacional se registran como variables. | M | FM-09 |
| RF-13 | Calendario de próximos pagos de ingresos. | S | FM-18 |

### 3.3 Egresos y cuentas
| ID | Requerimiento | MoSCoW | Historia |
|---|---|---|---|
| RF-20 | Capturar gasto con monto, fecha, categoría, cuenta, nota y forma de pago (cuenta o tarjeta de crédito) en 3 toques. | M | FM-09 |
| RF-21 | Categorías predefinidas con ícono y color. | M | FM-02 |
| RF-22 | Categorías propias: crear, editar y ocultar. | S | FM-20 |
| RF-23 | Gastos fijos con frecuencia (mensual, bimestral, trimestral, semestral, anual) y fechas de pago. | M | FM-07 |
| RF-24 | Editar y borrar cualquier movimiento. Registrar devoluciones y reembolsos como egreso negativo ligado a su categoría. | M | FM-10 |
| RF-25 | Cada movimiento lleva una etiqueta de cuenta. La app muestra el saldo de cada cuenta. | M | FM-11 |
| RF-26 | Lista de movimientos por día con filtros por categoría, cuenta, cubeta y tarjeta. | M | FM-10 |

### 3.4 Reparto en cubetas
| ID | Requerimiento | MoSCoW | Historia |
|---|---|---|---|
| RF-30 | Cubetas por defecto: Fijos, Ahorro (desactivable) y Libre. | M | FM-05 |
| RF-31 | Cada cubeta tiene % y prioridad. Libre es siempre el residual de menor prioridad. | M | FM-05 |
| RF-32 | Cubetas extra sugeridas (Deudas, Inversión, Educación). | S | FM-20 |
| RF-33 | Al cerrar el periodo, si sobra dinero en Libre, la app pregunta si se pasa a Ahorro o se queda en Libre. | S | FM-16 |

### 3.5 Tarjetas de crédito
| ID | Requerimiento | MoSCoW | Historia |
|---|---|---|---|
| RF-40 | Alta de tarjeta con nombre, últimos 4, límite, día de corte y día límite de pago. Es subcuenta de Fijos. | M | FM-06 |
| RF-41 | Cuenta regresiva a corte y a fecha límite, saldo por pagar y uso de línea. | M | FM-06 |
| RF-42 | Registrar pago total, mínimo u otro monto. | M | FM-06 |
| RF-43 | Compra a MSI: la app pregunta los meses y agenda cada mensualidad como gasto fijo hasta liquidar. | S | FM-14 |
| RF-44 | "Quiero pagar todo lo que debo": el usuario elige una tarjeta y la app arma un plan mes a mes con sus ingresos y egresos proyectados. | S | FM-15 |

### 3.6 Metas
| ID | Requerimiento | MoSCoW | Historia |
|---|---|---|---|
| RF-50 | Crear meta con monto, fecha límite y monto inicial. | M | FM-12 |
| RF-51 | Aportación sugerida por periodo. Aviso si la suma de metas no cabe en Ahorro. | M | FM-12 |
| RF-52 | Aportar manualmente. Avance en barra de progreso gamificada (S-03). | M | FM-12 |
| RF-53 | Retirar dinero de una meta con aviso de responsabilidad y opción de recalcular la aportación. | S | FM-17 |

### 3.7 Dashboard y semáforo
| ID | Requerimiento | MoSCoW | Historia |
|---|---|---|---|
| RF-60 | Indicadores del periodo: ingreso, gasto, ahorro y libre disponible hoy. | M | FM-13 |
| RF-61 | Dona de gasto por categoría y top 5. | M | FM-13 |
| RF-62 | Barras con degradado por cubeta. | M | FM-13 |
| RF-63 | Semáforo de 6 niveles con sus razones. | M | FM-04, FM-13 |
| RF-64 | Reordenar y ocultar tarjetas del dashboard. Tendencia de 6 meses. | S | FM-19 |

### 3.8 Recordatorios, datos y ajustes
| ID | Requerimiento | MoSCoW | Historia |
|---|---|---|---|
| RF-70 | Notificaciones locales de día de pago de ingresos, gastos fijos, corte y fecha límite de tarjeta. | S | FM-18 |
| RF-71 | Exportar e importar respaldo JSON con validación de versión. | S | FM-21 |
| RF-72 | Bloqueo con Face ID o código. | S | FM-22 |
| RF-73 | Tema claro, oscuro o automático. | M | FM-01 |

---

## 4. Reglas de negocio

| ID | Regla |
|---|---|
| RN-01 | Equivalente de un ingreso fijo = monto × pagos por año ÷ periodos por año. Pagos por año: semanal 52, catorcenal 26, quincenal 24, mensual 12, anual 1. |
| RN-02a | La semana del presupuesto va de lunes a domingo (`settings.weekStartsOn = 1`). El periodo semanal y la racha por semana usan ese inicio. |
| RN-02 | Fechas de pago: semanal y catorcenal cada 7 o 14 días desde el primer pago; quincenal en dos días fijos (por defecto 15 y último); mensual el mismo día o el último del mes si es más corto. |
| RN-03 | Ingreso del periodo = equivalente de fijos + variables realmente recibidos. Los variables no se proyectan. |
| RN-04 | Gasto fijo no mensual: su costo se prorratea en el periodo de presupuesto (bimestral ÷ 2 por mes, anual ÷ 12, y equivalente semanal o quincenal con RN-01). El pago real se agenda en su fecha. |
| RN-05 | Reparto: las cubetas se atienden por prioridad hasta agotar el ingreso. Libre recibe el residual. Si los compromisos fijos superan el % de Fijos, Fijos toma el monto real y la app avisa en qué cubeta recortó. |
| RN-06 | Criterio único (FM-34): toda compra gasta la cubeta de su categoría el día que se hace, con cuenta o con tarjeta. Pagar la tarjeta es una transferencia: no gasta ninguna cubeta, salvo la parte del pago que cubre deuda sin presupuestar, que sí es gasto de Fijos (FM-47). Una compra a MSI y los gastos fijos cargados a la tarjeta gastan Fijos solos en su fecha (cargos automáticos). La tarjeta solo pide en Fijos la deuda que no salió del presupuesto (lo que se debía antes de usar la app, intereses y comisiones), hasta el pago elegido. |
| RN-07 | Fecha límite de pago = primer día de pago posterior al último corte. Saldo por pagar = cargos del periodo cerrado + mensualidades MSI − pagos desde el corte. |
| RN-08 | MSI: mensualidad = monto ÷ meses; el último mes absorbe los centavos. Se agenda desde el siguiente corte. |
| RN-09 | Plan "pagar todo": disponible por periodo = ingreso proyectado − compromisos fijos − aportación a metas − promedio de gasto variable de los últimos 3 periodos (o el % de Libre si no hay historial). Si el disponible cubre la deuda, se propone un solo pago; si no, se reparte la deuda en pagos iguales hasta liquidarla, respetando el pago mínimo. El usuario puede aceptar el plan, y cada pago se agenda como gasto fijo de la tarjeta. |
| RN-10 | Meta: aportación sugerida por periodo = (objetivo − ahorrado) ÷ periodos restantes hasta la fecha límite. |
| RN-11 | Retiro de meta: pide confirmación con el texto "Retirar de tu meta es bajo tu responsabilidad y retrasa tu objetivo". Después ofrece recalcular la aportación con RN-10 o mantenerla. |
| RN-12 | Cierre de periodo: el sobrante (Libre que quedó, menos lo que Fijos gastó de más, más lo que Fijos no necesita guardar) se pasa a Ahorro (y a la meta que elija el usuario) o se suma al Libre del siguiente periodo, según lo que el usuario responda. |
| RN-12b | Fijos acumulable (FM-34): lo que Fijos no usa en un periodo se guarda para el siguiente, hasta un pago completo de cada gasto fijo vigente; si Fijos gasta más de lo apartado, la diferencia sale de Libre. Se acumula desde el primer movimiento registrado. |
| RN-13 | Saldo de una cuenta = saldo inicial + ingresos − gastos − pagos de tarjeta + devoluciones etiquetados con esa cuenta. Un traspaso entre tus cuentas (FM-48) resta en la de origen y suma en la de destino: no es gasto ni ingreso y no toca cubetas, totales ni semáforo. |
| RN-14 | Devolución o reembolso: resta al gasto de su categoría en el periodo en que se registra. |
| RN-15 | Semáforo: 0 a 100 con pesos Ahorro 25, Libre 25, Fijos 20, Tarjetas 20, Flujo 10. Topes: pago de tarjeta vencido → máximo Rojo claro; gasto mayor al ingreso → máximo Naranja. Niveles: 85+ Verde oscuro, 70 a 84 Verde claro, 55 a 69 Amarillo, 40 a 54 Naranja, 25 a 39 Rojo claro, 0 a 24 Rojo oscuro. |
| RN-15a | Componentes del semáforo (cada uno de 0 a 1, multiplicado por su peso; `src/domain/health.ts`). **Ahorro:** aportado ÷ (asignado × avance del periodo), tope 1; si Ahorro está desactivado vale 0 (decidido por Jesús el 2026-12-08). **Libre:** 1 mientras el % usado no pase el % del periodo transcurrido; de ahí baja lineal hasta 0.5 al llegar a 100 % usado, y por cada punto arriba de 100 % resta otro tanto (mínimo 0); sin Libre asignado vale 0. **Fijos:** compromisos fijos ÷ ingreso contra el % de Fijos (si Fijos se capturó en pesos, su % equivalente; si está desactivado, 50 %); en la meta o abajo = 1, y baja lineal hasta 0 cuando llega a 100 % del ingreso. **Tarjetas:** promedio por tarjeta; vencida = 0, uso de línea hasta 30 % = 1 y baja lineal hasta 0 en 100 %; sin tarjetas = 1. **Flujo:** gasto ÷ ingreso del periodo; hasta 80 % = 1, 100 % o más = 0, lineal en medio. |

---

## 5. Requerimientos no funcionales

| ID | Tema | Requerimiento | Cómo se verifica |
|---|---|---|---|
| RNF-01 | Offline | Ninguna llamada de red. | Prueba en modo avión. |
| RNF-02 | Rendimiento | Dashboard visible en menos de 1.5 s con 5,000 movimientos. | Medición con datos sembrados. |
| RNF-03 | Exactitud | Montos en centavos. Cada regla RN tiene pruebas unitarias. | Jest en verde. |
| RNF-04 | Calidad por criticidad | Funciones con CC ≥ 15: 100% de ramas cubiertas. CC 10 a 14: 90%. CC 5 a 9: 80%. CC < 5: prueba de humo. Ninguna función nueva con CC > 15 sin justificar; si pasa, se divide. | Regla `complexity` de ESLint en CI y reporte de cobertura. |
| RNF-05 | Privacidad | Datos solo en el teléfono. Bloqueo opcional. | Revisión de permisos. |
| RNF-06 | Accesibilidad | Contraste AA, texto dinámico, etiquetas de lector de pantalla, semáforo con ícono y texto. | Revisión FM-23. |
| RNF-07 | Localización | Español de México, $1,234.56, dd/mm/aaaa. | Revisión visual. |
| RNF-08 | Datos | Migraciones versionadas, borrado suave, UUID. | Prueba de migración. |
| RNF-09 | Evolución | UI → estado → dominio y repositorios. El dominio no importa React ni SQLite. | Regla de imports en ESLint. |
| RNF-10 | Usabilidad | Capturar un gasto en 3 toques y menos de 10 s. | Prueba manual cronometrada. |

---

## 6. Modelo de datos (cambios contra el plan)

Se agregan al modelo del plan:
- `account`: id, name, type (cash, debit, bank, other), initial_balance_cents, icon, color.
- `transaction.account_id` y `transaction.is_refund`.
- `fixed_expense.frequency` (monthly, bimonthly, quarterly, semiannual, annual) y `fixed_expense.anchor_date`.
- `goal.initial_cents`; `transaction.type` admite `goal_withdrawal`.
- `period_close`: id, period_start, period_end, leftover_cents, destination (savings, free), goal_id.
- `payoff_plan`: id, card_id, created_at, total_cents, installments_json, status.
- `settings.budget_period` (weekly, semimonthly, monthly) y `settings.onboarding_done`.

---

## 7. Trazabilidad
Cada RF y RN aparece en al menos una historia de `BACKLOG.md`, y cada historia lista sus RF/RN. Una historia está terminada cuando cumple su Definición de Terminado (ver backlog).

## 8. Pendientes
- Confirmar S-03 (barra gamificada).
- Definir qué será premium (no bloquea v1).
- Fijos desactivado usa meta de 50 % en el semáforo (RN-15a): sin decidir, impacto menor.

## 9. Decisiones cerradas del motor (sprint de deuda técnica, 2026-12-10)
- Semana de lunes a domingo: RN-02a.
- Fórmulas de los componentes del semáforo: RN-15a, tal como están en el código.
- Ahorro desactivado vale 0 en el semáforo (no se reparten sus 25 puntos).
