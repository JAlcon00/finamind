import { cardPaymentsDue, cardStatus, cardStatusIn, cardUnbudgetedDebt, fixedCommitments, lastCutoffOn, msiAsFixedExpense, msiMonthlyCents, periodOf, startingPoint } from '..';
import type { CreditCard, FixedExpense, Loan } from '../types';
import { MONTHLY, inc, stateWith } from './helpers';

describe('FM-51: compra a meses capturada con lo que te falta pagar', () => {
  it('reparte lo que falta entre los pagos que faltan', () => {
    expect(msiMonthlyCents(2_459_592, 2, 'left')).toBe(1_229_796);
    expect(msiMonthlyCents(422_796, 5, 'left')).toBe(84_559);
    expect(msiMonthlyCents(542_424, 5, 'left')).toBe(108_485);
  });

  it('con la mensualidad la deja igual; con 0 pagos cuenta como 1', () => {
    expect(msiMonthlyCents(50_000, 6, 'monthly')).toBe(50_000);
    expect(msiMonthlyCents(50_000, 0, 'left')).toBe(50_000);
  });

  // Caso de Jesús (12 dic 2026): sueldo de $14,000 al mes, Mercado Pago (corte 20, paga el 1) con gym,
  // iCloud y Wim, tres compras a meses y el préstamo de la laptop.
  it('Pagos fijos aparta solo las mensualidades, no lo que falta completo', () => {
    const today = '2026-12-12';
    const mp: CreditCard = {
      id: 'mp',
      name: 'Mercado pago',
      cutoffDay: 20,
      paymentDay: 1,
      creditLimitCents: 5_000_000,
      statementBalanceCents: 220_347,
      statementCutoff: lastCutoffOn(20, today),
      balanceAsOf: today,
    };
    const firstDue = cardStatus(mp, [], cardStatus(mp, [], today).nextCutoff).paymentDue;
    expect(firstDue).toBe('2027-01-01');
    const msi = (id: string, name: string, left: number, months: number): FixedExpense => ({
      id,
      ...msiAsFixedExpense(name, msiMonthlyCents(left, months, 'left'), months, firstDue, 'otros', 'mp'),
    });
    const fx = (id: string, name: string, amountCents: number): FixedExpense => ({
      id,
      name,
      amountCents,
      categoryId: 'servicios',
      frequency: 'monthly',
      anchorDate: '2026-12-15',
      cardId: 'mp',
      source: 'expense',
    });
    const laptop: Loan = {
      id: 'laptop',
      name: 'Laptop',
      kind: 'personal',
      balanceCents: 625_000,
      balanceDate: today,
      paymentCents: 625_000,
      nextPaymentDate: '2026-12-31',
      categoryId: 'prestamos',
    };
    const state = stateWith({
      settings: MONTHLY,
      incomes: [inc({ amountCents: 1_400_000 })],
      cards: [mp],
      loans: [laptop],
      fixedExpenses: [
        fx('gym', 'Gym', 53_000),
        fx('icloud', 'iCloud', 17_900),
        fx('wim', 'Wim', 30_000),
        msi('iphone', 'iPhone 16 Pro', 2_459_592, 2),
        msi('opticas', 'Ópticas Lux', 422_796, 5),
        msi('rayban', 'Rayban Meta', 542_424, 5),
      ],
    });
    const month = periodOf(today, MONTHLY);
    // 530 + 179 + 300 + 12,297.96 + 845.59 + 1,084.85 + 6,250 (laptop) = 21,487.40, no 41,507.12.
    expect(fixedCommitments(state, month, today)).toBe(2_148_740);

    // Lo que debe hoy en Mercado Pago (capturado después del día 1) es del ciclo en curso: no está vencido.
    const s = cardStatusIn(mp, state, today);
    expect(s.state).toBe('paid');
    expect(s.pendingToPayCents).toBe(0);
    expect(s.currentPeriodChargesCents).toBe(220_347);
    expect(s.msiPendingCents).toBe(3_424_812);
    expect(startingPoint(state, month, today).debtCents).toBe(220_347 + 3_424_812 + 625_000);
    // Las mensualidades del 1 de enero aún no vienen en ese saldo: toda la deuda capturada es de antes de la app.
    expect(cardUnbudgetedDebt(mp, state, today)).toBe(220_347);

    // Al corte del 20: lo capturado + gym, iCloud y Wim del 15 + las mensualidades del 1 de enero.
    const after = cardStatusIn(mp, state, '2026-12-22');
    expect(after.paymentDue).toBe('2027-01-01');
    expect(after.statementCents).toBe(220_347 + 100_900 + 1_229_796 + 84_559 + 108_485);
    expect(cardPaymentsDue(state, month, '2026-12-22')).toBe(220_347);
  });
});
