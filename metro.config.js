const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);
// Migraciones de Drizzle (.sql) empaquetadas en la app.
config.resolver.sourceExts.push('sql');
// expo-sqlite en web usa un archivo .wasm (wa-sqlite).
config.resolver.assetExts.push('wasm');

// expo-sqlite en web necesita SharedArrayBuffer, que el navegador solo
// permite con estos encabezados en el servidor de desarrollo.
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = withNativeWind(config, { input: './src/global.css' });
