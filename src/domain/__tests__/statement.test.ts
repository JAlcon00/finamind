import { monthRange, monthStatement } from '../statement';
import type { Transaction } from '../types';
import { inc, stateWith } from './helpers';

const SUELDO = inc({ id: 'sueldo', name: 'Sueldo', amountCents: 209280, frequency: 'weekly', startDate: '2026-11-03' });

const tx = (p: Partial<Transaction>): Transaction => ({ id: Math.random().toString(36), date: '2026-12-01', type: 'income', amountCents: 0, ...p });

describe('FM-31 estado de resultados del mes', () => {
  it('sueldo semanal de $2,092.80: 5 pagos en diciembre y 4 en noviembre; promedio $9,068.80', () => {
    const s = stateWith({ incomes: [SUELDO] });
    const dic = monthStatement(s, '2026-12-08');
    expect(dic.label).toBe('diciembre 2026');
    expect(dic.incomes).toHaveLength(1);
    expect(dic.incomes[0].payDates).toEqual(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29']);
    expect(dic.incomes[0].expectedCents).toBe(1046400);
    expect(dic.incomes[0].monthlyAverageCents).toBe(906880);
    expect(dic.incomeCents).toBe(1046400);
    expect(dic.pendingCents).toBe(1046400);
    const nov = monthStatement(s, { year: 2026, month: 11 });
    expect(nov.incomes[0].payDates).toHaveLength(4);
    expect(nov.incomeCents).toBe(837120);
  });

  it('suma los pagos semanales registrados y resta los gastos del mes', () => {
    const s = stateWith({
      incomes: [SUELDO],
      transactions: [
        tx({ date: '2026-12-01', amountCents: 209280, incomeId: 'sueldo' }),
        tx({ date: '2026-12-08', amountCents: 209280, incomeId: 'sueldo' }),
        tx({ date: '2026-11-24', amountCents: 209280, incomeId: 'sueldo' }),
        tx({ date: '2026-12-05', type: 'expense', amountCents: 300000, categoryId: 'super' }),
        tx({ date: '2026-12-06', type: 'expense', amountCents: 50000, categoryId: 'super', isRefund: true }),
        tx({ date: '2026-12-07', type: 'saving', amountCents: 100000 }),
      ],
    });
    const st = monthStatement(s, '2026-12-08');
    expect(st.receivedCents).toBe(418560);
    expect(st.pendingCents).toBe(1046400 - 418560);
    expect(st.incomeCents).toBe(1046400);
    expect(st.expenseCents).toBe(250000);
    // FM-35: el resultado real usa lo recibido; el esperado, lo que falta por llegar.
    expect(st.resultCents).toBe(418560 - 250000);
    expect(st.expectedResultCents).toBe(1046400 - 250000);
    expect(st.savingCents).toBe(100000);
  });

  it('si registras más de lo esperado cuenta lo recibido; los variables se suman aparte', () => {
    const s = stateWith({
      incomes: [SUELDO],
      transactions: [tx({ amountCents: 2000000, incomeId: 'sueldo' }), tx({ amountCents: 150000 }), tx({ amountCents: 10000, incomeId: 'borrado' })],
    });
    const st = monthStatement(s, '2026-12-08');
    expect(st.incomes[0].amountForMonthCents).toBe(2000000);
    expect(st.pendingCents).toBe(0);
    expect(st.variableCents).toBe(160000);
    expect(st.incomeCents).toBe(2160000);
    expect(st.receivedCents).toBe(2160000);
  });

  it('omite ingresos sin pagos en el mes y da resultado negativo si gastas más', () => {
    const s = stateWith({
      incomes: [inc({ id: 'ag', frequency: 'annual', startDate: '2026-12-15', amountCents: 500000 }), SUELDO],
      transactions: [tx({ date: '2027-01-10', type: 'expense', amountCents: 5000000 })],
    });
    const ene = monthStatement(s, '2027-01-20');
    expect(ene.incomes.map((l) => l.incomeId)).toEqual(['sueldo']);
    expect(ene.incomes[0].payDates).toHaveLength(4);
    expect(ene.resultCents).toBe(0 - 5000000);
    expect(ene.expectedResultCents).toBe(837120 - 5000000);
    expect(monthRange({ year: 2028, month: 2 })).toEqual({ start: '2028-02-01', end: '2028-02-29' });
  });
});
