import { reminders, upcomingEvents } from '../calendar';
import { formatMXN } from '../money';
import { inc, stateWith } from './helpers';

const card = { id: 'c', name: 'TDC', cutoffDay: 20, paymentDay: 10, creditLimitCents: 1000000, statementBalanceCents: 300000 };

describe('FM-18 calendario y recordatorios (RF-13, RF-70)', () => {
  const s = stateWith({
    incomes: [inc({ frequency: 'weekly', startDate: '2026-12-04', amountCents: 209280 })],
    fixedExpenses: [{ id: 'f', name: 'Renta', amountCents: 350000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: '2026-01-01' }],
    cards: [card],
  });
  const ev = upcomingEvents(s, '2026-12-07', 30);

  it('incluye ingresos, gastos fijos, cortes y fechas límite ordenados', () => {
    expect(ev.filter((e) => e.kind === 'income').map((e) => e.date)).toEqual(['2026-12-11', '2026-12-18', '2026-12-25', '2027-01-01']);
    expect(ev.find((e) => e.kind === 'fixed')).toMatchObject({ date: '2027-01-01', title: 'Renta' });
    expect(ev.filter((e) => e.kind === 'card_cutoff').map((e) => e.date)).toEqual(['2026-12-20']);
    expect(ev.filter((e) => e.kind === 'card_due')).toEqual([{ date: '2026-12-10', kind: 'card_due', title: 'Último día para pagar TDC', amountCents: 300000 }]);
    expect(ev.map((e) => e.date)).toEqual([...ev.map((e) => e.date)].sort());
    expect(upcomingEvents(s, '2026-12-07').at(-1)!.date <= '2027-01-21').toBe(true); // 45 días por defecto
  });
  it('con horizonte largo agrega los ciclos siguientes; sin saldo no avisa el pago actual', () => {
    const paid = stateWith({ cards: [{ ...card, statementBalanceCents: 0 }] });
    const long = upcomingEvents(paid, '2026-12-07', 60).filter((e) => e.kind.startsWith('card'));
    expect(long.map((e) => [e.kind, e.date])).toEqual([
      ['card_cutoff', '2026-12-20'],
      ['card_due', '2027-01-10'],
      ['card_cutoff', '2027-01-20'],
    ]);
  });
  it('corte el día 20: recordatorio el 19; fecha límite: el mismo día', () => {
    const r = reminders(ev, '2026-12-07', formatMXN);
    expect(r.find((x) => x.id.startsWith('card_cutoff'))).toMatchObject({ date: '2026-12-19', title: 'Mañana cierra tu tarjeta' });
    expect(r.find((x) => x.id.startsWith('card_due'))).toMatchObject({ date: '2026-12-10', body: 'Paga TDC: $3,000.00.' });
    expect(r.find((x) => x.id.startsWith('income'))?.body).toContain('$2,092.80');
    expect(r.find((x) => x.id.startsWith('fixed'))?.body).toBe('Renta: $3,500.00.');
  });
  it('S7: con montos ocultos ningún aviso trae cantidades', () => {
    const r = reminders(ev, '2026-12-07', null);
    expect(r.every((x) => !x.body.includes('$'))).toBe(true);
    expect(r.find((x) => x.id.startsWith('fixed'))?.body).toBe('Renta.');
    expect(r.find((x) => x.id.startsWith('card_due'))?.body).toBe('Paga TDC.');
  });
  it('sin montos los textos siguen claros y no programa fechas pasadas', () => {
    const r = reminders(
      [
        { date: '2026-12-07', kind: 'card_cutoff', title: 'Día de corte de X' },
        { date: '2026-12-08', kind: 'income', title: 'Bono' },
        { date: '2026-12-08', kind: 'fixed', title: 'Gym' },
        { date: '2026-12-08', kind: 'card_due', title: 'Último día para pagar X' },
      ],
      '2026-12-07',
      formatMXN,
    );
    expect(r.map((x) => x.body)).toEqual(['Hoy llega Bono. Anótalo para dividirlo.', 'Gym.', 'Paga X.']);
  });
});
