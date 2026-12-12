import type { Account, FinanceState, Income, Transaction } from './types';

/**
 * Traspasos entre tus cuentas (p. ej. de la cuenta de nómina a la cuenta donde administras).
 * Un traspaso no es gasto ni ingreso: solo cambia en qué cuenta está el dinero. No gasta lo
 * apartado, no suma a lo que ganas y no cambia tu calificación.
 */

/** Cuenta a la que pasas un ingreso en cuanto llega, si existe y no es la misma donde te depositan. */
export function incomeForwardAccount(income: Income, accounts: Account[]): Account | undefined {
  if (!income.forwardToAccountId || income.forwardToAccountId === income.accountId) return undefined;
  return accounts.find((a) => a.id === income.forwardToAccountId);
}

/**
 * Traspaso que acompaña a un ingreso anotado: mismo día y monto, de la cuenta donde cayó a `toAccountId`.
 * Sin cuenta de origen, o si es la misma cuenta, no hay nada que pasar (null).
 */
export function forwardTransferFor(incomeTx: Omit<Transaction, 'id'>, toAccountId: string | undefined): Omit<Transaction, 'id' | 'fromTxId'> | null {
  if (incomeTx.type !== 'income' || !incomeTx.accountId || !toAccountId || toAccountId === incomeTx.accountId) return null;
  return {
    date: incomeTx.date,
    type: 'transfer',
    amountCents: incomeTx.amountCents,
    accountId: incomeTx.accountId,
    toAccountId,
    incomeId: incomeTx.incomeId,
    description: incomeTx.description,
  };
}

/** Traspaso ligado a un ingreso ya guardado (el que se creó al anotarlo), si lo hay. */
export function linkedForward(state: Pick<FinanceState, 'transactions'>, incomeTxId: string): Transaction | undefined {
  return state.transactions.find((t) => t.type === 'transfer' && t.fromTxId === incomeTxId);
}

/** Un traspaso necesita dos cuentas distintas que existan. */
export function isValidTransfer(accounts: Account[], fromId: string | undefined, toId: string | undefined): boolean {
  if (!fromId || !toId || fromId === toId) return false;
  return accounts.some((a) => a.id === fromId) && accounts.some((a) => a.id === toId);
}
