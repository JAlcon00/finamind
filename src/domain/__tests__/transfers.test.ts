/**
 * Traspasos entre tus cuentas: te pagan en la cuenta de nómina y lo pasas a la que usas.
 * El dinero cambia de cuenta, pero cuenta una sola vez como ingreso y nunca como gasto.
 */
import { accountBalance } from '../accounts';
import { computeBudget } from '../budget';
import { filterMovements } from '../movements';
import { periodOf } from '../period';
import { periodTotals, spendingByCategory } from '../spending';
import { forwardTransferFor, incomeForwardAccount, isValidTransfer, linkedForward } from '../transfers';
import type { Account, Transaction } from '../types';
import { inc, MONTHLY, stateWith } from './helpers';

const DEC = periodOf('2026-12-01', MONTHLY);
const nomina: Account = { id: 'bb', name: 'BanBajío', type: 'debit', initialBalanceCents: 0 };
const nu: Account = { id: 'nu', name: 'Nu', type: 'debit', initialBalanceCents: 100000 };
const accounts = [nomina, nu];
const sueldo: Transaction = { id: 's', date: '2026-12-15', type: 'income', amountCents: 1500000, accountId: 'bb', incomeId: 'i' };
const paso: Transaction = { id: 't', date: '2026-12-15', type: 'transfer', amountCents: 1500000, accountId: 'bb', toAccountId: 'nu', fromTxId: 's' };

describe('Traspasos entre cuentas', () => {
  it('baja la cuenta de donde sale y sube la que lo recibe; el total no cambia', () => {
    const txs = [sueldo, paso];
    expect(accountBalance(nomina, txs)).toBe(0);
    expect(accountBalance(nu, txs)).toBe(1600000);
  });

  it('no cuenta como gasto ni como otro ingreso', () => {
    const s = stateWith({ incomes: [inc({ amountCents: 1500000, accountId: 'bb' })], accounts, transactions: [sueldo, paso] });
    const totals = periodTotals(s.transactions, DEC);
    expect(totals).toEqual({ incomeCents: 1500000, expenseCents: 0, savingCents: 0 });
    expect(spendingByCategory(s, DEC)).toEqual([]);
    const b = computeBudget(s, DEC, '2026-12-16');
    expect(b.free.spentCents).toBe(0);
    expect(b.buckets.every((x) => x.spentCents === 0)).toBe(true);
  });

  it('aparece al filtrar por cualquiera de las dos cuentas', () => {
    const txs = [sueldo, paso];
    expect(filterMovements(txs, { kind: 'account', id: 'nu' }, []).map((t) => t.id)).toEqual(['t']);
    expect(filterMovements(txs, { kind: 'account', id: 'bb' }, []).map((t) => t.id)).toEqual(['s', 't']);
  });

  it('la cuenta a la que pasas un ingreso debe existir y ser otra', () => {
    expect(incomeForwardAccount(inc({ accountId: 'bb', forwardToAccountId: 'nu' }), accounts)).toBe(nu);
    expect(incomeForwardAccount(inc({ accountId: 'bb', forwardToAccountId: 'bb' }), accounts)).toBeUndefined();
    expect(incomeForwardAccount(inc({ accountId: 'bb', forwardToAccountId: 'borrada' }), accounts)).toBeUndefined();
    expect(incomeForwardAccount(inc({ accountId: 'bb' }), accounts)).toBeUndefined();
  });

  it('arma el traspaso de un ingreso con el mismo día y monto', () => {
    const { id: _id, ...nuevo } = sueldo;
    expect(forwardTransferFor({ ...nuevo, description: 'Quincena' }, 'nu')).toEqual({
      date: '2026-12-15',
      type: 'transfer',
      amountCents: 1500000,
      accountId: 'bb',
      toAccountId: 'nu',
      incomeId: 'i',
      description: 'Quincena',
    });
    expect(forwardTransferFor(nuevo, undefined)).toBeNull();
    expect(forwardTransferFor(nuevo, 'bb')).toBeNull();
    expect(forwardTransferFor({ ...nuevo, accountId: undefined }, 'nu')).toBeNull();
    expect(forwardTransferFor({ ...nuevo, type: 'expense' }, 'nu')).toBeNull();
  });

  it('encuentra el traspaso ligado a un ingreso', () => {
    expect(linkedForward({ transactions: [sueldo, paso] }, 's')).toBe(paso);
    expect(linkedForward({ transactions: [sueldo, { ...paso, type: 'expense' }] }, 's')).toBeUndefined();
  });

  it('un traspaso necesita dos cuentas distintas que existan', () => {
    expect(isValidTransfer(accounts, 'bb', 'nu')).toBe(true);
    expect(isValidTransfer(accounts, 'bb', 'bb')).toBe(false);
    expect(isValidTransfer(accounts, undefined, 'nu')).toBe(false);
    expect(isValidTransfer(accounts, 'bb', undefined)).toBe(false);
    expect(isValidTransfer(accounts, 'x', 'nu')).toBe(false);
    expect(isValidTransfer(accounts, 'bb', 'x')).toBe(false);
  });
});
