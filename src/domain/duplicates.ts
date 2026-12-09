/**
 * Cada peso de una deuda se cuenta una sola vez. La deuda (tarjeta, MSI, préstamo) es dueña de su pago:
 * aquí se detecta cuando alguien la captura otra vez como pago fijo o registra a mano un cargo que ya
 * se cobra solo.
 */
import { cardStatusIn } from './cards';
import { addDays, daysBetween, shortDate } from './dates';
import { fixedSource } from './fixed-expenses';
import { cardPlannedPayment } from './links';
import { formatMXN } from './money';
import { allFixedExpenses, msiTransactionIds } from './msi';
import { registeredChargeKeys, scheduledAutoCharges, type AutoCharge } from './spending';
import type { FinanceState, ISODate, Transaction } from './types';

/** Minúsculas, sin acentos ni signos: "Pago BBVA (1/6)" → "pago bbva 1 6". */
export function normalizeName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Montos parecidos: a lo más 5% de diferencia (o $1 en montos chicos). */
export function nearAmount(a: number, b: number): boolean {
  return b > 0 && Math.abs(a - b) <= Math.max(100, Math.round(b * 0.05));
}

/** Palabras con las que la gente nombra el pago de una tarjeta. */
const CARD_WORDS = /\b(tarjeta|tdc|tc|pago minimo|credito)\b/;

/** Un nombre menciona al otro (como palabras completas, de 3 letras o más). */
function mentions(text: string, name: string): boolean {
  const n = normalizeName(name);
  return n.length >= 3 && ` ${text} `.includes(` ${n} `);
}

/** Dos nombres se parecen: uno contiene al otro. */
function similar(a: string, b: string): boolean {
  return mentions(normalizeName(a), b) || mentions(normalizeName(b), a);
}

export interface FixedDraft {
  name: string;
  amountCents: number;
  /** Tarjeta con la que se paga, si aplica. */
  cardId?: string;
}

export interface DebtLookalike {
  kind: 'card' | 'msi' | 'loan';
  /** Nombre de la deuda que ya tienes. */
  name: string;
  /** Explicación en lenguaje sencillo. */
  message: string;
}

/**
 * B: antes de agregar un pago fijo, ¿se parece a una deuda que ya se aparta sola?
 * - Pago de tarjeta: menciona la tarjeta, dice "tarjeta"/"crédito", o el monto es su pago planeado o mínimo.
 * - Compra a MSI: mismo nombre, o el monto es una mensualidad vigente (de la misma tarjeta, si se eligió una).
 * - Préstamo: mismo nombre o el monto es su mensualidad.
 */
export function debtLookalikes(state: FinanceState, draft: FixedDraft, today: ISODate): DebtLookalike[] {
  return [...cardLookalikes(state, draft, today), ...installmentLookalikes(state, draft, today)];
}

/** ¿Es el pago de una tarjeta? Pagar una tarjeta con esa misma tarjeta no existe: con tarjeta elegida, no. */
function cardLookalikes(state: FinanceState, draft: FixedDraft, today: ISODate): DebtLookalike[] {
  if (draft.cardId) return [];
  const text = normalizeName(draft.name);
  return state.cards
    .filter((card) => {
      const s = cardStatusIn(card, state, today);
      const amounts = [cardPlannedPayment(card, s.statementCents), card.minPaymentCents ?? 0];
      const named = mentions(text, card.name) || (!!card.label && mentions(text, card.label)) || CARD_WORDS.test(text);
      return named || amounts.some((a) => nearAmount(draft.amountCents, a));
    })
    .map((card) => ({
      kind: 'card' as const,
      name: card.name,
      message: `Tu tarjeta ${card.name} ya aparta solita lo que debes en ella. Si esto es su pago, se contaría dos veces.`,
    }));
}

/** ¿Es una mensualidad (MSI o préstamo) vigente que ya se aparta sola? */
function installmentLookalikes(state: FinanceState, draft: FixedDraft, today: ISODate): DebtLookalike[] {
  return allFixedExpenses(state)
    .filter((fe) => {
      const source = fixedSource(fe);
      if (source !== 'msi' && source !== 'loan') return false;
      if (fe.endDate && fe.endDate < today) return false;
      if (source === 'msi' && draft.cardId && fe.cardId !== draft.cardId) return false;
      return similar(draft.name, fe.name) || nearAmount(draft.amountCents, fe.amountCents);
    })
    .map((fe) => {
      if (fixedSource(fe) === 'loan')
        return { kind: 'loan' as const, name: fe.name, message: `Ya tienes el préstamo «${fe.name}» con pagos de ${formatMXN(fe.amountCents)}. Ese pago ya se aparta solo.` };
      const card = state.cards.find((c) => c.id === fe.cardId)?.name;
      return {
        kind: 'msi' as const,
        name: fe.name,
        message: `Ya tienes «${fe.name}» a meses: ${formatMXN(fe.amountCents)} al mes${card ? ` con ${card}` : ''}. Esa mensualidad ya se cuenta sola.`,
      };
    });
}

/** Texto para la pregunta "¿esto ya lo tienes?" con todas las coincidencias. */
export function lookalikeMessage(list: DebtLookalike[]): string {
  return list.map((l) => l.message).join('\n\n');
}

/**
 * C: el cargo automático que un gasto con tarjeta parece repetir: misma tarjeta, monto parecido (±5%)
 * y a lo más 5 días de distancia, y que nadie más haya registrado. El más cercano en fecha.
 * `excludeTxId`: el movimiento que se está editando (su propio vínculo no cuenta como ocupado).
 */
export function findChargeMatch(state: FinanceState, tx: Omit<Transaction, 'id'>, excludeTxId?: string): AutoCharge | null {
  if (tx.type !== 'expense' || !tx.cardId || tx.isRefund) return null;
  // La compra a MSI no es una mensualidad: es la compra que las genera.
  if (excludeTxId && msiTransactionIds(state.msiPlans).has(excludeTxId)) return null;
  const taken = registeredChargeKeys(state.transactions.filter((t) => t.id !== excludeTxId));
  const range = { start: addDays(tx.date, -5), end: addDays(tx.date, 5) };
  const gap = (c: AutoCharge) => Math.abs(daysBetween(tx.date, c.date));
  const list = scheduledAutoCharges(state, range)
    .filter((c) => c.cardId === tx.cardId && !taken.has(c.key) && nearAmount(tx.amountCents, c.amountCents))
    .sort((a, b) => gap(a) - gap(b) || Math.abs(a.amountCents - tx.amountCents) - Math.abs(b.amountCents - tx.amountCents));
  return list[0] ?? null;
}

/** "Gym se cobra solo a BBVA el 05/12 por $500.00." */
export function chargeMatchText(c: AutoCharge, state: Pick<FinanceState, 'cards'>): string {
  const card = state.cards.find((x) => x.id === c.cardId)?.name ?? 'tu tarjeta';
  return `${c.name} se cobra solo a ${card} el ${shortDate(c.date)} por ${formatMXN(c.amountCents)}.`;
}

/** El vínculo sigue valiendo solo si el movimiento sigue siendo un gasto con la tarjeta de ese cargo. */
export function keepChargeLink(state: FinanceState, tx: Omit<Transaction, 'id'>, key: string | undefined): string | undefined {
  if (!key || tx.type !== 'expense' || !tx.cardId || tx.isRefund) return undefined;
  const at = key.lastIndexOf('@');
  const date = key.slice(at + 1);
  const charge = scheduledAutoCharges(state, { start: date, end: date }).find((c) => c.key === key);
  return charge && charge.cardId === tx.cardId ? key : undefined;
}
