import { buildDashboard } from '../dashboard';
import { committedByCategory, startingPoint } from '../starting-point';
import { stateWith } from './helpers';

/** Así queda la base recién terminado el onboarding: cuentas, tarjeta con MSI, préstamo, meta y gastos fijos, sin movimientos. */
const onboarded = () =>
  stateWith({
    accounts: [
      { id: 'deb', name: 'Débito', type: 'debit', initialBalanceCents: 800000, isDefault: true },
      { id: 'efe', name: 'Efectivo', type: 'cash', initialBalanceCents: 50000 },
    ],
    cards: [{ id: 'tdc', name: 'TDC', cutoffDay: 5, paymentDay: 25, creditLimitCents: 3000000, statementBalanceCents: 450000, statementCutoff: '2026-12-05', balanceAsOf: '2026-12-12' }],
    msiPlans: [{ id: 'm', cardId: 'tdc', name: 'Tele', totalCents: 120000, months: 12, firstDue: '2027-01-25', categoryId: 'otros' }],
    loans: [{ id: 'auto', name: 'Auto', kind: 'auto', balanceCents: 10000000, balanceDate: '2026-12-01', paymentCents: 500000, nextPaymentDate: '2026-12-20', categoryId: 'prestamos' }],
    goals: [{ id: 'g', name: 'Fondo', targetCents: 5000000, initialCents: 1000000, color: '#22c55e' }],
    fixedExpenses: [
      { id: 'renta', name: 'Renta', amountCents: 600000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-12-01' },
      { id: 'luz', name: 'Luz', amountCents: 40000, categoryId: 'servicios', frequency: 'monthly', anchorDate: '2026-12-10' },
      { id: 'raro', name: 'Algo', amountCents: 10000, categoryId: 'borrada', frequency: 'monthly', anchorDate: '2026-12-03' },
      { id: 'cero', name: 'Nada', amountCents: 0, categoryId: 'otros', frequency: 'monthly', anchorDate: '2026-12-03' },
    ],
  });
const DEC = { start: '2026-12-01', end: '2026-12-31' };

describe('cifras de inicio (lo del onboarding en el Inicio)', () => {
  it('sin movimientos: tienes, debes y guardado salen de lo capturado', () => {
    const p = startingPoint(onboarded(), DEC, '2026-12-12');
    expect(p.fresh).toBe(true);
    expect(p.cashCents).toBe(850000);
    // Tarjeta $4,500 + MSI que faltan $1,200 + préstamo $100,000.
    expect(p.debtCents).toBe(450000 + 120000 + 10000000);
    expect(p.savedCents).toBe(1000000);
  });

  it('con un movimiento en el periodo deja de ser "de inicio" y el saldo lo toma en cuenta', () => {
    const s = onboarded();
    s.transactions = [{ id: 't', date: '2026-12-12', type: 'expense', amountCents: 20000, categoryId: 'comida', accountId: 'deb' }];
    const p = startingPoint(s, DEC, '2026-12-12');
    expect(p.fresh).toBe(false);
    expect(p.cashCents).toBe(830000);
  });

  it('sin tarjetas, préstamos ni metas todo vale 0', () => {
    expect(startingPoint(stateWith(), DEC, '2026-12-12')).toEqual({ fresh: true, cashCents: 0, debtCents: 0, savedCents: 0 });
  });

  it('pagos fijos del periodo por categoría, de mayor a menor, sin montos en 0', () => {
    const c = committedByCategory(onboarded(), DEC);
    expect(c.map((x) => [x.categoryId, x.amountCents])).toEqual([
      ['vivienda', 600000],
      ['prestamos', 500000],
      ['servicios', 40000],
      ['borrada', 10000],
    ]);
    expect(c[3]).toMatchObject({ name: 'Sin categoría', color: '#94a3b8' });
    expect(c[0]).toMatchObject({ name: 'Vivienda' });
  });

  it('el dashboard trae ambas cosas', () => {
    const d = buildDashboard(onboarded(), DEC, '2026-12-12');
    expect(d.start.fresh).toBe(true);
    expect(d.committed[0].categoryId).toBe('vivienda');
    expect(d.byCategory).toEqual([]);
  });
});
