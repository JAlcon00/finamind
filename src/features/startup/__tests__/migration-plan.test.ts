import { needsSafetyCopy, pendingMigrations } from '../migration-plan';

const entries = [
  { idx: 0, when: 100, tag: '0000_init' },
  { idx: 1, when: 200, tag: '0001_b' },
  { idx: 2, when: 300, tag: '0002_c' },
];

describe('plan de migraciones', () => {
  it('en una base nueva todas están pendientes y no hace falta copia', () => {
    expect(pendingMigrations(entries, null).map((e) => e.idx)).toEqual([0, 1, 2]);
    expect(needsSafetyCopy(entries, null)).toBe(false);
  });

  it('en una base vieja solo quedan las posteriores y sí se copia', () => {
    expect(pendingMigrations(entries, 100).map((e) => e.idx)).toEqual([1, 2]);
    expect(needsSafetyCopy(entries, 100)).toBe(true);
  });

  it('una base al día no se copia', () => {
    expect(pendingMigrations(entries, 300)).toEqual([]);
    expect(needsSafetyCopy(entries, 300)).toBe(false);
  });
});
