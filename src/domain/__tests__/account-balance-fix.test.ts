import { accountBalance, initialBalanceFor } from '../accounts';
import type { Account, Transaction } from '../types';

const nu: Account = { id: 'nu', name: 'NU', type: 'debit', initialBalanceCents: 0 };
const txs = [
  { id: 'i', date: '2026-12-11', type: 'income', amountCents: 1462240, accountId: 'nu' },
  { id: 'g', date: '2026-12-12', type: 'expense', amountCents: 1000000, accountId: 'nu', categoryId: 'x' },
  { id: 'p', date: '2026-12-12', type: 'card_payment', amountCents: 1242271, accountId: 'nu', cardId: 'c' },
] as Transaction[];

describe('corregir el saldo de una cuenta', () => {
  it('con lo anotado la cuenta queda en números rojos', () => {
    expect(accountBalance(nu, txs)).toBe(-780031);
  });

  it('al poner lo que marca el banco hoy, la cuenta queda en ese saldo', () => {
    const fixed = { ...nu, initialBalanceCents: initialBalanceFor(nu, txs, 250000) };
    expect(fixed.initialBalanceCents).toBe(1030031);
    expect(accountBalance(fixed, txs)).toBe(250000);
  });

  it('lo que anotes después sí mueve la cuenta', () => {
    const fixed = { ...nu, initialBalanceCents: initialBalanceFor(nu, txs, 250000) };
    const later = [...txs, { id: 'x', date: '2026-12-13', type: 'expense', amountCents: 50000, accountId: 'nu', categoryId: 'x' } as Transaction];
    expect(accountBalance(fixed, later)).toBe(200000);
  });
});
