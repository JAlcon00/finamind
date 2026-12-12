import type { Account, Transaction } from './types';

/**
 * Efecto de un movimiento sobre el saldo de su cuenta (RN-13). FM-35: aportar a una meta saca el dinero
 * de la cuenta (queda apartado en la meta) y retirar lo regresa, para no contarlo dos veces.
 */
function effectOn(t: Transaction): number {
  // Un traspaso entre tus cuentas solo sale de una: la otra lo recibe en `incomingOn`.
  if (t.type === 'transfer') return -t.amountCents;
  if (t.type === 'income' || t.type === 'goal_withdrawal') return t.amountCents;
  if (t.type === 'card_payment' || t.type === 'saving') return -t.amountCents;
  // Un cargo con tarjeta no mueve la cuenta: se paga después.
  if (t.type === 'expense' && !t.cardId) return t.isRefund ? t.amountCents : -t.amountCents;
  return 0;
}

/** Lo que entra a la cuenta por traspasos desde tus otras cuentas. */
function incomingOn(account: Account, txs: Transaction[]): number {
  return txs.reduce((acc, t) => (t.type === 'transfer' && t.toAccountId === account.id ? acc + t.amountCents : acc), 0);
}

/**
 * RN-13: saldo inicial + ingresos − gastos − pagos de tarjeta + devoluciones − aportaciones a metas + retiros.
 * Un traspaso baja la cuenta de donde sale y sube la que lo recibe: el total de tus cuentas no cambia.
 */
export function accountBalance(account: Account, txs: Transaction[]): number {
  const own = txs.filter((t) => t.accountId === account.id).reduce((acc, t) => acc + effectOn(t), account.initialBalanceCents);
  return own + incomingOn(account, txs);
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
