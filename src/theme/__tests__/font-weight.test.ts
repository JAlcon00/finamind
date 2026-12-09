import { FONT_FAMILY, fontFor } from '../font-weight';

describe('fontFor', () => {
  it('sin grosor o normal usa la regular', () => {
    expect(fontFor(undefined)).toBe(FONT_FAMILY.regular);
    expect(fontFor('normal')).toBe(FONT_FAMILY.regular);
    expect(fontFor('300')).toBe(FONT_FAMILY.regular);
    expect(fontFor(400)).toBe(FONT_FAMILY.regular);
  });

  it('traduce las clases de Tailwind al archivo de su grosor', () => {
    expect(fontFor('500')).toBe(FONT_FAMILY.medium);
    expect(fontFor('600')).toBe(FONT_FAMILY.semibold);
    expect(fontFor('700')).toBe(FONT_FAMILY.bold);
    expect(fontFor('bold')).toBe(FONT_FAMILY.bold);
    expect(fontFor(800)).toBe(FONT_FAMILY.extrabold);
    expect(fontFor('900')).toBe(FONT_FAMILY.extrabold);
  });
});
