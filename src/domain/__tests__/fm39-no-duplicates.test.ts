/**
 * FM-39: cada deuda es dueña de su pago. El pago fijo dice de dónde sale (A), se avisa al capturar algo
 * que ya se aparta solo (B) y un cargo automático registrado a mano cuenta una sola vez (C).
 */
import { computeBudget } from '../budget';
import { cardStatus } from '../cards';
import { chargeMatchText, debtLookalikes, findChargeMatch, keepChargeLink, lookalikeMessage } from '../duplicates';
import { nearAmount, normalizeName } from '../match';
import { fixedSource, isDebtPayment, isOneTimePayment, msiAsFixedExpense } from '../fixed-expenses';
import { msiPlanAsFixedExpense } from '../msi';
import { payoffAsFixedExpenses } from '../payoff';
import { periodOf } from '../period';
import { autoCharges, periodTotals, registeredChargeKeys, spendingByCategory } from '../spending';
import type { CreditCard, FixedExpense, MsiPlan, Transaction } from '../types';
import { inc, MONTHLY, stateWith } from './helpers';

const TODAY = '2026-12-09';
const DEC = periodOf('2026-12-01', MONTHLY);
const bbva: CreditCard = {
  id: 'c',
  name: 'BBVA',
  label: 'Azul',
  cutoffDay: 20,
  paymentDay: 10,
  creditLimitCents: 5000000,
  statementBalanceCents: 300000,
  statementCutoff: '2026-11-20',
  minPaymentCents: 45000,
};
const nu: CreditCard = { id: 'n', name: 'Nu', cutoffDay: 1, paymentDay: 20, creditLimitCents: 1000000, statementBalanceCents: 0 };
const gym: FixedExpense = { id: 'gym', name: 'Gym', amountCents: 50000, categoryId: 'salud', frequency: 'monthly', anchorDate: '2026-11-05', cardId: 'c', source: 'expense' };
const renta: FixedExpense = { id: 'renta', name: 'Renta', amountCents: 350000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-11-01' };
const iphone: MsiPlan = { id: 'ip', cardId: 'c', name: 'iPhone', totalCents: 1200000, months: 12, firstDue: '2026-12-10', categoryId: 'otros' };
const coche: FixedExpense = {
  id: 'auto',
  name: 'Crédito del auto',
  amountCents: 620000,
  categoryId: 'transporte',
  frequency: 'monthly',
  anchorDate: '2026-12-15',
  endDate: '2028-06-15',
  source: 'loan',
};

const base = (p: Parameters<typeof stateWith>[0] = {}) => stateWith({ incomes: [inc({ amountCents: 4000000 })], cards: [bbva, nu], fixedExpenses: [gym, renta], ...p });

describe('A: de dónde sale cada pago fijo', () => {
  it('lo guardado manda; los datos viejos se deducen', () => {
    expect(fixedSource(coche)).toBe('loan');
    expect(fixedSource(renta)).toBe('expense');
    expect(fixedSource({ ...renta, cardId: 'c', endDate: '2027-01-01' })).toBe('msi');
    expect(fixedSource({ ...renta, endDate: renta.anchorDate })).toBe('payoff');
    expect(fixedSource(msiAsFixedExpense('Tele', 50000, 3, '2026-12-10', 'otros', 'c'))).toBe('msi');
    expect(fixedSource(msiPlanAsFixedExpense(iphone))).toBe('msi');
    const plan = { installments: [{ date: '2026-12-10', amountCents: 300000 }] } as unknown as Parameters<typeof payoffAsFixedExpenses>[0];
    expect(payoffAsFixedExpenses(plan, bbva, 'otros')[0].source).toBe('payoff');
  });

  it('el último pago de un préstamo no se confunde con un pago único del plan para pagar todo', () => {
    const ultimo = { ...coche, anchorDate: '2026-12-15', endDate: '2026-12-15' };
    expect(isOneTimePayment(ultimo)).toBe(false);
    expect(isDebtPayment(ultimo)).toBe(true);
    expect(isDebtPayment(renta)).toBe(false);
  });

  it('un préstamo no es un cargo a tarjeta aunque tenga tarjeta', () => {
    const s = base({ fixedExpenses: [{ ...coche, cardId: 'c' }] });
    expect(autoCharges(s, DEC)).toEqual([]);
  });
});

describe('B: avisar si un pago fijo ya se aparta solo', () => {
  const ask = (name: string, amountCents: number, cardId?: string, p = {}) => debtLookalikes(base({ msiPlans: [iphone], ...p }), { name, amountCents, cardId }, TODAY);

  it('detecta el pago de una tarjeta por nombre, etiqueta o palabras de tarjeta', () => {
    expect(ask('Pago BBVA', 123400).map((l) => l.name)).toEqual(['BBVA']);
    expect(ask('pago de la azul', 123400).map((l) => l.name)).toEqual(['BBVA']);
    expect(ask('Pago Tarjeta', 123400).map((l) => l.kind)).toEqual(['card', 'card']);
    expect(ask('Pago Crédito', 123400)[0].message).toContain('se contaría dos veces');
  });

  it('detecta el pago de una tarjeta por monto (pago planeado o mínimo, ±5%)', () => {
    expect(ask('Banco', 300000).map((l) => l.name)).toEqual(['BBVA']);
    expect(ask('Banco', 46000).map((l) => l.name)).toEqual(['BBVA']);
    expect(ask('Banco', 47500)).toEqual([]);
  });

  it('si se paga con tarjeta no es el pago de una tarjeta', () => {
    expect(ask('Tarjeta de regalo', 300000, 'n')).toEqual([]);
  });

  it('detecta una compra a meses repetida por nombre o mensualidad', () => {
    expect(ask('iphone', 999, 'c').map((l) => l.kind)).toEqual(['msi']);
    expect(ask('Celular', 100000, 'c')[0].message).toBe('Ya tienes «iPhone (a meses)» a meses: $1,000.00 al mes con BBVA. Esa mensualidad ya se cuenta sola.');
    // Con otra tarjeta no es la misma compra.
    expect(ask('Celular', 100000, 'n')).toEqual([]);
  });

  it('una compra a meses sin tarjeta conocida o ya terminada', () => {
    const viejo: FixedExpense = { ...renta, id: 'v', name: 'Sala', cardId: 'x', endDate: '2026-10-01', source: 'msi' };
    const vivo: FixedExpense = { ...renta, id: 'w', name: 'Sala', cardId: 'x', endDate: '2027-10-01', source: 'msi' };
    expect(ask('Sala', 1, 'x', { fixedExpenses: [viejo] })).toEqual([]);
    expect(ask('Sala', 1, undefined, { fixedExpenses: [vivo], cards: [] })[0].message).toContain('al mes. Esa');
  });

  it('detecta un préstamo por nombre o mensualidad', () => {
    expect(ask('Auto', 620000, undefined, { fixedExpenses: [coche], cards: [] })[0].message).toBe(
      'Ya tienes el préstamo «Crédito del auto» con pagos de $6,200.00. Ese pago ya se aparta solo.',
    );
    expect(ask('crédito del auto', 1, undefined, { fixedExpenses: [coche], cards: [] }).map((l) => l.kind)).toEqual(['loan']);
  });

  it('lo que no se parece a nada no pregunta', () => {
    expect(ask('Netflix', 21900, undefined, { msiPlans: [] })).toEqual([]);
    expect(
      lookalikeMessage([
        { kind: 'card', name: 'a', message: 'uno' },
        { kind: 'msi', name: 'b', message: 'dos' },
      ]),
    ).toBe('uno\n\ndos');
  });

  it('normaliza nombres y compara montos', () => {
    expect(normalizeName('  Pago BBVA (1/6) ¡Crédito!')).toBe('pago bbva 1 6 credito');
    expect(nearAmount(105, 0)).toBe(false);
    expect(nearAmount(150, 100)).toBe(true);
    expect(nearAmount(1050, 1000)).toBe(true);
    expect(nearAmount(1200, 1000)).toBe(false);
    expect(nearAmount(10600, 10000)).toBe(false);
  });
});

describe('C: un cargo automático registrado a mano cuenta una sola vez', () => {
  const manual: Omit<Transaction, 'id'> = { date: '2026-12-06', type: 'expense', amountCents: 51000, categoryId: 'otros', cardId: 'c' };

  it('encuentra el cargo del gym: misma tarjeta, monto parecido, a pocos días', () => {
    const m = findChargeMatch(base(), manual);
    expect(m?.key).toBe('gym@2026-12-05');
    expect(m && chargeMatchText(m, base())).toBe('Gym se cobra solo a BBVA el 5 dic por $500.00.');
    expect(m && chargeMatchText(m, { cards: [] })).toContain('a tu tarjeta');
  });

  it('no lo confunde con otra tarjeta, otro monto, otra fecha, una devolución o un pago', () => {
    const s = base();
    expect(findChargeMatch(s, { ...manual, cardId: 'n' })).toBeNull();
    expect(findChargeMatch(s, { ...manual, amountCents: 60000 })).toBeNull();
    expect(findChargeMatch(s, { ...manual, date: '2026-12-15' })).toBeNull();
    expect(findChargeMatch(s, { ...manual, isRefund: true })).toBeNull();
    expect(findChargeMatch(s, { ...manual, cardId: undefined })).toBeNull();
    expect(findChargeMatch(s, { ...manual, type: 'card_payment' })).toBeNull();
  });

  it('un cargo que ya registraste no se vuelve a ofrecer, salvo al editar ese mismo movimiento', () => {
    const ya: Transaction = { ...manual, id: 't1', autoChargeKey: 'gym@2026-12-05' };
    const s = base({ transactions: [ya] });
    expect(findChargeMatch(s, manual)).toBeNull();
    expect(findChargeMatch(s, manual, 't1')?.key).toBe('gym@2026-12-05');
  });

  it('prefiere el más cercano en fecha y luego en monto', () => {
    const otro: FixedExpense = { ...gym, id: 'yoga', name: 'Yoga', amountCents: 50500, anchorDate: '2026-11-05' };
    expect(findChargeMatch(base({ fixedExpenses: [gym, otro] }), manual)?.name).toBe('Yoga');
    const antes: FixedExpense = { ...gym, id: 'clases', name: 'Clases', anchorDate: '2026-11-03' };
    expect(findChargeMatch(base({ fixedExpenses: [antes, gym] }), manual)?.name).toBe('Gym');
  });

  it('una mensualidad MSI registrada a mano también se junta; la compra a MSI no se junta consigo', () => {
    const compra: Transaction = { id: 'buy', date: '2026-11-25', type: 'expense', amountCents: 1200000, categoryId: 'otros', cardId: 'c' };
    const s = base({ msiPlans: [{ ...iphone, transactionId: 'buy' }], transactions: [compra] });
    expect(findChargeMatch(s, { ...manual, date: '2026-12-10', amountCents: 100000 })?.key).toBe('ip@2026-12-10');
    expect(findChargeMatch(s, { ...manual, date: '2026-12-10', amountCents: 100000 }, 'buy')).toBeNull();
  });

  it('ya junto, el gym cuenta una vez en Pagos fijos, en su categoría, en el mes y en la tarjeta', () => {
    const linked: Transaction = { ...manual, id: 't1', amountCents: 50000, categoryId: 'salud', autoChargeKey: 'gym@2026-12-05' };
    const s = base({ transactions: [linked] });
    const solo = base();
    expect(registeredChargeKeys(s.transactions)).toEqual(new Set(['gym@2026-12-05']));
    expect(autoCharges(s, DEC)).toEqual([]);
    const fixedSpent = (x: typeof s) => computeBudget(x, DEC, TODAY).buckets.find((b) => b.key === 'fixed')?.spentCents;
    // Sigue gastando Pagos fijos (no Para gastar), igual que cuando se cobra solo.
    expect(fixedSpent(s)).toBe(fixedSpent(solo));
    expect(computeBudget(s, DEC, TODAY).free.spentCents).toBe(0);
    expect(spendingByCategory(s, DEC).find((c) => c.categoryId === 'salud')?.amountCents).toBe(50000);
    expect(periodTotals(s.transactions, DEC, s).expenseCents).toBe(periodTotals([], DEC, solo).expenseCents);
    expect(periodTotals(s.transactions, DEC).expenseCents).toBe(50000);
    expect(cardStatus(bbva, s.transactions, TODAY, s).currentPeriodChargesCents).toBe(cardStatus(bbva, [], TODAY, solo).currentPeriodChargesCents);
  });

  it('un vínculo sigue si el gasto sigue con la misma tarjeta; si no, se suelta', () => {
    const s = base();
    expect(keepChargeLink(s, manual, 'gym@2026-12-05')).toBe('gym@2026-12-05');
    expect(keepChargeLink(s, { ...manual, cardId: 'n' }, 'gym@2026-12-05')).toBeUndefined();
    expect(keepChargeLink(s, { ...manual, type: 'income' }, 'gym@2026-12-05')).toBeUndefined();
    expect(keepChargeLink(s, manual, 'borrado@2026-12-05')).toBeUndefined();
    expect(keepChargeLink(s, manual, undefined)).toBeUndefined();
  });

  it('solo un gasto ocupa un cargo', () => {
    const raro: Transaction = { id: 'r', date: '2026-12-06', type: 'income', amountCents: 1, autoChargeKey: 'gym@2026-12-05' };
    expect(registeredChargeKeys([raro]).size).toBe(0);
    expect(registeredChargeKeys().size).toBe(0);
  });
});
