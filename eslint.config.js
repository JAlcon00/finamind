// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'drizzle/*', 'coverage/*'],
  },
  {
    // RNF-04: ninguna función nueva con CC > 15.
    rules: {
      complexity: ['error', { max: 15 }],
    },
  },
  {
    // RNF-09: el dominio es TypeScript puro; no conoce React, Expo ni SQLite.
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react-native', 'react-native-*', 'expo', 'expo-*', 'drizzle-orm', 'drizzle-orm/*', 'zustand', '@/data/*', '@/state/*', '@/app/*', '@/components/*'], message: 'El dominio no puede depender de UI, estado ni base de datos.' },
          ],
        },
      ],
    },
  },
]);
