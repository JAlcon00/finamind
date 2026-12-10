import type { ISODate } from './types';

export interface YM {
  year: number;
  month: number; // 1-12
}

export const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(): ISODate {
  return toISO(new Date());
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Día del mes acotado al último día (31 en febrero → 28/29). */
export function clampDay(year: number, month: number, day: number): number {
  return Math.min(Math.max(1, day), daysInMonth(year, month));
}

export function dateOf(year: number, month: number, day: number): ISODate {
  return `${year}-${pad(month)}-${pad(clampDay(year, month, day))}`;
}

export function ymOf(s: ISODate): YM {
  const [year, month] = s.split('-').map(Number);
  return { year, month };
}

export function dayOf(s: ISODate): number {
  return Number(s.slice(8, 10));
}

export function monthIndex(ym: YM): number {
  return ym.year * 12 + (ym.month - 1);
}

export function addMonths(ym: YM, n: number): YM {
  const idx = monthIndex(ym) + n;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

/** Días entre dos fechas (b − a). Usa UTC para no depender del horario de verano. */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round(utcDays(b) - utcDays(a));
}

function utcDays(s: ISODate): number {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Día de la semana: 0 = domingo. */
export function weekdayOf(s: ISODate): number {
  return parseISO(s).getDay();
}

/** Meses del calendario que toca un rango (inclusivo). */
export function monthsInRange(start: ISODate, end: ISODate): YM[] {
  const out: YM[] = [];
  const last = monthIndex(ymOf(end));
  for (let ym = ymOf(start); monthIndex(ym) <= last; ym = addMonths(ym, 1)) out.push(ym);
  return out;
}

export function inRange(date: ISODate, start: ISODate, end: ISODate): boolean {
  return date >= start && date <= end;
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const monthLabel = (ym: YM) => `${MONTHS[ym.month - 1]} ${ym.year}`;

/** dd/mm/aaaa (RNF-07). */
export function formatDate(s: ISODate): string {
  return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
}

export function shortDate(s: ISODate): string {
  return `${dayOf(s)} ${MONTHS[ymOf(s).month - 1].slice(0, 3)}`;
}

/** "1 día", "3 días" (nunca "1 días"). */
export const daysWord = (n: number): string => `${n} ${Math.abs(n) === 1 ? 'día' : 'días'}`;

/** "hoy", "mañana" o "en 3 días", para fechas que vienen. */
export function inDays(n: number): string {
  if (n <= 0) return 'hoy';
  if (n === 1) return 'mañana';
  return `en ${n} días`;
}
