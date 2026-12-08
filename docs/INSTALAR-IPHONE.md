# Instalar FinaMind en tu iPhone (FM-24)

Guía para compilar FinaMind en tu Mac e instalarla en tu iPhone como app propia, sin Expo Go y sin internet en el teléfono.

## 1. Lo que necesitas (una sola vez)

1. **Xcode** desde la App Store. Ábrelo una vez y acepta instalar los componentes extra.
2. **Herramientas de línea de comandos:** `xcode-select --install`.
3. **Node 20 o más reciente** (`node -v`) y **CocoaPods** (`brew install cocoapods`).
4. **Tu Apple ID en Xcode:** Xcode → Settings → Accounts → `+` → Apple ID. Con un Apple ID gratis se crea un equipo "Personal Team".
5. **Modo desarrollador en el iPhone:** conéctalo por cable a la Mac, confía en la computadora y luego en el iPhone ve a Configuración → Privacidad y seguridad → Modo desarrollador → activar (el iPhone se reinicia).

## 2. Preparar el proyecto

```bash
cd ~/Developer/finamind      # fuera de iCloud Drive
git pull
npm ci
npx expo prebuild --platform ios --clean
```

`prebuild` genera la carpeta `ios/` con el proyecto de Xcode (no se sube a git; puedes regenerarla cuando quieras).

## 3. Compilar e instalar

Con el iPhone conectado y desbloqueado:

```bash
npx expo run:ios --device --configuration Release
```

1. Elige tu iPhone en la lista.
2. Si pide un equipo de firma, abre `ios/FinaMind.xcworkspace` en Xcode → target **FinaMind** → **Signing & Capabilities** → marca *Automatically manage signing* y elige tu *Personal Team*. Si el bundle `com.jalcon00.finamind` choca, cámbialo por uno tuyo (por ejemplo `com.tunombre.finamind`) en `app.json` y vuelve a correr `prebuild`.
3. La primera vez, en el iPhone ve a Configuración → General → VPN y administración de dispositivos → tu Apple ID → **Confiar**.

`--configuration Release` empaqueta el JavaScript dentro de la app, así que funciona sin la Mac y **en modo avión**.

## 4. Comprobar (criterio de aceptación)

1. Desconecta el cable y activa el modo avión.
2. Abre FinaMind: debe arrancar, pedir Face ID si activaste el bloqueo y mostrar tus datos.
3. Captura un gasto y ciérrala; al abrirla de nuevo debe seguir ahí.

## 5. Cosas a saber

- **Con Apple ID gratis la firma dura 7 días.** Después la app deja de abrir; vuelve a correr el paso 3 (tus datos se conservan porque se reinstala encima). Con el Apple Developer Program (99 USD al año) dura un año y puedes usar TestFlight.
- **Tus datos viven en la app instalada**, no en Expo Go: lo que capturaste en Expo Go no pasa solo. Usa Ajustes → Exportar respaldo en Expo Go y luego Importar respaldo en la app instalada.
- **No borres la app** para reinstalar: eso borra la base de datos. Exporta un respaldo antes si lo vas a hacer.
- Si algo falla al compilar: `rm -rf ios node_modules && npm ci && npx expo prebuild -p ios --clean` y vuelve a intentar.
