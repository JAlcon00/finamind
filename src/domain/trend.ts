import { addMonths, dateOf, daysInMonth, ymOf } from './dates';
import { periodTotals } from './spending';
import type { ISODate, Transaction } from './types';

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export interface MonthTrend {
  label: string;
  incomeCents: number;
  expenseCents: number;
  savingCents: number;
}

/** FM-19 (RF-64): ingresos, gastos y ahorro de los últimos `months` meses, del más viejo al actual. */
export function monthlyTrend(txs: Transaction[], today: ISODate, months = 6): MonthTrend[] {
  const current = ymOf(today);
  return Array.from({ length: months }, (_, i) => {
    const ym = addMonths(current, i - months + 1);
    const totals = periodTotals(txs, { start: dateOf(ym.year, ym.month, 1), end: dateOf(ym.year, ym.month, daysInMonth(ym.year, ym.month)) });
    return { label: MONTHS[ym.month - 1], ...totals };
  });
}

export const DASHBOARD_CARDS = ['kpis', 'health', 'buckets', 'trend', 'upcoming', 'cards', 'donut', 'accounts'] as const;
export type DashboardCardKey = (typeof DASHBOARD_CARDS)[number];

export interface DashboardLayout {
  order: DashboardCardKey[];
  hidden: DashboardCardKey[];
}

export const DEFAULT_LAYOUT: DashboardLayout = { order: [...DASHBOARD_CARDS], hidden: [] };

/** Normaliza un orden guardado: quita claves desconocidas y agrega al final las nuevas. */
export function normalizeLayout(saved: Partial<DashboardLayout> | undefined): DashboardLayout {
  const known = new Set<string>(DASHBOARD_CARDS);
  const order = (saved?.order ?? []).filter((k, i, a) => known.has(k) && a.indexOf(k) === i);
  for (const k of DASHBOARD_CARDS) if (!order.includes(k)) order.push(k);
  return { order, hidden: (saved?.hidden ?? []).filter((k) => known.has(k)) };
}

/** Mueve una tarjeta `delta` posiciones (sin salirse de la lista). */
export function moveCard(layout: DashboardLayout, key: DashboardCardKey, delta: number): DashboardLayout {
  const from = layout.order.indexOf(key);
  const to = Math.min(layout.order.length - 1, Math.max(0, from + delta));
  if (from < 0 || from === to) return layout;
  const order = [...layout.order];
  order.splice(to, 0, ...order.splice(from, 1));
  return { ...layout, order };
}

export function toggleCard(layout: DashboardLayout, key: DashboardCardKey): DashboardLayout {
  const hidden = layout.hidden.includes(key) ? layout.hidden.filter((k) => k !== key) : [...layout.hidden, key];
  return { ...layout, hidden };
}
