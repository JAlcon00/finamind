import { cardStatus, lastCutoffOn, paymentDueAfter } from '../cards';
import type { CreditCard } from '../types';

const card: CreditCard = { id: 'c', name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 1000000, statementBalanceCents: 300000 };

describe('FM-06 ciclo de tarjeta (RN-07)', () => {
  it('corte el 20 y pago el 10: el 25 de noviembre la fecha límite es el 10 de diciembre', () => {
    const s = cardStatus(card, [], '2026-11-25');
    expect(s.lastCutoff).toBe('2026-11-20');
    expect(s.paymentDue).toBe('2026-12-10');
    expect(s.nextCutoff).toBe('2026-12-20');
    expect(s.daysToPayment).toBe(15);
    expect(s.daysToCutoff).toBe(25);
    expect(s.state).toBe('ok');
  });
  it('antes del corte del mes usa el corte anterior', () => {
    expect(lastCutoffOn(20, '2026-12-07')).toBe('2026-11-20');
    expect(lastCutoffOn(20, '2026-12-20')).toBe('2026-12-20');
  });
  it('si el día de pago es posterior al corte en el mismo mes, vence ese mes', () => {
    expect(paymentDueAfter('2026-12-05', 25)).toBe('2026-12-25');
    expect(paymentDueAfter('2026-12-20', 10)).toBe('2027-01-10');
  });
  it('a 5 días o menos queda "pronto"', () => {
    expect(cardStatus(card, [], '2026-12-07').state).toBe('soon');
  });
  it('después de la fecha límite queda vencido', () => {
    expect(cardStatus(card, [], '2026-12-15').state).toBe('overdue');
  });
  it('descuenta pagos, separa cargos del periodo y resta devoluciones', () => {
    const s = cardStatus(
      card,
      [
        { id: '1', date: '2026-12-01', type: 'card_payment', amountCents: 300000, cardId: 'c' },
        { id: '2', date: '2026-12-02', type: 'expense', amountCents: 50000, cardId: 'c', categoryId: 'comida' },
        { id: '3', date: '2026-12-03', type: 'expense', amountCents: 10000, cardId: 'c', categoryId: 'comida', isRefund: true },
        { id: '4', date: '2026-11-19', type: 'expense', amountCents: 99999, cardId: 'c' },
        { id: '5', date: '2026-12-02', type: 'expense', amountCents: 77777, cardId: 'otra' },
      ],
      '2026-12-07',
    );
    expect(s.pendingToPayCents).toBe(0);
    expect(s.state).toBe('paid');
    expect(s.currentPeriodChargesCents).toBe(40000);
    expect(s.utilization).toBeCloseTo(0.04);
  });
  it('sin límite el uso de línea es 0', () => {
    expect(cardStatus({ ...card, creditLimitCents: 0 }, [], '2026-11-25').utilization).toBe(0);
  });
});
