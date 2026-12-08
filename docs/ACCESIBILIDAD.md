# Accesibilidad y pruebas E2E (FM-23)

## Revisión de VoiceOver

| Control | Cómo se lee |
|---|---|
| Botón + del dashboard | "Capturar movimiento, botón" |
| Segmentos y chips (tipo, categoría, tema) | Radio con estado seleccionado |
| Campos de monto | Etiqueta propia ("Monto de cada pago", "Saldo actual", "Límite de crédito"…) |
| Selectores de % y días | Un solo control ajustable con nombre y valor ("Día de corte, 15"); desliza arriba/abajo para cambiarlo |
| Fechas | "Fecha 8 dic 2026, botón" |
| Cuentas y tarjetas del dashboard | Botón con nombre y saldo |
| Gráficas (dona, tendencia, cubetas) | Resumen en texto de lo que muestran |
| Bloqueo | Teclas del código con su dígito, "Borrar" y "Usar Face ID"; avisa el error y la espera |
| Reordenar dashboard | "Subir/Bajar <tarjeta>" y "Mostrar <tarjeta>" (no depende de mantener presionado) |

Para revisar a mano: Configuración → Accesibilidad → VoiceOver, y recorre Onboarding, Capturar, Tarjeta y Ajustes deslizando a la derecha. También prueba Texto más grande al máximo.

## Contraste y áreas táctiles (FM-25)

| Elemento | Antes | Ahora |
|---|---|---|
| Azul de marca (links, botón principal) | #208AEF, 3.5:1 | #0B6BCB, 5.3:1; texto azul en oscuro usa #4BA3F5 (6.4:1) |
| Verde y ámbar de estado en modo claro | green-600 3.3:1, amber-600 3.2:1 | green-700 y amber-700, 5.0:1 |
| Rojo en modo oscuro | red-600 3.5:1 | red-400, 6.2:1 |
| Ícono del semáforo en niveles claros | Blanco, 1.5–2.8:1 | Oscuro, 6.5–11.7:1 |
| Chips, segmentos, links y "Quitar" | 20–36 pt de alto | 44 pt mínimo |

Además: todos los campos de texto tienen etiqueta visible y nombre para VoiceOver, los títulos son encabezados (rotor), guardar/borrar/aportar se anuncian, eliminar una cuenta pide confirmación y un guardado que falla muestra un aviso.

## Flujos E2E con Maestro

Los flujos están en `.maestro/`: `onboarding.yaml`, `captura.yaml` y `pago-tarjeta.yaml` (en ese orden; los dos últimos usan los datos que crea el onboarding).

1. Instala Maestro en tu Mac: `curl -fsSL "https://get.maestro.mobile.dev" | bash`.
2. Compila la app para el simulador: `npx expo run:ios --configuration Release` (sin `--device`).
3. Corre: `maestro test .maestro`.

`onboarding.yaml` borra los datos de la app (`clearState`), así que úsalo solo en el simulador.
