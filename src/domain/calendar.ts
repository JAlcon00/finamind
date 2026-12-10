import { cardStatus, cardStatusIn } from './cards';
import { addDays } from './dates';
import { fixedExpenseSchedule, isOneTimePayment } from './fixed-expenses';
import { incomeSchedule } from './income';
import { cardPlannedPending } from './links';
import { allFixedExpenses } from './msi';
import type { FinanceState, ISODate } from './types';

/** Prefijos de los títulos del calendario; los recordatorios los quitan para nombrar la tarjeta. */
export const CUTOFF_PREFIX = 'Día de corte de ';
export const DUE_PREFIX = 'Último día para pagar ';

export type EventKind = 'income' | 'fixed' | 'card_charge' | 'card_cutoff' | 'card_due';

export interface CalendarEvent {
  date: ISODate;
  kind: EventKind;
  title: string;
  amountCents?: number;
}

function cardEvents(state: FinanceState, today: ISODate, end: ISODate): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  for (const c of state.cards) {
    // Se recorren los ciclos que caen dentro del horizonte.
    for (let at = today; at <= end;) {
      const s = at === today ? cardStatusIn(c, state, at) : cardStatus(c, [], at);
      if (s.paymentDue >= today && s.paymentDue <= end && (at !== today || s.pendingToPayCents > 0)) {
        out.push({
          date: s.paymentDue,
          kind: 'card_due',
          title: `${DUE_PREFIX}${c.name}`,
          amountCents: at === today ? cardPlannedPending(c, s) || s.pendingToPayCents : undefined,
        });
      }
      if (s.nextCutoff <= end) out.push({ date: s.nextCutoff, kind: 'card_cutoff', title: `${CUTOFF_PREFIX}${c.name}` });
      at = s.nextCutoff;
    }
  }
  return out;
}

/** RF-13 / FM-18: calendario de próximos ingresos, gastos fijos, cortes y fechas límite. */
export function upcomingEvents(state: FinanceState, today: ISODate, days = 45): CalendarEvent[] {
  const end = addDays(today, days);
  const range = { start: today, end };
  const incomes = incomeSchedule(state.incomes, range).map((e): CalendarEvent => ({ date: e.date, kind: 'income', title: e.name, amountCents: e.amountCents }));
  // FM-36: lo que pagas desde tus cuentas es un gasto fijo; lo cargado a una tarjeta se cobra solo y se paga
  // con la tarjeta, y los pagos del plan "pagar todo" ya van en su fecha límite: no se avisan dos veces.
  const all = allFixedExpenses(state);
  const own = all.filter((fe) => !fe.cardId);
  const charged = all.filter((fe) => fe.cardId && !isOneTimePayment(fe));
  const cardName = (id: string | undefined) => state.cards.find((c) => c.id === id)?.name ?? 'tu tarjeta';
  const fixed = fixedExpenseSchedule(own, range).map((e): CalendarEvent => ({ date: e.date, kind: 'fixed', title: e.name, amountCents: e.amountCents }));
  const byId = new Map(charged.map((fe) => [fe.id, fe]));
  const charges = fixedExpenseSchedule(charged, range).map((e): CalendarEvent => ({
    date: e.date,
    kind: 'card_charge',
    title: `${e.name} · ${cardName(byId.get(e.fixedExpenseId)?.cardId)}`,
    amountCents: e.amountCents,
  }));
  const unique = new Map<string, CalendarEvent>();
  for (const e of [...incomes, ...fixed, ...charges, ...cardEvents(state, today, end)]) unique.set(`${e.date}|${e.kind}|${e.title}`, e);
  return [...unique.values()].sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
}

export interface Reminder {
  id: string;
  date: ISODate;
  title: string;
  body: string;
}

/** Formato del monto en el aviso, o `null` para no mostrar cantidades (S7: pantalla bloqueada). */
export type ReminderMoney = ((cents: number) => string) | null;

/** " (texto)" o ": texto" con el monto, o nada si no hay monto o están ocultos. */
const amount = (e: CalendarEvent, m: ReminderMoney, wrap: (s: string) => string) => (m && e.amountCents ? wrap(m(e.amountCents)) : '');

const REMINDER_TEXT: Record<EventKind, (e: CalendarEvent, money: ReminderMoney) => { title: string; body: string; daysBefore: number }> = {
  income: (e, m) => ({ title: 'Día de pago', body: `Hoy llega ${e.title}${amount(e, m, (s) => ` (${s})`)}. Anótalo para dividirlo.`, daysBefore: 0 }),
  fixed: (e, m) => ({ title: 'Hoy toca un pago fijo', body: `${e.title}${amount(e, m, (s) => `: ${s}`)}.`, daysBefore: 0 }),
  card_charge: (e, m) => ({ title: 'Cargo automático hoy', body: `${e.title}${amount(e, m, (s) => `: ${s}`)}. Se cobra solo, no lo registres.`, daysBefore: 0 }),
  card_cutoff: (e) => ({
    title: 'Mañana cierra tu tarjeta',
    body: `Mañana es el día de corte de ${e.title.replace(CUTOFF_PREFIX, '')}. Lo que compres después se cobra hasta el siguiente mes.`,
    daysBefore: 1,
  }),
  card_due: (e, m) => ({
    title: 'Hoy es el último día para pagar',
    body: `Paga ${e.title.replace(DUE_PREFIX, '')}${amount(e, m, (s) => `: ${s}`)}.`,
    daysBefore: 0,
  }),
};

/** FM-18: recordatorios locales (corte un día antes, lo demás el mismo día). Solo fechas desde hoy. */
export function reminders(events: CalendarEvent[], today: ISODate, money: ReminderMoney): Reminder[] {
  return events
    .map((e) => {
      const t = REMINDER_TEXT[e.kind](e, money);
      return { id: `${e.kind}|${e.date}|${e.title}`, date: addDays(e.date, -t.daysBefore), title: t.title, body: t.body };
    })
    .filter((r) => r.date >= today);
}
