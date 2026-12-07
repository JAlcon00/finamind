import type { Account, Transaction } from './types';

/** Efecto de un movimiento sobre el saldo de su cuenta (RN-13). */
function effectOn(t: Transaction): number {
  if (t.type === 'income') return t.amountCents;
  if (t.type === 'card_payment') return -t.amountCents;
  // Un cargo con tarjeta no mueve la cuenta: se paga después.
  if (t.type === 'expense' && !t.cardId) return t.isRefund ? t.amountCents : -t.amountCents;
  return 0;
}

/** RN-13: saldo inicial + ingresos − gastos − pagos de tarjeta + devoluciones. */
export function accountBalance(account: Account, txs: Transaction[]): number {
  return txs.filter((t) => t.accountId === account.id).reduce((acc, t) => acc + effectOn(t), account.initialBalanceCents);
}

export function accountBalances(accounts: Account[], txs: Transaction[]) {
  return accounts.map((account) => ({ account, balanceCents: accountBalance(account, txs) }));
}
