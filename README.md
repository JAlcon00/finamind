# FinaMind

App de finanzas personales para iPhone (y Android), 100% local y en pesos mexicanos.
Reparte tu ingreso en cubetas con prioridad, sigue tus tarjetas y metas y te muestra un semáforo financiero de 6 niveles.

- Requerimientos: [`docs/SRS.md`](docs/SRS.md)
- Backlog priorizado: [`docs/BACKLOG.md`](docs/BACKLOG.md)

## Stack

Expo SDK 58 · React Native · TypeScript estricto · Expo Router (pestañas nativas) · SQLite con Drizzle · Zustand · NativeWind v4 · Jest.

## Probar en tu iPhone con Expo Go

Requisitos en la Mac: Node 20 o superior. En el iPhone: la app **Expo Go** de la App Store (versión para SDK 58).

```bash
git clone https://github.com/JAlcon00/finamind.git
cd finamind
npm install
npm start
```

Escanea el código QR con la cámara del iPhone (Mac y iPhone en la misma red Wi-Fi). Si tu red no deja conectar, usa `npx expo start --tunnel`.

Mientras no exista el onboarding, la pantalla de Inicio muestra **datos de ejemplo** calculados por el motor real.

Para instalarla como app propia (sin Expo Go, funciona en modo avión) sigue [docs/INSTALAR-IPHONE.md](docs/INSTALAR-IPHONE.md).

Accesibilidad y pruebas E2E con Maestro: [docs/ACCESIBILIDAD.md](docs/ACCESIBILIDAD.md).

## Comandos

| Comando | Qué hace |
|---|---|
| `npm start` | Arranca Metro para Expo Go |
| `npm test` | Pruebas del motor |
| `npm run test:coverage` | Pruebas con cobertura (el motor exige 100%) |
| `npm run typecheck` | TypeScript sin errores |
| `npm run lint` | ESLint, con la regla `complexity` (máx. 15) |
| `npm run check` | Las tres anteriores juntas |
| `npm run db:generate` | Genera una migración después de cambiar `src/data/schema.ts` |

## Arquitectura (monolito modular)

```
src/
  domain/   Motor de cálculo en TypeScript puro. Sin React, Expo ni SQLite (ESLint lo impide).
  data/     SQLite + Drizzle: esquema, migraciones, semilla y repositorios.
  state/    Stores de Zustand (estado en memoria y preferencias).
  components/, theme/   UI compartida.
  app/      Pantallas (Expo Router).
drizzle/    Migraciones SQL generadas por drizzle-kit.
docs/       SRS y backlog.
```

Flujo: pantalla → store → repositorio (SQLite) y pantalla → dominio (cálculos). Cuando llegue la nube, se agrega en `data/` sin tocar el dominio.

### Reglas del dominio

- Montos en **centavos enteros** (`amountCents`). `formatMXN(123456)` → `$1,234.56`.
- Fechas `YYYY-MM-DD` locales.
- Cada regla de negocio (RN-01 a RN-15) tiene pruebas en `src/domain/__tests__/`.
