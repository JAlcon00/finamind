// P6: mide loadState con 3 años de datos simulados. No corre con `npm test`. Para lanzarlo:
//   npx jest --testMatch '<rootDir>/test-utils/*.bench.ts'
// Sin JIT se parece más a Hermes en el iPhone:
//   node --jitless node_modules/jest/bin/jest.js --testMatch '<rootDir>/test-utils/*.bench.ts'
// BENCH_PER_DAY cambia cuántos movimientos hay por día (10 por omisión). BENCH_MAX_MS es el límite de la mediana (100 ms).
import { performance } from 'node:perf_hooks';

import { createFinanceRepository } from '@/data/repositories/finance-repository';

import { openMemoryDb } from './memory-db';

jest.mock('expo-crypto', () => ({ randomUUID: () => crypto.randomUUID() }));

const PER_DAY = Number(process.env.BENCH_PER_DAY ?? 10);
const DAYS = 365 * 3;
const MAX_MS = Number(process.env.BENCH_MAX_MS ?? 100);

it(`loadState con ${DAYS} días y ${PER_DAY} movimientos por día`, async () => {
  const { db, raw, close } = await openMemoryDb();
  const cats = ['comida', 'transporte', 'restaurantes', 'entretenimiento', 'salud', 'ropa', 'otros'];
  const insert = raw.prepare(`insert into transactions (id, date, type, amount_cents, category_id, description, is_refund) values (?, ?, 'expense', ?, ?, ?, 0)`);
  raw.exec('begin');
  const start = Date.UTC(2024, 0, 1);
  for (let d = 0; d < DAYS; d++) {
    const date = new Date(start + d * 86400000).toISOString().slice(0, 10);
    for (let i = 0; i < PER_DAY; i++) insert.run(`${d}-${i}`, date, 1000 + ((d * 7 + i * 13) % 90000), cats[(d + i) % cats.length], 'Compra de prueba');
  }
  raw.exec('commit');

  const repo = createFinanceRepository(db);
  await repo.loadState(); // calentar
  const runs: number[] = [];
  for (let i = 0; i < 10; i++) {
    const t0 = performance.now();
    const st = await repo.loadState();
    runs.push(performance.now() - t0);
    expect(st.transactions).toHaveLength(DAYS * PER_DAY);
  }
  runs.sort((a, b) => a - b);
  console.log(`movimientos=${DAYS * PER_DAY} mediana=${runs[5].toFixed(1)} ms p90=${runs[8].toFixed(1)} ms min=${runs[0].toFixed(1)} ms`);
  close();
  expect(runs[5]).toBeLessThan(MAX_MS);
});
