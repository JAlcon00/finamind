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
