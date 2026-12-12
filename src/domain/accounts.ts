import type { Account, Transaction } from './types';

/**
 * Efecto de un movimiento sobre el saldo de su cuenta (RN-13). FM-35: aportar a una meta saca el dinero
 * de la cuenta (queda apartado en la meta) y retirar lo regresa, para no contarlo dos veces.
 */
function effectOn(t: Transaction): number {
  if (t.type === 'income' || t.type === 'goal_withdrawal') return t.amountCents;
  if (t.type === 'card_payment' || t.type === 'saving') return -t.amountCents;
  // Un cargo con tarjeta no mueve la cuenta: se paga después.
  if (t.type === 'expense' && !t.cardId) return t.isRefund ? t.amountCents : -t.amountCents;
  return 0;
}

/** RN-13: saldo inicial + ingresos − gastos − pagos de tarjeta + devoluciones − aportaciones a metas + retiros. */
export function accountBalance(account: Account, txs: Transaction[]): number {
  return txs.filter((t) => t.accountId === account.id).reduce((acc, t) => acc + effectOn(t), account.initialBalanceCents);
}

export function accountBalances(accounts: Account[], txs: Transaction[]) {
  return accounts.map((account) => ({ account, balanceCents: accountBalance(account, txs) }));
}

/**
 * Corregir el saldo de una cuenta con lo que marca hoy tu banco: se ajusta el saldo inicial para que,
 * con los movimientos ya anotados, la cuenta quede en `todayCents`. Lo que anotes después sí la mueve.
 */
export function initialBalanceFor(account: Account, txs: Transaction[], todayCents: number): number {
  return account.initialBalanceCents + (todayCents - accountBalance(account, txs));
}
