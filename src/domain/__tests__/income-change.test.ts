import { computeBudget } from '../budget';
import { payoffAvailableByMonth, payoffPlanForCard } from '../payoff';
import { amountForRange, amountOn, incomePerPeriod, incomeSchedule, payDateChoices, periodIncome, withAmountChange } from '../income';
import { periodOf } from '../period';
import { monthStatement } from '../statement';
import { MONTHLY, inc, stateWith } from './helpers';

const month = (ym: string) => periodOf(`${ym}-01`, MONTHLY);

// Sueldo quincenal de $10,000 (15 y último día). Ascenso: $12,000 desde el pago del 15 de enero de 2027.
const sueldo = inc({ frequency: 'semimonthly', amountCents: 1000000, startDate: '2026-01-15' });
const ascenso = { ...sueldo, ...withAmountChange(sueldo, '2027-01-15', 1200000) };

describe('Me subieron el sueldo: monto nuevo desde una fecha', () => {
  it('guarda el cambio sin tocar el monto de antes', () => {
    expect(ascenso.amountCents).toBe(1000000);
    expect(ascenso.amountChanges).toEqual([{ from: '2027-01-15', amountCents: 1200000 }]);
  });

  it('los pagos antes de la fecha conservan el monto de antes', () => {
    expect(amountOn(ascenso, '2026-12-31')).toBe(1000000);
    expect(amountOn(ascenso, '2027-01-14')).toBe(1000000);
    expect(amountOn(ascenso, '2027-01-15')).toBe(1200000);
    expect(incomeSchedule([ascenso], month('2027-01')).map((e) => e.amountCents)).toEqual([1200000, 1200000]);
    expect(incomeSchedule([ascenso], month('2026-12')).map((e) => e.amountCents)).toEqual([1000000, 1000000]);
  });

  it('el mes del cambio usa el monto nuevo solo en los pagos desde esa fecha', () => {
    const mid = { ...sueldo, ...withAmountChange(sueldo, '2027-01-31', 1200000) };
    expect(amountForRange(mid, month('2027-01'))).toBe(1100000);
    expect(incomeSchedule([mid], month('2027-01')).map((e) => e.amountCents)).toEqual([1000000, 1200000]);
    expect(monthStatement(stateWith({ incomes: [mid] }), '2027-01-01').incomes[0].expectedCents).toBe(2200000);
  });

  it('el presupuesto y la división de tu dinero cambian desde esa fecha, no antes', () => {
    expect(periodIncome([ascenso], [], month('2026-12'), MONTHLY).projected).toBe(2000000);
    expect(periodIncome([ascenso], [], month('2027-01'), MONTHLY).projected).toBe(2400000);
    expect(incomePerPeriod(ascenso, MONTHLY, month('2027-02'))).toBe(2400000);
    const s = stateWith({ incomes: [ascenso] });
    expect(computeBudget(s, month('2026-12'), '2026-12-10').incomeCents).toBe(2000000);
    expect(computeBudget(s, month('2027-01'), '2027-01-10').incomeCents).toBe(2400000);
  });

  it('sin pagos en el rango vale el monto del inicio del rango', () => {
    const mensual = inc({ amountCents: 1000000, startDate: '2026-01-20' });
    const sube = { ...mensual, ...withAmountChange(mensual, '2027-01-20', 1500000) };
    expect(amountForRange(sube, { start: '2027-01-01', end: '2027-01-07' })).toBe(1000000);
    expect(amountForRange(sube, { start: '2027-01-22', end: '2027-01-28' })).toBe(1500000);
  });

  it('el estado del mes muestra el monto vigente y su promedio', () => {
    const line = monthStatement(stateWith({ incomes: [ascenso] }), '2027-02-01').incomes[0];
    expect(line.amountCents).toBe(1200000);
    expect(line.monthlyAverageCents).toBe(2400000);
  });

  it('un segundo cambio reemplaza los que eran para esa fecha o después', () => {
    const otro = { ...ascenso, ...withAmountChange(ascenso, '2027-03-15', 1300000) };
    expect(otro.amountChanges).toHaveLength(2);
    const corrige = { ...otro, ...withAmountChange(otro, '2027-01-31', 1250000) };
    expect(corrige.amountChanges).toEqual([
      { from: '2027-01-15', amountCents: 1200000 },
      { from: '2027-01-31', amountCents: 1250000 },
    ]);
  });

  it('si el monto es igual al que ya aplicaba, no anota nada nuevo', () => {
    expect(withAmountChange(ascenso, '2027-02-15', 1200000).amountChanges).toEqual(ascenso.amountChanges);
    expect(withAmountChange(sueldo, '2026-06-15', 1000000).amountChanges).toEqual([]);
  });

  it('un cambio desde el primer pago corrige el monto original', () => {
    expect(withAmountChange(ascenso, '2026-01-15', 900000)).toEqual({ amountCents: 900000, amountChanges: [] });
  });

  it('propone el último pago que llegó y los siguientes', () => {
    expect(payDateChoices(sueldo, '2026-12-09')).toEqual(['2026-11-30', '2026-12-15', '2026-12-31', '2027-01-15']);
    expect(payDateChoices(sueldo, '2026-12-15', 1)).toEqual(['2026-12-15', '2026-12-31']);
  });
});

describe('Me subieron el sueldo: plan para dejar de deber', () => {
  const card = { id: 'c', name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 5000000, statementBalanceCents: 2000000, minPaymentCents: 100000 };
  const base = inc({ amountCents: 3000000, startDate: '2026-01-01' });
  const history = [{ id: '1', date: '2026-11-05', type: 'expense' as const, amountCents: 2600000, categoryId: 'comida' }];
  const state = (i: typeof base) => stateWith({ settings: MONTHLY, cards: [card], incomes: [i], transactions: history });

  it('sin cambios futuros el disponible es el mismo cada mes', () => {
    expect(payoffAvailableByMonth(state(base), '2026-12-15')).toEqual([400000]);
  });

  it('desde el mes del aumento el plan cuenta con más dinero y termina antes', () => {
    const sube = { ...base, ...withAmountChange(base, '2027-02-01', 3500000) };
    expect(payoffAvailableByMonth(state(sube), '2026-12-15')).toEqual([400000, 400000, 900000, 900000]);
    // Un aumento que ya empezó no cambia la lista: ya va en el disponible de hoy.
    expect(payoffAvailableByMonth(state(sube), '2027-03-15')).toHaveLength(1);
    const antes = payoffPlanForCard(card, state(base), '2026-12-15');
    const despues = payoffPlanForCard(card, state(sube), '2026-12-15');
    expect(despues.availableMonthlyCents).toBe(400000);
    expect(despues.installments.length).toBeLessThan(antes.installments.length);
    expect(despues.installments.map((p) => p.amountCents).slice(0, 3)).toEqual([400000, 400000, 900000]);
  });
});
