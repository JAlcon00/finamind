# Publicar FinaMind (EAS, TestFlight y actualizaciones)

Guía para pasar de Expo Go a una app firmada en tu iPhone, TestFlight y App Store. Complementa `docs/INSTALAR-IPHONE.md` (instalación con Xcode y Apple ID gratis).

## 0. Qué cambió en el proyecto

| Archivo | Qué hace |
|---|---|
| `eas.json` | Perfiles de build: `development` (build de desarrollo para tu iPhone), `development-simulator`, `preview` (app de prueba sin Metro) y `production` (TestFlight y App Store). Cada uno publica actualizaciones en su propio canal. |
| `app.json` › `runtimeVersion` | Política `fingerprint`: una actualización OTA solo llega a builds con el mismo código nativo. Si agregas un paquete nativo, se necesita build nuevo. |
| `app.json` › `ios.config.usesNonExemptEncryption: false` | App Store Connect ya no pregunta por cifrado en cada build. FinaMind solo cifra datos guardados en el teléfono (SQLCipher y llavero), que es uso exento. Si un día agregas sincronización propia con cifrado, revisa esta respuesta. |
| `app.json` › `android.allowBackup: false` | La base no se va a los respaldos de Google ni sale por `adb backup`. |
| Plugin `expo-sqlite` con `useSQLCipher` | Compila SQLite con cifrado. No hace nada en Expo Go; la clave la pone el frente C. |
| `expo-screen-capture` | En Android bloquea capturas y la vista previa de apps recientes (FLAG_SECURE). |
| `expo-dev-client`, `expo-updates` | Build de desarrollo y actualizaciones OTA. |
| Número de build | Lo lleva EAS (`appVersionSource: remote`) y sube solo en `production`. La versión visible (`1.0.0`) se cambia a mano en `app.json`. |

Expo Go sigue funcionando igual para el día a día.

## 1. Cuentas que necesitas

| Para | Cuenta | Costo |
|---|---|---|
| Builds en la nube de EAS | Cuenta de Expo (expo.dev) | Gratis, con un límite de builds y de usuarios de actualizaciones al mes (ver expo.dev/pricing). |
| Instalar un build de EAS en tu iPhone, TestFlight y App Store | Apple Developer Program | 99 USD al año. |
| Instalar con Xcode desde tu Mac (sin TestFlight) | Apple ID gratis | Gratis, pero la firma dura 7 días. |
| Reportes de fallos | Sentry (plan Developer) | Gratis, con límite mensual de errores (ver sentry.io/pricing). |

Sin el Apple Developer Program, el build de desarrollo se hace en tu Mac con `npx expo run:ios --device` (paso 3B).

## 2. Una sola vez: enlazar el proyecto con EAS

En tu Mac, dentro de `~/Developer/finamind`:

```bash
git pull && npm ci
npx eas-cli@latest login            # tu cuenta de expo.dev
npx eas-cli@latest init             # crea el proyecto y escribe extra.eas.projectId en app.json
npx eas-cli@latest update:configure # escribe updates.url en app.json
```

Sube esos cambios de `app.json` en un PR (o pásamelos y los subo yo).

## 3. Build de desarrollo (reemplaza a Expo Go cuando haga falta)

Lo necesitas para probar SQLCipher, Sentry o cualquier paquete que Expo Go no trae.

### 3A. Con Apple Developer Program (en la nube)
```bash
npx eas-cli@latest device:create                          # registra tu iPhone (abre un enlace en el teléfono)
npx eas-cli@latest build --profile development --platform ios
```
Al terminar, abre el enlace del build en tu iPhone e instálalo. Luego `npx expo start` y abre el proyecto desde la app FinaMind (dev).

### 3B. Sin cuenta de pago (en tu Mac)
```bash
npx expo prebuild --platform ios --clean
npx expo run:ios --device
```
Igual que `docs/INSTALAR-IPHONE.md`, pero sin `--configuration Release`, para que se conecte a Metro.

### Simulador
`npx eas-cli@latest build --profile development-simulator --platform ios` no necesita cuenta de Apple.

## 4. TestFlight

```bash
npx eas-cli@latest build --profile production --platform ios
npx eas-cli@latest submit --platform ios --latest
```
La primera vez EAS pide entrar con tu Apple ID, crea los certificados y la app en App Store Connect. En unos 15 a 30 minutos aparece en TestFlight; instálala con la app TestFlight en tu iPhone.

**Importante:** la app de TestFlight es otra instalación. Tus datos de Expo Go o del build de Xcode no pasan solos: exporta un respaldo antes e impórtalo después.

## 5. Actualizaciones sin pasar por la App Store (OTA)

