import { lastCutoffOn, paymentDueAfter } from './card-cycle';
import { addDays } from './dates';
import type { CreditCard, ISODate, Transaction } from './types';

/** Día hasta el que el saldo capturado ya trae los cargos de pagos fijos: el de la captura o, sin él, su corte. */
export function balanceIncludesUntil(card: CreditCard): ISODate | undefined {
  return card.balanceAsOf ?? card.statementCutoff;
}

/**
 * El cargo de un pago fijo (gym) cobrado hasta el día en que capturaste «¿Cuánto debes hoy?» ya viene
 * en ese saldo: no se suma otra vez. Las mensualidades MSI siguen su propia regla (fecha límite).
 */
export function inCapturedBalance(card: CreditCard, c: { date: ISODate; installment: boolean }): boolean {
  const until = balanceIncludesUntil(card);
  return !c.installment && !!until && c.date <= until;
}

/** Un gasto registrado a mano como el cargo de un pago fijo que ya venía en el saldo capturado. */
export function linkedToCapturedCharge(card: CreditCard, t: Transaction): boolean {
  const date = t.autoChargeKey?.split('@')[1];
  return !!date && inCapturedBalance(card, { date, installment: false });
}

/**
 * Último día cuyos movimientos registrados ya vienen en el saldo capturado: el anterior a la captura.
 * Lo que anotas el mismo día que capturas sí cuenta (no sabemos si el banco ya lo trae).
 */
export function txsIncludedUntil(card: CreditCard): ISODate | undefined {
  if (!card.balanceAsOf || !card.statementCutoff || card.balanceAsOf <= card.statementCutoff) return card.statementCutoff;
  return addDays(card.balanceAsOf, -1);
}

/**
 * «¿Cuánto debes hoy?» capturado después de la fecha límite de su corte: el estado de cuenta de ese corte
 * ya se pagó (o ya venció), así que lo que marca el banco hoy son compras del ciclo en curso. Va al
 * siguiente estado de cuenta, no a uno vencido. (Jesús capturó el 12 de dic con corte el 20 y pago el 1.)
 */
export function capturedAfterDue(card: CreditCard): boolean {
  if (!card.balanceAsOf || !card.statementCutoff) return false;
  return card.balanceAsOf > paymentDueAfter(card.statementCutoff, card.paymentDay);
}

/**
 * Última fecha límite cuyas mensualidades (MSI) ya vienen en el saldo capturado: la del corte anterior a
 * la captura. Una mensualidad que entra a un corte posterior a la captura todavía no está en ese saldo.
 * Si capturaste después de esa fecha límite, ese estado ya se pagó: ninguna mensualidad viene en el saldo.
 */
export function installmentsIncludedUntil(card: CreditCard, cutoff: ISODate): ISODate | undefined {
  if (capturedAfterDue(card)) return undefined;
  return paymentDueAfter(lastCutoffOn(card.cutoffDay, cutoff), card.paymentDay);
}
