import { computeBudget } from '../budget';
import { periodOf } from '../period';
import { closeToSavingsTx, pendingPeriodClose } from '../period-close';
import { WEEKLY, inc, stateWith } from './helpers';

// Semana del 30 nov al 6 dic con sueldo de $10,000 (Libre 30% = $3,000) y $1,500 gastados.
// La renta de $20,000 al mes hace que el apartado de Fijos ($5,000) se quede guardado, sin sobrante.
const renta = { id: 'r', name: 'Renta', amountCents: 2000000, categoryId: 'vivienda', frequency: 'monthly' as const, anchorDate: '2026-12-01' };
const base = () =>
  stateWith({
    settings: WEEKLY,
    incomes: [inc({ frequency: 'weekly', amountCents: 1000000, startDate: '2026-11-27' })],
    fixedExpenses: [renta],
    transactions: [{ id: '1', date: '2026-12-02', type: 'expense', amountCents: 150000, categoryId: 'comida' }],
  });

describe('FM-16 cierre de periodo (RF-33, RN-12)', () => {
  it('al cerrar la semana con $1,500 de Libre sobrante, pregunta qué hacer', () => {
    expect(pendingPeriodClose(base(), '2026-12-08')).toEqual({ range: { start: '2026-11-30', end: '2026-12-06' }, leftoverCents: 150000 });
  });
  it('no pregunta si ya se cerró, si no sobró o si aún no usabas la app', () => {
    const closed = base();
    closed.periodCloses = [{ id: 'x', periodStart: '2026-11-30', periodEnd: '2026-12-06', leftoverCents: 150000, destination: 'savings' }];
    expect(pendingPeriodClose(closed, '2026-12-08')).toBeNull();
    const spent = base();
    spent.transactions[0].amountCents = 300000;
    expect(pendingPeriodClose(spent, '2026-12-08')).toBeNull();
    expect(pendingPeriodClose(stateWith({ settings: WEEKLY, incomes: [inc({ frequency: 'weekly', startDate: '2026-12-07' })] }), '2026-12-08')).toBeNull();
    // Solo un ingreso variable en la semana pasada también cuenta como uso.
    // Sin gastos fijos, lo que no usó Fijos (50%) tampoco se guarda: se suma al sobrante con Libre (30%).
    const onlyTx = stateWith({ settings: WEEKLY, transactions: [{ id: 'v', date: '2026-12-01', type: 'income', amountCents: 50000 }] });
    expect(pendingPeriodClose(onlyTx, '2026-12-08')).toMatchObject({ leftoverCents: 50000 * 0.8 });
  });
  it('a Ahorro: aportación con fecha del último día del periodo', () => {
    expect(closeToSavingsTx({ range: { start: '2026-11-30', end: '2026-12-06' }, leftoverCents: 150000 }, 'g')).toEqual({
      date: '2026-12-06',
      type: 'saving',
      amountCents: 150000,
      goalId: 'g',
      description: 'Sobrante de Libre',
    });
  });
  it('a Libre: se suma al Libre del siguiente periodo', () => {
    const s = base();
    s.periodCloses = [{ id: 'x', periodStart: '2026-11-30', periodEnd: '2026-12-06', leftoverCents: 150000, destination: 'free' }];
    const b = computeBudget(s, periodOf('2026-12-08', WEEKLY), '2026-12-08');
    expect(b.carryOverCents).toBe(150000);
    expect(b.free.allocatedCents).toBe(300000 + 150000);
    expect(computeBudget(s, periodOf('2026-12-15', WEEKLY), '2026-12-15').carryOverCents).toBe(0);
  });
});