Para cambios solo de JavaScript (pantallas, textos, reglas del motor):
```bash
npx eas-cli@latest update --channel production --message "Arreglo del semáforo"
```
La app la descarga al abrir y la usa la siguiente vez que se abre. Si el cambio trae un paquete nativo nuevo, el `fingerprint` cambia y hace falta un build nuevo (paso 4).

Para probar antes: publica en `--channel preview` y usa un build `preview`.

## 5b. Reportes de fallos con Sentry

El código ya está en `src/services/telemetry.ts`: todo error que pasa por `reportError()` (arranque, migraciones, ErrorBoundary) y los cierres inesperados van a Sentry **solo si existe la variable `EXPO_PUBLIC_SENTRY_DSN`**. Sin ella no sale nada (así corre en Expo Go y en las pruebas).

Qué se manda y qué no:
- Se manda: el tipo de error, el mensaje limpio, dónde pasó (`where`), la pila, el modelo del teléfono y la versión.
- No se manda: usuario, migas de pan, capturas de pantalla, árbol de vistas ni rendimiento. Antes de enviar, `scrubEvent` cambia toda cantidad por `#` y todo texto entre comillas por `…`.

Para activarlo:
1. Crea una cuenta gratis en sentry.io y un proyecto de tipo **React Native**. Copia el DSN.
2. Guárdalo en EAS para los builds de prueba y producción:
   ```bash
   npx eas-cli@latest env:create --name EXPO_PUBLIC_SENTRY_DSN --value "<tu DSN>" --environment preview --environment production --visibility plaintext
   ```
3. Para probar en tu Mac, crea `.env.local` con `EXPO_PUBLIC_SENTRY_DSN=<tu DSN>` (ya está en `.gitignore`).
4. Haz un build `preview`, provoca un error y revisa que llegue a Sentry sin montos.

Pilas legibles (opcional, después): agregar el plugin `@sentry/react-native` en `app.json` y `getSentryExpoConfig` en `metro.config.js`, y guardar `SENTRY_AUTH_TOKEN` como secreto en EAS. Sin el token el build falla al subir los mapas, por eso no está activado todavía.

## 6. App Store

1. **Aviso de privacidad:** `docs/PRIVACIDAD.md`. App Store pide una URL pública. Como el repositorio es público, sirve el enlace de GitHub: `https://github.com/JAlcon00/finamind/blob/main/docs/PRIVACIDAD.md`. Llena el correo de contacto, el nombre del responsable y el domicilio antes de publicar. Los Términos están en `docs/TERMINOS.md` (mismo correo). Los dos se muestran dentro de la app tal cual (Ajustes › Legal): si cambias alguno, actualiza su fecha y `LEGAL_VERSION` en `src/features/legal/documents.ts` para que la app pida aceptarlos otra vez.
2. **Privacidad de la app (App Store Connect › App Privacy):**
   - ¿Recopilas datos? **Sí**, solo por Sentry.
   - Tipo: **Diagnósticos › Datos de fallos** (y Datos de rendimiento si se activa).
   - Ligados a tu identidad: **No**. Rastreo: **No**. Uso: **Funcionalidad de la app**.
   - Datos financieros: **No se recopilan** (se quedan en el teléfono).
3. **Cifrado:** ya resuelto en `app.json` (exento).
4. **Ícono:** falta el ícono propio (`assets/expo.icon` y `assets/images/icon.png` siguen siendo los de la plantilla).
5. **Capturas:** 6.9" (iPhone 16/17 Pro Max) obligatorias.
6. **Categoría:** Finanzas. **Clasificación:** 4+.

## 7. Antes de cada versión

- [ ] `npm run check` limpio.
- [ ] `npx expo-doctor` sin errores (necesita internet; corre en tu Mac).
- [ ] Probar en un build `preview`: abrir con una base vieja (que migre), bloqueo, respaldo e importación.
- [ ] Subir `version` en `app.json` si es versión nueva para la tienda.
- [ ] Notas de la versión en español sencillo.

## 8. Si un usuario pierde datos

1. Si la app no abre por una migración: la pantalla de error ofrece "Exportar respaldo" y existe una copia de `finamind.db` previa a migrar (frente C).
2. Si borró la app: los datos se perdieron, salvo que tenga un respaldo exportado. Por eso la app recuerda exportar.
3. Revisa en Sentry el error de ese día (sin datos financieros) para reproducirlo.
4. Arregla, publica OTA (paso 5) si es solo JavaScript.

## 9. Avisos de seguridad de dependencias

`npm audit` marca avisos moderados en `minimatch`, `glob`, `esbuild` y `jest`. Todos son herramientas de compilación y pruebas (`@expo/fingerprint`, `drizzle-kit`, `jest`): no van dentro de la app. No usar `npm audit fix --force`: baja Expo a una versión vieja. Se resuelven solos al actualizar Expo y Jest.
