import { paymentDueAfter } from './cards';
import { addMonths, dateOf, dayOf, ymOf } from './dates';
import type { CreditCard, FixedExpense, ISODate, MsiPlan } from './types';

/** Corte en el que entra una compra: el primero en o después de la fecha de compra. */
export function cutoffOnOrAfter(cutoffDay: number, date: ISODate): ISODate {
  const ym = ymOf(date);
  const same = dateOf(ym.year, ym.month, cutoffDay);
  if (same >= date) return same;
  const next = addMonths(ym, 1);
  return dateOf(next.year, next.month, cutoffDay);
}

/** RN-08: la primera mensualidad se paga en la fecha límite del corte que sigue a la compra. */
export function msiFirstDue(card: Pick<CreditCard, 'cutoffDay' | 'paymentDay'>, purchaseDate: ISODate): ISODate {
  return paymentDueAfter(cutoffOnOrAfter(card.cutoffDay, purchaseDate), card.paymentDay);
}

export interface Installment {
  n: number;
  date: ISODate;
  amountCents: number;
}

/** RN-08: mensualidad = monto ÷ meses; la última absorbe los centavos. */
export function msiInstallments(plan: Pick<MsiPlan, 'totalCents' | 'months' | 'firstDue'>): Installment[] {
  const months = Math.max(1, Math.floor(plan.months));
  const base = Math.floor(plan.totalCents / months);
  const first = ymOf(plan.firstDue);
  return Array.from({ length: months }, (_, i) => {
    const ym = addMonths(first, i);
    return {
      n: i + 1,
      date: dateOf(ym.year, ym.month, dayOf(plan.firstDue)),
      amountCents: i === months - 1 ? plan.totalCents - base * (months - 1) : base,
    };
  });
}

/** Mensualidades que faltan por pagar a partir de `today`. */
export function msiRemaining(plan: MsiPlan, today: ISODate) {
  const left = msiInstallments(plan).filter((i) => i.date >= today);
  return { count: left.length, cents: left.reduce((a, i) => a + i.amountCents, 0), next: left[0] };
}

/** Un plan MSI se reserva como gasto fijo mensual de la tarjeta hasta liquidarse (RF-43). */
export function msiPlanAsFixedExpense(plan: MsiPlan): FixedExpense {
  const list = msiInstallments(plan);
  return {
    id: `msi:${plan.id}`,
    name: `${plan.name} (MSI)`,
    amountCents: list[0].amountCents,
    categoryId: plan.categoryId,
    frequency: 'monthly',
    anchorDate: plan.firstDue,
    cardId: plan.cardId,
    endDate: list[list.length - 1].date,
  };
}

/** Gastos fijos capturados más los planes MSI vigentes. */
export function allFixedExpenses(state: { fixedExpenses: FixedExpense[]; msiPlans: MsiPlan[] }): FixedExpense[] {
  return [...state.fixedExpenses, ...state.msiPlans.map(msiPlanAsFixedExpense)];
}
