import { notificationsKey, planNotifications } from '../notifications';

describe('P6: avisos a programar', () => {
  const now = new Date(2026, 11, 10, 12, 0);
  it('pone la hora de cada grupo, quita los que ya pasaron y respeta el tope en orden', () => {
    const list = planNotifications(
      [
        { items: [{ date: '2026-12-10', title: 'Anota', body: 'a' }, { date: '2026-12-11', title: 'Anota', body: 'b' }], hour: 20 },
        { items: [{ date: '2026-12-10', title: 'Pago', body: 'hoy 9:00, ya pasó' }, { date: '2026-12-12', title: 'Pago', body: 'c' }], hour: 9 },
      ],
      now,
      2,
    );
    expect(list.map((n) => [n.at.getDate(), n.at.getHours(), n.body])).toEqual([
      [10, 20, 'a'],
      [11, 20, 'b'],
    ]);
  });
  it('la huella cambia solo si cambia la lista', () => {
    const a = planNotifications([{ items: [{ date: '2026-12-11', title: 'T', body: 'B' }], hour: 9 }], now, 60);
    const b = planNotifications([{ items: [{ date: '2026-12-11', title: 'T', body: 'B' }], hour: 9 }], now, 60);
    const c = planNotifications([{ items: [{ date: '2026-12-11', title: 'T', body: 'otro' }], hour: 9 }], now, 60);
    expect(notificationsKey(a)).toBe(notificationsKey(b));
    expect(notificationsKey(a)).not.toBe(notificationsKey(c));
    expect(notificationsKey([])).toBe('');
  });
});
