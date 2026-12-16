import type { Option } from '@/components/form';
import { moneyText, moneyValue } from '@/components/money-input';
import {
  cardPayAccount,
  incomeAccount,
  incomeForwardAccount,
  isValidTransfer,
  linkedForward,
  msiFirstDue,
  todayISO,
  type FinanceState,
  type MsiPlan,
  type Transaction,
  type TxType,
} from '@/domain';

export type Kind = Extract<TxType, 'expense' | 'income' | 'card_payment' | 'transfer'>;

/** Arriba solo se elige entre gasto e ingreso. Pagar una tarjeta o mover dinero se abre desde la tarjeta o la cuenta. */
export const QUICK_KINDS: Option<Kind>[] = [
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Ingreso' },
];

export const KIND_LABEL: Record<Kind, string> = {
  expense: 'Gasto',
  income: 'Ingreso',
  card_payment: 'Pago de tarjeta',
  transfer: 'Movimiento entre cuentas',
};

export const isQuickKind = (k: Kind) => k === 'expense' || k === 'income';

/** Forma de pago: `acc:<id>` o `card:<id>`. */
export type PayWith = `acc:${string}` | `card:${string}`;

export interface Form {
  kind: Kind;
  amount: string;
  categoryId?: string;
  payWith?: PayWith;
  incomeId: string;
  cardId?: string;
  isRefund: boolean;
  date: string;
  note: string;
  /** FM-14: meses sin intereses (null = de contado). */
  msiMonths: number | null;
  /** Entre cuentas: cuenta a la que llega el dinero. */
  toAccountId?: string;
  /** Ingreso: cuenta a la que lo pasas en cuanto llega (sin valor = se queda donde cae). */
  forwardTo?: string;
}

export type SetForm = (patch: Partial<Form>) => void;

export interface Prefill {
  kind?: Kind;
  cardId?: string;
  amount?: string;
  /** Entre cuentas: cuenta de la que sale el dinero. */
  from?: string;
}

function defaultAccount(state: FinanceState): string | undefined {
  return state.accounts.find((a) => a.isDefault)?.id ?? state.accounts[0]?.id;
}

function initialPayWith(state: FinanceState, tx?: Transaction): PayWith | undefined {
  if (tx?.type === 'expense' && tx.cardId) return `card:${tx.cardId}`;
  const acc = tx ? tx.accountId : defaultAccount(state);
  return acc ? `acc:${acc}` : undefined;
}

/** Al registrar un ingreso se propone el primer ingreso fijo (p. ej. el sueldo), no "Extra". */
function defaultIncome(state: FinanceState): string {
  return state.incomes.find((i) => i.active && i.frequency !== 'once')?.id ?? 'variable';
}

/** Cuenta a la que se propone pasar el ingreso: la que ligaste a ese ingreso fijo. */
export function forwardOf(state: FinanceState, incomeId: string): string | undefined {
  const income = state.incomes.find((i) => i.id === incomeId);
  return income ? incomeForwardAccount(income, state.accounts)?.id : undefined;
}

/** Entre cuentas: se propone una cuenta distinta de la de origen. */
export function otherAccount(state: FinanceState, payWith: PayWith | undefined): string | undefined {
  return state.accounts.find((a) => `acc:${a.id}` !== payWith)?.id;
}

function newForm(state: FinanceState): Form {
  const incomeId = defaultIncome(state);
  const payWith = initialPayWith(state);
  return {
    kind: 'expense',
    amount: '',
    payWith,
    incomeId,
    cardId: state.cards[0]?.id,
    isRefund: false,
    date: todayISO(),
    note: '',
    msiMonths: null,
    toAccountId: otherAccount(state, payWith),
    forwardTo: forwardOf(state, incomeId),
  };
}

export function initialForm(state: FinanceState, tx?: Transaction): Form {
  if (!tx) return newForm(state);
  const payWith = initialPayWith(state, tx);
  return {
    kind: tx.type as Kind,
    amount: moneyText(tx.amountCents),
    categoryId: tx.categoryId,
    payWith,
    incomeId: tx.incomeId ?? 'variable',
    cardId: tx.type === 'card_payment' ? tx.cardId : state.cards[0]?.id,
    isRefund: tx.isRefund ?? false,
    date: tx.date,
    note: tx.description ?? '',
    msiMonths: state.msiPlans.find((p) => p.transactionId === tx.id)?.months ?? null,
    toAccountId: tx.type === 'transfer' ? tx.toAccountId : otherAccount(state, payWith),
    forwardTo: linkedForward(state, tx.id)?.toAccountId,
  };
}

