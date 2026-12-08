import { accountBalance } from '../accounts';
import { goalSaved } from '../goals';
import { monthStatement } from '../statement';
import type { Account, FixedExpense, Transaction } from '../types';
import { inc, stateWith } from './helpers';

const debito: Account = { id: 'deb', name: 'Débito', type: 'debit', initialBalanceCents: 500000 };

describe('FM-35 el ahorro no se cuenta dos veces', () => {
  it('aportar $1,000 desde Débito baja Débito y sube la meta; retirar lo regresa', () => {
    const goal = { id: 'g', name: 'Fondo', targetCents: 1000000, initialCents: 0, color: '#000' };
    const txs: Transaction[] = [{ id: 's', date: '2026-12-08', type: 'saving', amountCents: 100000, goalId: 'g', accountId: 'deb' }];
    expect(accountBalance(debito, txs)).toBe(400000);
    expect(goalSaved(goal, txs)).toBe(100000);
    const back: Transaction[] = [...txs, { id: 'w', date: '2026-12-09', type: 'goal_withdrawal', amountCents: 30000, goalId: 'g', accountId: 'deb' }];
    expect(accountBalance(debito, back)).toBe(430000);
    expect(goalSaved(goal, back)).toBe(70000);
  });
});

describe('FM-35 estado del mes: lo que llevas y cómo cerrarías', () => {
  const sueldo = inc({ id: 'sueldo', amountCents: 209280, frequency: 'weekly', startDate: '2026-11-06' });
  const renta: FixedExpense = { id: 'r', name: 'Renta', amountCents: 350000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-11-15' };
  const gym: FixedExpense = { id: 'g', name: 'Gym', amountCents: 50000, categoryId: 'salud', frequency: 'monthly', anchorDate: '2026-11-25', cardId: 'tdc' };
  const s = stateWith({
    incomes: [sueldo],
    fixedExpenses: [renta, gym],
    transactions: [
      { id: 'i1', date: '2027-01-01', type: 'income', amountCents: 209280, incomeId: 'sueldo' },
      { id: 'e1', date: '2027-01-03', type: 'expense', amountCents: 80000, categoryId: 'comida' },
      { id: 'e2', date: '2027-01-28', type: 'expense', amountCents: 20000, categoryId: 'comida' },
    ],
  });

  it('el 5 de enero no dice que ya ganaste $10,464: separa recibido, gastos por venir y cierre', () => {
    const st = monthStatement(s, '2027-01-05', '2027-01-05');
    expect(st.incomeCents).toBe(209280 * 5);
    expect(st.receivedCents).toBe(209280);
    expect(st.expenseCents).toBe(80000);
    // Renta del 15 ($3,500) + gym del 25 a la tarjeta ($500) + el gasto a futuro del 28 ($200).
    expect(st.pendingExpenseCents).toBe(350000 + 50000 + 20000);
    expect(st.resultCents).toBe(209280 - 80000);
    expect(st.expectedResultCents).toBe(209280 * 5 - 80000 - 420000);
  });

  it('un mes que aún no empieza tiene todo por venir; uno pasado no tiene nada pendiente', () => {
    const feb = monthStatement(s, { year: 2027, month: 2 }, '2027-01-05');
    expect(feb.expenseCents).toBe(0);
    expect(feb.pendingExpenseCents).toBe(350000 + 50000);
    const dic = monthStatement(s, { year: 2026, month: 12 }, '2027-01-05');
    expect(dic.pendingExpenseCents).toBe(0);
    // La renta se paga desde tu cuenta: cuenta cuando la registras. El gym de la tarjeta se cobra solo.
    expect(dic.expenseCents).toBe(50000);
  });
});
