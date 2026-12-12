import { accountBalances } from './accounts';
import { cardStatusIn } from './cards';
import { fixedExpenseSchedule } from './fixed-expenses';
import { goalProgress } from './goals';
import { loanStatus } from './loans';
import { sum } from './money';
import { allFixedExpenses } from './msi';
import { txsInRange, type CategorySpending } from './spending';
import type { DateRange, FinanceState, ISODate } from './types';

/**
 * Lo que capturaste en el onboarding, listo para el Inicio. Recién terminado el onboarding todavía no hay
 * movimientos y casi todo saldría en $0: con esto los widgets muestran desde el primer día tu dinero, tus
 * deudas, lo que llevas guardado y tus pagos fijos, hasta que empieces a anotar.
 */
export interface StartingPoint {
  /** Aún no anotas nada en el periodo: los widgets muestran tus cifras de inicio y lo planeado. */
  fresh: boolean;
  /** Lo que tienes hoy en tus cuentas (efectivo, débito, banco). */
  cashCents: number;
  /** Lo que debes hoy: tarjetas (incluye MSI que faltan) y préstamos. */
  debtCents: number;
  /** Lo que llevas guardado en tus metas. */
  savedCents: number;
}

export function startingPoint(state: FinanceState, range: DateRange, today: ISODate): StartingPoint {
  const cards = state.cards.map((c) => cardStatusIn(c, state, today));
  const cardDebt = sum(cards.map((s) => s.pendingToPayCents + s.currentPeriodChargesCents + s.msiPendingCents));
  const loanDebt = sum(state.loans.map((l) => loanStatus(l, today).balanceCents));
  return {
    fresh: txsInRange(state.transactions, range).length === 0,
    cashCents: sum(accountBalances(state.accounts, state.transactions).map((r) => r.balanceCents)),
    debtCents: Math.max(0, cardDebt) + loanDebt,
    savedCents: sum(state.goals.map((g) => goalProgress(state, g, today).savedCents)),
  };
}

/**
 * Pagos fijos del periodo agrupados por categoría (renta, préstamos, MSI…), de mayor a menor.
 * Mientras no hay gastos anotados, "¿En qué gastas?" muestra a dónde se va a ir tu dinero.
 */
export function committedByCategory(state: FinanceState, range: DateRange): CategorySpending[] {
  const all = allFixedExpenses(state);
  const categoryOf = new Map(all.map((fe) => [fe.id, fe.categoryId]));
  const totals = new Map<string, number>();
  for (const p of fixedExpenseSchedule(all, range)) {
    const k = categoryOf.get(p.fixedExpenseId) as string;
    totals.set(k, (totals.get(k) ?? 0) + p.amountCents);
  }
  return [...totals.entries()]
    .filter(([, amountCents]) => amountCents > 0)
    .map(([categoryId, amountCents]) => {
      const c = state.categories.find((x) => x.id === categoryId);
      return { categoryId, name: c?.name ?? 'Sin categoría', color: c?.color ?? '#94a3b8', amountCents };
    })
    .sort((a, b) => b.amountCents - a.amountCents);
}
