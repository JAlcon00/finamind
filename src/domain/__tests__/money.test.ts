import { clamp01, formatCentsInput, formatMXN, parseMXN, sum, toCents, typeCents } from '../money';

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

describe('campo de monto tipo Nu / Mercado Pago', () => {
  it('los dígitos entran por la derecha como centavos', () => {
    expect(typeCents('1')).toBe('0.01');
    expect(typeCents('12')).toBe('0.12');
    expect(typeCents('1234')).toBe('12.34');
    expect(typeCents('123456')).toBe('1,234.56');
    expect(typeCents('12345678901')).toBe('123,456,789.01');
  });

  it('teclear sobre lo formateado agrega o quita el último dígito', () => {
    expect(typeCents('1,234.567')).toBe('12,345.67');
    expect(typeCents('1,234.5')).toBe('123.45');
    expect(typeCents('0.0')).toBe('');
    expect(typeCents('')).toBe('');
    expect(typeCents('999,999,999.999')).toBe('999,999,999.99');
  });

  it('formatea centavos para precargar el campo y parseMXN los entiende', () => {
    expect(formatCentsInput(0)).toBe('0.00');
    expect(formatCentsInput(5)).toBe('0.05');
    expect(formatCentsInput(123456789)).toBe('1,234,567.89');
    expect(formatCentsInput(-150)).toBe('1.50');
    expect(parseMXN(typeCents('123456'))).toBe(123456);
  });
});
