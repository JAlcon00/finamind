import { GLOSSARY, HELP } from '../glossary';

describe('glosario y ayudas "?"', () => {
  it('cada palabra aparece una sola vez', () => {
    const terms = GLOSSARY.map((g) => g.term);
    expect(new Set(terms).size).toBe(terms.length);
  });

  it('toda entrada explica qué es y además por qué importa o un consejo', () => {
    for (const g of GLOSSARY) {
      expect(g.meaning.length).toBeGreaterThan(0);
      expect(Boolean(g.why) || Boolean(g.tip)).toBe(true);
    }
  });

  it('la pantalla ¿Qué significa? muestra las mismas entradas que los "?"', () => {
    expect(GLOSSARY).toEqual(Object.values(HELP));
  });
});
