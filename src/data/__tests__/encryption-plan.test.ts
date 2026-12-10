import { planOpen } from '../encryption-plan';

const base = { hasCipher: true, plainReadable: true, tableCount: 0, hasKey: false };

describe('cómo abrir la base (S4)', () => {
  it('sin SQLCipher (Expo Go) usa SQLite normal', () => {
    expect(planOpen({ ...base, hasCipher: false, tableCount: 9, hasKey: true })).toBe('plain');
  });
  it('base nueva sin clave: crea la clave', () => {
    expect(planOpen(base)).toBe('create');
  });
  it('base vacía con clave guardada: la usa', () => {
    expect(planOpen({ ...base, hasKey: true })).toBe('open');
  });
  it('base vieja sin cifrar con datos: la cifra, haya o no clave', () => {
    expect(planOpen({ ...base, tableCount: 12 })).toBe('migrate');
    expect(planOpen({ ...base, tableCount: 12, hasKey: true })).toBe('migrate');
  });
  it('base cifrada: se abre con la clave', () => {
    expect(planOpen({ ...base, plainReadable: false, hasKey: true })).toBe('open');
  });
  it('base cifrada sin clave: no se puede leer', () => {
    expect(planOpen({ ...base, plainReadable: false })).toBe('unreadable');
  });
});
