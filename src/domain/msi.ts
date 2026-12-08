import { cutoffOnOrAfter, paymentDueAfter } from './card-cycle';
import { addMonths, dateOf, dayOf, ymOf } from './dates';
import type { CreditCard, FixedExpense, ISODate, MsiPlan } from './types';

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

/** Ids de los movimientos de compra que tienen plan MSI: no se cobran completos en el estado de cuenta. */
export function msiTransactionIds(plans: MsiPlan[]): Set<string> {
  return new Set(plans.flatMap((p) => (p.transactionId ? [p.transactionId] : [])));
}

/** Mensualidades de los planes de una tarjeta con fecha en (desde, hasta]. */
export function msiInstallmentsBetween(plans: MsiPlan[], cardId: string, from: ISODate, to: ISODate): number {
  return plans
    .filter((p) => p.cardId === cardId)
    .flatMap((p) => msiInstallments(p))
    .filter((i) => i.date > from && i.date <= to)
    .reduce((a, i) => a + i.amountCents, 0);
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
