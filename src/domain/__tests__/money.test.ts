import { clamp01, formatMXN, parseMXN, sum, toCents } from '../money';

describe('montos en centavos (R-04)', () => {
  it('convierte pesos a centavos sin errores de punto flotante', () => {
    expect(toCents(2092.8)).toBe(209280);
    expect(toCents(0.1 + 0.2)).toBe(30);
  });
  it.each([
    ['1,234.56', 123456],
    ['$80', 8000],
    ['80.5', 8050],
    ['-300', -30000],
    ['0.07', 7],
  ])('lee "%s"', (txt, cents) => expect(parseMXN(txt)).toBe(cents));
  it.each(['', 'abc', '1.234', '1.2.3'])('rechaza "%s"', (txt) => expect(parseMXN(txt)).toBeNull());
  it('formatea como $1,234.56 (RNF-07)', () => {
    expect(formatMXN(123456)).toBe('$1,234.56');
    expect(formatMXN(0)).toBe('$0.00');
  });
  it('utilidades', () => {
    expect(sum([1, 2, 3])).toBe(6);
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(2)).toBe(1);
  });
});
