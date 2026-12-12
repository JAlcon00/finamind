/**
 * Cada peso cuenta una sola vez: una compra con tarjeta de crédito es gasto en su categoría al comprar;
 * pagar la tarjeta es una transferencia que baja la deuda; el saldo capturado no se duplica con compras.
 */
import { accountBalance } from '../accounts';
import { computeBudget } from '../budget';
import { cardStatus, rolledStatement } from '../cards';
import { periodOf } from '../period';
import { periodTotals, spendingByCategory } from '../spending';
import type { Account, CreditCard, Transaction } from '../types';
import { inc, MONTHLY, stateWith } from './helpers';

const DEC = periodOf('2026-12-01', MONTHLY);
const debito: Account = { id: 'a', name: 'Nómina', type: 'debit', initialBalanceCents: 1000000 };
// Corte el 20, paga el 10. Capturó $3,000 del estado de cuenta del 20 de noviembre.
const tdc: CreditCard = { id: 'c', name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 5000000, statementBalanceCents: 300000, statementCutoff: '2026-11-20' };
const compra: Transaction = { id: 'x', date: '2026-12-02', type: 'expense', amountCents: 50000, categoryId: 'comida', cardId: 'c' };
const pago: Transaction = { id: 'p', date: '2026-12-08', type: 'card_payment', amountCents: 300000, cardId: 'c', accountId: 'a' };

const base = (transactions: Transaction[]) => stateWith({ incomes: [inc({ amountCents: 2000000 })], accounts: [debito], cards: [tdc], transactions });
const comida = (s: ReturnType<typeof base>) => spendingByCategory(s, DEC).find((c) => c.categoryId === 'comida')?.amountCents ?? 0;

describe('Sin doble conteo con tarjeta de crédito', () => {
  it('la compra cuenta en su categoría una vez y el pago no la vuelve a contar', () => {
    const s = base([compra, pago]);
    expect(comida(s)).toBe(50000);
    const b = computeBudget(s, DEC, '2026-12-09');
    // FM-34: la compra gasta Libre el día que se hace; pagar la tarjeta no la vuelve a gastar.
    expect(b.free.spentCents).toBe(50000);
    // FM-47: los $3,000 capturados no son compras anotadas (deuda de antes de la app): pagarlos sí gasta Fijos.
    expect(b.buckets.find((x) => x.key === 'fixed')?.spentCents).toBe(300000);
    // Si esos $3,000 eran compras que anotaste, el pago no gasta nada.
    const anotada: Transaction = { id: 'n', date: '2026-11-12', type: 'expense', amountCents: 300000, categoryId: 'ropa', cardId: 'c' };
    const b2 = computeBudget(base([anotada, compra, pago]), DEC, '2026-12-09');
    expect(b2.buckets.find((x) => x.key === 'fixed')?.spentCents).toBe(0);
  });

  it('pagar la tarjeta es una transferencia: baja tu cuenta y la deuda, no es gasto nuevo', () => {
    const s = base([compra, pago]);
    expect(accountBalance(debito, s.transactions)).toBe(700000);
    const st = cardStatus(tdc, s.transactions, '2026-12-09');
    expect(st.pendingToPayCents).toBe(0);
    // La compra del 2 de diciembre va al siguiente estado de cuenta, no al que ya capturaste.
    expect(st.currentPeriodChargesCents).toBe(50000);
    // FM-47: $500 de la compra + $3,000 de deuda de antes de la app que pagaste (no estaba anotada).
    expect(spendingByCategory(s, DEC).find((c) => c.categoryId === 'deuda_tarjeta')).toMatchObject({ name: 'Deuda de tarjetas', amountCents: 300000 });
    expect(spendingByCategory(s, DEC).reduce((a, c) => a + c.amountCents, 0)).toBe(350000);
    expect(periodTotals(s.transactions, DEC, s).expenseCents).toBe(350000);
    // Sin las tarjetas (solo movimientos) el pago no cuenta: no hay forma de saber qué pagó.
    expect(periodTotals(s.transactions, DEC).expenseCents).toBe(50000);
    // Con la compra de $3,000 anotada en noviembre, diciembre solo ve los $500: la compra no se cuenta dos veces.
    const anotada: Transaction = { id: 'n', date: '2026-11-12', type: 'expense', amountCents: 300000, categoryId: 'ropa', cardId: 'c' };
    const s2 = base([anotada, compra, pago]);
    expect(periodTotals(s2.transactions, DEC, s2).expenseCents).toBe(50000);
  });

  it('una compra anterior al corte capturado no se suma al saldo (ya viene en él)', () => {
    const vieja: Transaction = { ...compra, id: 'v', date: '2026-11-15' };
    const st = cardStatus(tdc, [vieja], '2026-12-01');
    expect(st.statementCents).toBe(300000);
    expect(st.pendingToPayCents).toBe(300000);
    expect(st.currentPeriodChargesCents).toBe(0);
  });

  it('si pasa el corte sin actualizar el saldo, se arrastra sin duplicar', () => {
    const s = base([compra, pago]);
    // 21 de diciembre: el nuevo estado de cuenta = $3,000 − $3,000 pagados + $500 de la compra.
    const st = cardStatus(tdc, s.transactions, '2026-12-21');
    expect(st.lastCutoff).toBe('2026-12-20');
    expect(st.statementCents).toBe(50000);
    expect(st.pendingToPayCents).toBe(50000);
    expect(st.currentPeriodChargesCents).toBe(0);
    // Si lo actualiza con el estado de cuenta real del 20 de diciembre, la compra no se vuelve a sumar.
    const actualizada = { ...tdc, statementBalanceCents: 52000, statementCutoff: '2026-12-20' };
    expect(cardStatus(actualizada, s.transactions, '2026-12-21').pendingToPayCents).toBe(52000);
  });

  it('sin corte guardado se usa el saldo capturado tal cual; devoluciones restan', () => {
    const legacy = { ...tdc, statementCutoff: undefined };
    expect(rolledStatement(legacy, [compra], '2026-12-20')).toBe(300000);
    const devolucion: Transaction = { ...compra, id: 'd', isRefund: true, amountCents: 400000, date: '2026-11-25' };
    expect(rolledStatement(tdc, [devolucion], '2026-12-20')).toBe(0);
  });

  it('el saldo inicial de una cuenta no se duplica: solo restan los gastos que salen de ella', () => {
    const efectivo: Transaction = { id: 'e', date: '2026-12-03', type: 'expense', amountCents: 20000, categoryId: 'comida', accountId: 'a' };
    const conTarjeta: Transaction = { ...compra, accountId: 'a' };
    expect(accountBalance(debito, [efectivo, conTarjeta])).toBe(980000);
  });
});
