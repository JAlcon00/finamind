/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.test.ts?(x)', '**/*.test.ts?(x)'],
  collectCoverageFrom: ['src/domain/**/*.ts', '!src/domain/__tests__/**', '!src/domain/index.ts', '!src/domain/types.ts'],
  // RNF-04: el motor contiene funciones de criticidad alta y crítica.
  coverageThreshold: {
    './src/domain/': { branches: 100, functions: 100, lines: 100, statements: 100 },
  },
};
