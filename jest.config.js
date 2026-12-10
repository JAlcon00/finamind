/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.test.ts?(x)', '**/*.test.ts?(x)'],
  collectCoverageFrom: [
    'src/domain/**/*.ts',
    '!src/domain/__tests__/**',
    '!src/domain/index.ts',
    '!src/domain/types.ts',
    // P5: el repositorio se prueba contra SQLite en memoria (test-utils/memory-db.ts).
    'src/data/repositories/**/*.ts',
    'src/data/mappers.ts',
    '!src/data/**/__tests__/**',
  ],
  coverageThreshold: {
    // RNF-04: el motor contiene funciones de criticidad alta y crítica.
    './src/domain/': { branches: 100, functions: 100, lines: 100, statements: 100 },
    './src/data/repositories/': { branches: 90, functions: 100, lines: 100, statements: 100 },
  },
};