/**
 * Cuenta ligada que se propone: la del ingreso (donde te depositan) o la de la tarjeta
 * (desde donde la pagas). Sin vínculo se queda la que ya estaba elegida.
 */
export function linkedPayWith(state: FinanceState, f: Pick<Form, 'kind' | 'incomeId' | 'cardId' | 'payWith'>): PayWith | undefined {
  const income = f.kind === 'income' ? state.incomes.find((i) => i.id === f.incomeId) : undefined;
  const card = f.kind === 'card_payment' ? state.cards.find((c) => c.id === f.cardId) : undefined;
  const acc = (income && incomeAccount(income, state.accounts)) || (card && cardPayAccount(card, state.accounts));
  if (acc) return `acc:${acc.id}`;
  // Una tarjeta de crédito no sirve para recibir un ingreso ni para pagar otra tarjeta.
  return f.kind !== 'expense' && f.payWith?.startsWith('card:') ? initialPayWith(state) : f.payWith;
}

/** Pago de tarjeta (desde el detalle de la tarjeta, con el monto planeado) o movimiento entre cuentas (desde la cuenta). */
export function withPrefill(state: FinanceState, f: Form, p: Prefill): Form {
  if (p.kind === 'transfer') {
    const payWith: PayWith | undefined = p.from && state.accounts.some((a) => a.id === p.from) ? `acc:${p.from}` : f.payWith;
    return { ...f, kind: 'transfer', payWith, toAccountId: otherAccount(state, payWith) };
  }
  if (p.kind !== 'card_payment') return f;
  const cents = Number(p.amount);
  const next: Form = { ...f, kind: 'card_payment', cardId: p.cardId ?? f.cardId, amount: cents > 0 ? moneyText(cents) : f.amount };
  return { ...next, payWith: linkedPayWith(state, next) };
}

/** Plan MSI que corresponde al formulario, o null si no aplica. */
export function msiPlanFor(f: Form, cents: number, state: FinanceState): Omit<MsiPlan, 'id' | 'transactionId'> | null {
  const card = f.payWith?.startsWith('card:') ? state.cards.find((c) => `card:${c.id}` === f.payWith) : undefined;
  if (f.kind !== 'expense' || f.isRefund || !card || !f.msiMonths || !f.categoryId) return null;
  const name = f.note.trim() || state.categories.find((c) => c.id === f.categoryId)?.name || 'Compra';
  return { cardId: card.id, name, totalCents: cents, months: f.msiMonths, firstDue: msiFirstDue(card, f.date), categoryId: f.categoryId };
}

export function buildTx(f: Form, cents: number): Omit<Transaction, 'id'> {
  const [via, id] = (f.payWith ?? '').split(':');
  const base = { date: f.date, amountCents: cents, description: f.note.trim() || undefined, accountId: via === 'acc' ? id : undefined };
  if (f.kind === 'expense') return { ...base, type: f.kind, categoryId: f.categoryId, cardId: via === 'card' ? id : undefined, isRefund: f.isRefund };
  if (f.kind === 'income') return { ...base, type: f.kind, incomeId: f.incomeId === 'variable' ? undefined : f.incomeId };
  if (f.kind === 'transfer') return { ...base, type: f.kind, toAccountId: f.toAccountId };
  return { ...base, type: f.kind, cardId: f.cardId };
}

function isValid(f: Form): boolean {
  if (moneyValue(f.amount) === null) return false;
  if (f.kind === 'expense') return !!f.categoryId;
  if (f.kind === 'card_payment') return !!f.cardId;
  return true;
}

/** Entre cuentas necesita dos cuentas distintas. */
export function isValidFor(f: Form, state: FinanceState): boolean {
  if (!isValid(f)) return false;
  return f.kind !== 'transfer' || isValidTransfer(state.accounts, f.payWith?.replace('acc:', ''), f.toAccountId);
}

/** "Más opciones" se abre solo si ya tiene algo distinto de lo normal (otra fecha, una nota o una devolución). */
export function hasExtras(f: Form): boolean {
  return f.date !== todayISO() || f.note.trim() !== '' || f.isRefund;
}

/** Al cambiar entre Gasto e Ingreso se propone la cuenta ligada y se quita lo que no aplica. */
export function switchKind(state: FinanceState, f: Form, kind: Kind): Partial<Form> {
  return { kind, payWith: linkedPayWith(state, { ...f, kind }), isRefund: kind === 'expense' ? f.isRefund : false };
}
