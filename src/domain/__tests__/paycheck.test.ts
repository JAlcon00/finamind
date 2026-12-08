import { currentPaycheck, paycheckNotes, dueBeforeNextPay, lastPaydayOn, nextPaydayAfter, paycheckPlan, paydaysInRange } from '../paycheck';
import type { CreditCard, FinanceState, FixedExpense, Transaction } from '../types';
import { inc, MONTHLY, stateWith, WEEKLY } from './helpers';

/** FM-38: sueldo semanal de $2,092.80 los viernes, semana de lunes a domingo, renta de $3,500 el día 30. */
const renta: FixedExpense = { id: 'renta', name: 'Renta', amountCents: 350000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-11-30' };
const sueldo = inc({ amountCents: 209280, frequency: 'weekly', startDate: '2026-11-06' });
const tx = (p: Partial<Transaction> & Pick<Transaction, 'id' | 'date'>): Transaction => ({ type: 'expense', amountCents: 10000, categoryId: 'comida', ...p });
const start = tx({ id: 's', date: '2026-12-01', amountCents: 0 });
const base = (p: Partial<FinanceState> = {}): FinanceState => stateWith({ settings: WEEKLY, incomes: [sueldo], fixedExpenses: [renta], ...p });
const amounts = (plan: ReturnType<typeof paycheckPlan>) => plan?.shares.map((s) => [s.label, s.amountCents]);

describe('FM-38 días de pago', () => {
  it('junta los ingresos que caen el mismo día y encuentra el último y el siguiente', () => {
    const s = base({ incomes: [sueldo, inc({ id: 'v', name: 'Vales', amountCents: 50000, frequency: 'weekly', startDate: '2026-11-06' })] });
    expect(paydaysInRange(s, { start: '2026-12-01', end: '2026-12-07' })).toEqual([{ date: '2026-12-04', names: ['Sueldo', 'Vales'], amountCents: 259280 }]);
    expect(lastPaydayOn(s, '2026-12-09')?.date).toBe('2026-12-04');
    expect(lastPaydayOn(s, '2026-12-04')?.date).toBe('2026-12-04');
    expect(nextPaydayAfter(s, '2026-12-04')?.date).toBe('2026-12-11');
    expect(lastPaydayOn(base({ incomes: [] }), '2026-12-09')).toBeNull();
    expect(nextPaydayAfter(base({ incomes: [] }), '2026-12-09')).toBeNull();
  });
});

describe('FM-38 reparto de cada pago', () => {
  it('reparte el pago con los mismos % del presupuesto y lo que sobra es para gastar', () => {
    const plan = paycheckPlan(base({ transactions: [start] }), '2026-12-04', '2026-12-05');
    // 50% pagos fijos, 20% ahorro y el resto para gastar; suman el pago exacto.
    expect(amounts(plan)).toEqual([
      ['Pagos fijos', 104640],
      ['Ahorro', 41856],
      ['Para gastar', 62784],
    ]);
    expect(plan).toMatchObject({ until: '2026-12-10', next: { date: '2026-12-11' }, due: [], dueCents: 0, raisedCents: 0, shortCents: 0 });
  });

  it('con presupuesto mensual y sueldo semanal, cada pago lleva su parte del mes', () => {
    const s = base({ settings: MONTHLY, fixedExpenses: [] });
    const plan = paycheckPlan(s, '2026-12-04', '2026-12-04');
    // Ingreso del mes = $2,092.80 × 52 ÷ 12 = $9,068.80; cada pago se reparte en la misma proporción.
    expect(amounts(plan)).toEqual([
      ['Pagos fijos', 104640],
      ['Ahorro', 41856],
      ['Para gastar', 62784],
    ]);
    expect(plan?.until).toBe('2026-12-10');
    // Un pago el primer día del mes no tiene nada usado antes; la renta pide más que el 50% y se lleva los $1,000.
    const monthly = base({ settings: MONTHLY, incomes: [inc({ startDate: '2026-12-01' })] });
    expect(paycheckPlan(monthly, '2026-12-01', '2026-12-01')?.fixedReadyCents).toBe(100000);
  });

  it('la semana que vence la renta usa lo que ya juntaste y no mueve nada si alcanza', () => {
    const plan = paycheckPlan(base({ transactions: [start] }), '2026-12-25', '2026-12-25');
    expect(plan?.due).toEqual([{ date: '2026-12-30', name: 'Renta', amountCents: 350000, kind: 'fixed' }]);
    // Juntaste $3,139.20 en tres semanas + $1,046.40 de este pago.
    expect(plan?.fixedReadyCents).toBe(418560);
    expect(plan?.raisedCents).toBe(0);
    expect(paycheckNotes(plan!)).toEqual(['Con lo que ya apartaste te alcanza para lo que vence antes de tu siguiente pago.']);
    expect(paycheckNotes(paycheckPlan(base(), '2026-12-04', '2026-12-04')!)).toEqual([]);
  });

  it('si no has juntado para lo que vence, sube pagos fijos con lo de gastar y luego con el ahorro', () => {
    const plan = paycheckPlan(base(), '2026-12-25', '2026-12-25');
    expect(plan?.fixedReadyCents).toBe(104640);
    expect(amounts(plan)).toEqual([
      ['Pagos fijos', 209280],
      ['Ahorro', 0],
      ['Para gastar', 0],
    ]);
    expect(plan?.shares.map((x) => x.adjustCents)).toEqual([104640, -41856, -62784]);
    expect(plan?.raisedCents).toBe(104640);
    // Aun con todo el pago faltan $1,407.20 para la renta.
    expect(plan?.shortCents).toBe(140720);
    expect(paycheckNotes(plan!)).toEqual([
      'Aparté $1,046.40 más para pagos fijos porque vence algo antes de tu siguiente pago. Lo tomé de “Para gastar” y “Ahorro”.',
      'Aun con todo este pago te faltan $1,407.20 para lo que vence. Ve si puedes pagar una parte después o cambiar la fecha.',
    ]);
  });

  it('solo pide lo que falta y descuenta lo que pagos fijos ya gastó antes del pago', () => {
    const luz: FixedExpense = { id: 'luz', name: 'Luz', amountCents: 120000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-11-15' };
    const s = base({ fixedExpenses: [luz], transactions: [start, tx({ id: 'g', date: '2026-12-08', amountCents: 100000, categoryId: 'vivienda' })] });
    // Semana del 8: acumulado $1,046.40, gastaste $1,000 antes del viernes 12 y vence la luz el 15.
    const plan = paycheckPlan(s, '2026-12-11', '2026-12-11');
    expect(plan?.fixedReadyCents).toBe(104640 + 104640 - 100000);
    expect(plan?.raisedCents).toBe(120000 - 109280);
    expect(plan?.shares.find((x) => x.key === 'free')?.amountCents).toBe(62784 - 10720);
    expect(paycheckNotes(plan!)).toEqual(['Aparté $107.20 más para pagos fijos porque vence algo antes de tu siguiente pago. Lo tomé de “Para gastar”.']);
  });

  it('incluye cargos automáticos a tarjeta y lo que debes de la tarjeta antes de usar la app', () => {
    // Saldo de $800: $500 son el gym (ya apartado) y $300 venían de antes.
    const card: CreditCard = { id: 'tdc', name: 'Azul', cutoffDay: 20, paymentDay: 8, creditLimitCents: 3000000, statementBalanceCents: 80000, statementCutoff: '2026-11-20' };
    const gym: FixedExpense = { id: 'g', name: 'Gym', amountCents: 50000, categoryId: 'salud', frequency: 'monthly', anchorDate: '2026-11-05', cardId: 'tdc' };
    const s = base({ fixedExpenses: [gym], cards: [card], transactions: [start] });
    expect(dueBeforeNextPay(s, { start: '2026-12-04', end: '2026-12-10' }, '2026-12-04')).toEqual([
      { date: '2026-12-05', name: 'Gym', amountCents: 50000, kind: 'card_charge' },
      { date: '2026-12-08', name: 'Tarjeta Azul', amountCents: 30000, kind: 'card' },
    ]);
  });

  it('sin apartado de pagos fijos no mueve nada', () => {
    const s = base({ budget: { buckets: [{ key: 'savings', label: 'Ahorro', pct: 10, priority: 1, enabled: true }], fixedCoversCommitments: true } });
    const plan = paycheckPlan(s, '2026-12-25', '2026-12-25');
    expect(amounts(plan)).toEqual([
      ['Ahorro', 20928],
      ['Para gastar', 188352],
    ]);
    expect(plan).toMatchObject({ fixedReadyCents: 0, raisedCents: 0, shortCents: 0, dueCents: 350000 });
  });

  it('un pago único sin otro después cubre hasta el fin del periodo; un pago en cero va todo a gastar', () => {
    const s = base({ incomes: [inc({ name: 'Bono', amountCents: 0, frequency: 'once', startDate: '2026-12-03' })], fixedExpenses: [] });
    const plan = paycheckPlan(s, '2026-12-03', '2026-12-03');
    expect(plan).toMatchObject({ next: null, until: '2026-12-06' });
    expect(plan?.shares.every((x) => x.amountCents === 0)).toBe(true);
  });

  it('el pago de hoy es el último que recibiste; si aún no te pagan, el que viene', () => {
    const s = base({ incomes: [{ ...sueldo, startDate: '2026-12-04' }] });
    expect(currentPaycheck(s, '2026-12-09')?.payday.date).toBe('2026-12-04');
    expect(currentPaycheck(s, '2026-12-01')?.payday.date).toBe('2026-12-04');
    expect(currentPaycheck(base({ incomes: [] }), '2026-12-01')).toBeNull();
    expect(paycheckPlan(s, '2026-12-05', '2026-12-05')).toBeNull();
  });
});
