import { ESTIMATE_NOTE, isLegalDoc, LEGAL_DOCS, LEGAL_VERSION } from '../documents';
import { parseInline, parseMarkdown, plainText, toLegalDocument } from '../markdown';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} de ${MONTHS[m - 1]} de ${y}`;
}

describe('parseInline', () => {
  it('separa negritas y quita tramos vacíos', () => {
    expect(parseInline('**Hola** mundo')).toEqual([
      { text: 'Hola', bold: true },
      { text: ' mundo', bold: false },
    ]);
    expect(parseInline('sin formato')).toEqual([{ text: 'sin formato', bold: false }]);
  });
});

describe('parseMarkdown', () => {
  it('reconoce títulos, viñetas, números y une párrafos de varias líneas', () => {
    const blocks = parseMarkdown('# T\n\nUno\ndos\n\n## S\n- a **b**\n1. x\n2. y\r\nfin');
    expect(blocks.map((b) => b.kind)).toEqual(['title', 'paragraph', 'heading', 'bullet', 'number', 'number', 'paragraph']);
    expect(plainText(blocks[1].spans)).toBe('Uno dos');
    expect(blocks[5]).toMatchObject({ kind: 'number', n: 2 });
  });
});

describe('toLegalDocument', () => {
  it('separa título, fecha, introducción y secciones', () => {
    const doc = toLegalDocument(parseMarkdown('# T\n\nÚltima actualización: 1 de enero de 2027.\n\nIntro\n\n## Uno\n- a\n\n## Dos\nTexto\n1. x'));
    expect(plainText(doc.title)).toBe('T');
    expect(doc.updated).toBe('1 de enero de 2027');
    expect(doc.intro.map((b) => plainText(b.spans))).toEqual(['Intro']);
    expect(doc.sections.map((sec) => [plainText(sec.heading), sec.blocks.map((b) => b.kind)])).toEqual([
      ['Uno', ['bullet']],
      ['Dos', ['paragraph', 'number']],
    ]);
  });

  it('sin fecha ni título no se rompe', () => {
    expect(toLegalDocument(parseMarkdown('Solo texto'))).toMatchObject({ title: [], updated: null, sections: [] });
  });
});

describe('documentos legales', () => {
  it.each(Object.entries(LEGAL_DOCS))('%s trae su título y la fecha de LEGAL_VERSION', (_, doc) => {
    const blocks = parseMarkdown(doc.source);
    expect(blocks[0]).toMatchObject({ kind: 'title' });
    expect(doc.source).toContain(`Última actualización: ${longDate(LEGAL_VERSION)}.`);
    expect(blocks.filter((b) => b.kind === 'heading').length).toBeGreaterThan(3);
    const legal = toLegalDocument(blocks);
    expect(legal.updated).toBe(longDate(LEGAL_VERSION));
    expect(legal.sections.every((sec) => sec.blocks.length > 0)).toBe(true);
  });

  it('los términos avisan que las cifras son aproximadas y no descuentan impuestos', () => {
    const terms = LEGAL_DOCS.terminos.source;
    expect(terms).toContain('Las cifras son aproximadas');
    expect(terms).toContain('No descuentan impuestos');
    expect(ESTIMATE_NOTE).toContain('impuestos');
  });

  it('isLegalDoc solo acepta las dos claves', () => {
    expect(isLegalDoc('terminos')).toBe(true);
    expect(isLegalDoc('privacidad')).toBe(true);
    expect(isLegalDoc('otro')).toBe(false);
    expect(isLegalDoc(undefined)).toBe(false);
  });
});
