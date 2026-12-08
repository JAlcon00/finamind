# Accesibilidad y pruebas E2E (FM-23)

## Revisión de VoiceOver

| Control                                    | Cómo se lee                                                                                                                               |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Botón + del dashboard                      | "Capturar movimiento, botón"                                                                                                              |
| Segmentos y chips (tipo, categoría, tema)  | Radio con estado seleccionado                                                                                                             |
| Campos de monto                            | Etiqueta propia ("Monto de cada pago", "Saldo actual", "Límite de crédito"…)                                                              |
| Selectores de % y días                     | Un solo control ajustable con nombre y valor ("Día de corte, 15"); desliza arriba/abajo para cambiarlo                                    |
| Fechas                                     | "Fecha 8 dic 2026, botón"                                                                                                                 |
| Cuentas y tarjetas del dashboard           | Botón con nombre y saldo                                                                                                                  |
| Gráficas (dona, tendencia, cubetas)        | Resumen en texto de lo que muestran                                                                                                       |
| Bloqueo                                    | Teclas del código con su dígito, "Borrar" y "Usar Face ID"; avisa el error y la espera                                                    |
| Reordenar (dashboard, cubetas, categorías) | Control "Reordenar <nombre>, posición 2 de 8, ajustable": desliza arriba/abajo o usa las acciones Subir y Bajar (no depende de arrastrar) |
| Mostrar u ocultar tarjeta del dashboard    | "Mostrar <tarjeta>, interruptor"                                                                                                          |
| Borrar movimiento                          | Acción "Borrar" en la fila (rotor de acciones); el aviso "Movimiento borrado. Puedes deshacer." se anuncia                                |

Para revisar a mano: Configuración → Accesibilidad → VoiceOver, y recorre Onboarding, Capturar, Tarjeta y Ajustes deslizando a la derecha. También prueba Texto más grande al máximo.

## Contraste y áreas táctiles (FM-25)

| Elemento                              | Antes                            | Ahora                                                                            |
| ------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------- |
| Marca (links, botón principal)        | #208AEF, 3.5:1                   | FM-26: esmeralda #064E3B, 9.7:1; en oscuro #34D399, 8.9:1 (texto #022C22 encima) |
| Verde y ámbar de estado en modo claro | green-600 3.3:1, amber-600 3.2:1 | green-700 y amber-700, 5.0:1                                                     |
| Rojo en modo oscuro                   | red-600 3.5:1                    | red-400, 6.2:1                                                                   |
| Ícono del semáforo en niveles claros  | Blanco, 1.5–2.8:1                | Anillo e ícono con tonos propios por modo, 3.4:1 mínimo (FM-27, ver DISENO.md)   |
| Chips, segmentos, links y "Quitar"    | 20–36 pt de alto                 | 44 pt mínimo                                                                     |

Además: todos los campos de texto tienen etiqueta visible y nombre para VoiceOver, los títulos son encabezados (rotor), guardar/borrar/aportar se anuncian, eliminar una cuenta pide confirmación y un guardado que falla muestra un aviso.

## Flujos E2E con Maestro

Los flujos están en `.maestro/`: `onboarding.yaml`, `captura.yaml` y `pago-tarjeta.yaml` (en ese orden; los dos últimos usan los datos que crea el onboarding).

1. Instala Maestro en tu Mac: `curl -fsSL "https://get.maestro.mobile.dev" | bash`.
2. Compila la app para el simulador: `npx expo run:ios --configuration Release` (sin `--device`).
3. Corre: `maestro test .maestro`.

`onboarding.yaml` borra los datos de la app (`clearState`), así que úsalo solo en el simulador.
