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

## Flujos E2E con Maestro

Los flujos están en `.maestro/`: `onboarding.yaml`, `captura.yaml` y `pago-tarjeta.yaml` (en ese orden; los dos últimos usan los datos que crea el onboarding).

1. Instala Maestro en tu Mac: `curl -fsSL "https://get.maestro.mobile.dev" | bash`.
2. Compila la app para el simulador: `npx expo run:ios --configuration Release` (sin `--device`).
3. Corre: `maestro test .maestro`.

`onboarding.yaml` borra los datos de la app (`clearState`), así que úsalo solo en el simulador.
