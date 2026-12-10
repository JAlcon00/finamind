import { bucketPct, bucketsDemand, bucketTargetCents, cardPaymentsDue, computeBudget, fixedCommitments, withBucketAmount, withBucketPct } from '../budget';
import { periodOf, thisPeriod } from '../period';
import { bucketLabel } from '../defaults';
import type { FinanceState } from '../types';
import { MONTHLY, inc, stateWith } from './helpers';

const MARCH = periodOf('2026-03-01', MONTHLY);

function base(amountCents = 3000000): FinanceState {
  return stateWith({ incomes: [inc({ amountCents })] });
}

describe('FM-05 reparto por prioridades (RN-05)', () => {
  it('Libre es el residual', () => {
    const b = computeBudget(base(1000000), MARCH, '2026-03-05');
    expect(b.buckets.map((x) => x.allocatedCents)).toEqual([500000, 200000]);
    expect(b.free.allocatedCents).toBe(300000);
    expect(b.free.pct).toBe(30);
    expect(b.warnings).toEqual([]);
  });
  it('$30,000 con compromisos de $18,000: Fijos $18,000, Ahorro $6,000, Libre $6,000 y aviso de recorte', () => {
    const s = base();
    s.fixedExpenses = [{ id: 'f', name: 'Renta', amountCents: 1800000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-01-01' }];
    const b = computeBudget(s, MARCH, '2026-03-05');
    expect(b.fixedCommitmentsCents).toBe(1800000);
    expect(b.buckets.map((x) => [x.key, x.allocatedCents])).toEqual([
      ['fixed', 1800000],
      ['savings', 600000],
    ]);
    expect(b.free.allocatedCents).toBe(600000);
    expect(b.warnings).toHaveLength(1);
    expect(b.warnings[0]).toContain('Lo tomé de: Para gastar');
  });
  it('si fijos se comen todo, Ahorro queda corto y se avisa', () => {
    const s = base(1000000);
    s.fixedExpenses = [{ id: 'f', name: 'Renta', amountCents: 900000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-01-01' }];
    const b = computeBudget(s, MARCH, '2026-03-05');
    expect(b.buckets[1]).toMatchObject({ key: 'savings', allocatedCents: 100000, shortfallCents: 100000 });
    expect(b.free.allocatedCents).toBe(0);
    expect(b.warnings[0]).toContain('Lo tomé de: Ahorro');
    expect(b.warnings[1]).toContain('A “Ahorro” le faltan $1,000.00');
  });
  it('con Ahorro en prioridad 1, el ahorro se protege', () => {
    const s = base(1000000);
    s.budget.buckets = s.budget.buckets.map((b) => ({ ...b, priority: b.key === 'savings' ? 1 : 2 }));
    s.fixedExpenses = [{ id: 'f', name: 'Renta', amountCents: 900000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-01-01' }];
    const b = computeBudget(s, MARCH, '2026-03-05');
    expect(b.buckets[0]).toMatchObject({ key: 'savings', allocatedCents: 200000 });
    expect(b.buckets[1]).toMatchObject({ key: 'fixed', allocatedCents: 800000, shortfallCents: 100000 });
  });
  it('si Fijos no cubre compromisos, se queda en su % y lo avisa', () => {
    const s = base(1000000);
    s.budget.fixedCoversCommitments = false;
    s.fixedExpenses = [{ id: 'f', name: 'Renta', amountCents: 600000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-01-01' }];
    const b = computeBudget(s, MARCH, '2026-03-05');
    expect(b.buckets[0].allocatedCents).toBe(500000);
    expect(b.warnings[0]).toContain('no alcanza para pagarlos');
  });
  it('al desactivar Ahorro, su % pasa a Libre', () => {
    const s = base(1000000);
    s.budget.buckets = s.budget.buckets.map((b) => (b.key === 'savings' ? { ...b, enabled: false } : b));
    const b = computeBudget(s, MARCH, '2026-03-05');
    expect(b.buckets.map((x) => x.key)).toEqual(['fixed']);
    expect(b.free.allocatedCents).toBe(500000);
  });
  it('avisa si los porcentajes suman más de 100% y soporta cubetas extra', () => {
    const s = base(1000000);
    s.budget.buckets.push({ key: 'deudas', label: 'Deudas', pct: 40, priority: 3, enabled: true });
    const b = computeBudget(s, MARCH, '2026-03-05');
    expect(b.warnings[0]).toContain('más de 100%');
    expect(b.buckets[2]).toMatchObject({ key: 'deudas', allocatedCents: 300000, shortfallCents: 100000, spentCents: 0 });
  });
  it('apartados en pesos mayores al ingreso (medio mes anotado): reparte hasta donde alcanza sin romperse', () => {
    const s = base(1000000);
    s.budget.buckets = s.budget.buckets.map((b) => (b.key === 'fixed' ? { ...b, amountCents: 1200000 } : b));
    const b = computeBudget(s, MARCH, '2026-03-05');
    expect(bucketsDemand(s.budget.buckets, 1000000)).toMatchObject({ over: true, pct: 140 });
    expect(b.buckets.map((x) => [x.key, x.allocatedCents, x.shortfallCents])).toEqual([
      ['fixed', 1000000, 200000],
      ['savings', 0, 200000],
    ]);
    expect(b.free.allocatedCents).toBe(0);
    expect(b.freeAvailableCents).toBe(0);
    expect(b.warnings[0]).toContain('140%');
    // Al anotar la otra quincena el reparto se acomoda solo.
    s.incomes.push(inc({ id: 'q2', amountCents: 1000000 }));
    const full = computeBudget(s, MARCH, '2026-03-05');
    expect(full.buckets.map((x) => x.shortfallCents)).toEqual([0, 0]);
    expect(full.free.allocatedCents).toBe(400000);
  });
  it('si gastas más de lo que quedó para gastar, el saldo puede ser negativo sin errores', () => {
    const s = base(1000000);
    s.budget.buckets = s.budget.buckets.map((b) => (b.key === 'fixed' ? { ...b, amountCents: 1200000 } : b));
    s.transactions = [{ id: '1', date: '2026-03-02', type: 'expense', amountCents: 50000, categoryId: 'comida' }];
    const b = computeBudget(s, MARCH, '2026-03-05');
    expect(b.freeAvailableCents).toBe(-50000);
    expect(Number.isFinite(b.free.pct)).toBe(true);
  });
  it('sin cubeta de Fijos no hay aviso de compromisos', () => {
    const s = base(1000000);
    s.budget.buckets = s.budget.buckets.filter((b) => b.key !== 'fixed');
    s.fixedExpenses = [{ id: 'f', name: 'Renta', amountCents: 900000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-01-01' }];
    expect(computeBudget(s, MARCH, '2026-03-05').warnings).toEqual([]);
  });
  it('sin ingreso no hay Libre', () => {
    const b = computeBudget(stateWith(), MARCH, '2026-03-05');
    expect(b.free).toMatchObject({ allocatedCents: 0, pct: 0 });
  });
  it('RN-06 (FM-34): la compra con tarjeta gasta su cubeta al comprar; el pago de tarjeta es transferencia', () => {
    const s = base(1000000);
    s.transactions = [
      { id: '1', date: '2026-03-02', type: 'expense', amountCents: 70000, categoryId: 'comida', cardId: 'c' },
      { id: '2', date: '2026-03-03', type: 'expense', amountCents: 30000, categoryId: 'comida' },
      { id: '3', date: '2026-03-04', type: 'card_payment', amountCents: 100000, cardId: 'c' },
      { id: '4', date: '2026-03-04', type: 'expense', amountCents: 350000, categoryId: 'vivienda' },
      { id: '5', date: '2026-03-04', type: 'saving', amountCents: 50000, goalId: 'g' },
    ];
    const b = computeBudget(s, MARCH, '2026-03-05');
    expect(b.free.spentCents).toBe(100000);
    expect(b.buckets[0].spentCents).toBe(350000);
    expect(b.buckets[1].spentCents).toBe(50000);
  });
  it('compromisos incluyen el saldo de tarjetas que vencen en el periodo', () => {
    const s = base(1000000);
    s.cards = [{ id: 'c', name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 1000000, statementBalanceCents: 250000 }];
    const dec = periodOf('2026-12-01', MONTHLY);
    expect(cardPaymentsDue(s, dec, '2026-12-01')).toBe(250000);
    expect(cardPaymentsDue(s, MARCH, '2026-12-01')).toBe(0);
    expect(fixedCommitments(s, dec, '2026-12-01')).toBe(250000);
  });
});

describe('Fijos capturado en pesos', () => {
  const renta = { id: 'f', name: 'Renta', amountCents: 1200000, categoryId: 'vivienda', frequency: 'monthly' as const, anchorDate: '2026-01-01' };
  const withFixedAmount = (s: FinanceState, amountCents: number) => {
    s.budget.buckets = s.budget.buckets.map((b) => (b.key === 'fixed' ? { ...b, amountCents } : b));
    return s;
  };

  it('Fijos pide su monto y muestra el % equivalente; Libre recibe el resto', () => {
    const b = computeBudget(withFixedAmount(base(), 1200000), MARCH, '2026-03-05');
    expect(b.buckets[0]).toMatchObject({ key: 'fixed', targetCents: 1200000, allocatedCents: 1200000, pct: 40 });
    expect(b.free.allocatedCents).toBe(3000000 - 1200000 - 600000);
    expect(b.warnings).toEqual([]);
  });
  it('si los fijos reales superan lo asignado en pesos, avisa con el monto', () => {
    const s = withFixedAmount(base(), 1000000);
    s.fixedExpenses = [renta];
    const b = computeBudget(s, MARCH, '2026-03-05');
    expect(b.buckets[0].allocatedCents).toBe(1200000);
    expect(b.warnings[0]).toBe('Tus pagos fijos ($12,000.00) son más que lo que apartaste para ellos ($10,000.00). Lo tomé de: Para gastar.');
  });
  it('si las cubetas piden más que el ingreso, lo avisa en %', () => {
    const b = computeBudget(withFixedAmount(base(1000000), 900000), MARCH, '2026-03-05');
    expect(b.warnings[0]).toBe('Tus apartados piden 110% de lo que ganas este mes.');
  });
});

describe('helpers de cubetas en pesos o %', () => {
  const fixed = { key: 'fixed', label: 'Fijos', pct: 50, priority: 1, enabled: true };
  it('target y % por monto o por porcentaje', () => {
    expect(bucketTargetCents(fixed, 1000000)).toBe(500000);
    expect(bucketTargetCents({ ...fixed, amountCents: 300000 }, 1000000)).toBe(300000);
    expect(bucketPct(fixed, 0)).toBe(50);
    expect(bucketPct({ ...fixed, amountCents: 300000 }, 1000000)).toBe(30);
    expect(bucketPct({ ...fixed, amountCents: 300000 }, 0)).toBe(0);
  });
  it('demanda total: por % o por pesos, ignorando cubetas apagadas', () => {
    const savings = { key: 'savings', label: 'Ahorro', pct: 60, priority: 2, enabled: true };
    expect(bucketsDemand([fixed, savings], 1000000)).toEqual({ pct: 110, over: true });
    expect(bucketsDemand([fixed, { ...savings, enabled: false }], 1000000)).toEqual({ pct: 50, over: false });
    expect(bucketsDemand([{ ...fixed, amountCents: 400000 }, savings], 1000000)).toEqual({ pct: 100, over: false });
  });
  it('cambiar entre pesos y %', () => {
    expect(withBucketAmount(fixed, 333300, 1000000)).toEqual({ ...fixed, amountCents: 333300, pct: 33 });
    expect(withBucketAmount(fixed, 2000000, 1000000).pct).toBe(100);
    expect(withBucketAmount(fixed, -5, 0)).toEqual({ ...fixed, amountCents: 0, pct: 50 });
    expect(withBucketPct({ ...fixed, amountCents: 1 }, 40)).toEqual({ ...fixed, pct: 40 });
  });
});

describe('FM-37 lenguaje sencillo', () => {
  it('Fijos guardado con el nombre viejo se muestra como "Pagos fijos"; los demás no cambian', () => {
    expect(bucketLabel('fixed', 'Fijos')).toBe('Pagos fijos');
    expect(bucketLabel('fixed', 'Renta y servicios')).toBe('Renta y servicios');
    expect(bucketLabel('savings', 'Fijos')).toBe('Fijos');
  });
  it('el periodo se dice con palabras de todos los días', () => {
    expect([thisPeriod('weekly'), thisPeriod('semimonthly'), thisPeriod('monthly')]).toEqual(['esta semana', 'esta quincena', 'este mes']);
  });
});
