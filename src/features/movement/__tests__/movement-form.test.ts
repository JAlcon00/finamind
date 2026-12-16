import { emptyState, todayISO, type Account, type FinanceState } from '@/domain';

import { buildTx, hasExtras, initialForm, isValidFor, switchKind, withPrefill } from '../movement-form';

const acc = (id: string, isDefault = false): Account => ({ id, name: id.toUpperCase(), type: 'debit', initialBalanceCents: 0, isDefault });

function state(p: Partial<FinanceState> = {}): FinanceState {
  return { ...emptyState(), accounts: [acc('nomina'), acc('diario', true)], ...p };
}

describe('formulario de movimiento rápido', () => {
  it('abre como gasto de hoy con la cuenta por defecto y sin "Más opciones" abierto', () => {
    const f = initialForm(state());
    expect(f).toMatchObject({ kind: 'expense', payWith: 'acc:diario', date: todayISO(), msiMonths: null, isRefund: false });
    expect(hasExtras(f)).toBe(false);
  });

  it('"Más opciones" se abre si hay otra fecha, una nota o una devolución', () => {
    const f = initialForm(state());
    expect(hasExtras({ ...f, date: '2020-01-01' })).toBe(true);
    expect(hasExtras({ ...f, note: ' tacos ' })).toBe(true);
    expect(hasExtras({ ...f, isRefund: true })).toBe(true);
  });

  it('mover dinero desde una cuenta propone otra cuenta de destino', () => {
    const s = state();
    const f = withPrefill(s, initialForm(s), { kind: 'transfer', from: 'nomina' });
    expect(f).toMatchObject({ kind: 'transfer', payWith: 'acc:nomina', toAccountId: 'diario' });
    expect(isValidFor({ ...f, amount: '100' }, s)).toBe(true);
    expect(buildTx({ ...f, amount: '100' }, 10000)).toMatchObject({ type: 'transfer', accountId: 'nomina', toAccountId: 'diario' });
  });

  it('una cuenta que no existe deja la de siempre', () => {
    const s = state();
    expect(withPrefill(s, initialForm(s), { kind: 'transfer', from: 'nada' }).payWith).toBe('acc:diario');
  });

  it('al pasar a ingreso se quita la devolución y una tarjeta no recibe dinero', () => {
    const s = state({ cards: [{ id: 'c', name: 'Oro', cutoffDay: 5, paymentDay: 25, creditLimitCents: 0, statementBalanceCents: 0 } as unknown as FinanceState['cards'][number]] });
    const f = { ...initialForm(s), payWith: 'card:c' as const, isRefund: true };
    expect(switchKind(s, f, 'income')).toEqual({ kind: 'income', payWith: 'acc:diario', isRefund: false });
    expect(switchKind(s, f, 'expense')).toMatchObject({ isRefund: true, payWith: 'card:c' });
  });
});
