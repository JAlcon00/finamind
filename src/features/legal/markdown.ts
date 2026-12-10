/**
 * Lector mínimo del Markdown de docs/PRIVACIDAD.md y docs/TERMINOS.md para mostrarlos dentro de la app.
 * Los documentos se escriben una sola vez en docs/ (la misma URL sirve para App Store) y aquí solo se
 * reconoce lo que usan: títulos (#, ##), viñetas (-), listas numeradas (1.), párrafos y **negritas**.
 */

export interface Span {
  text: string;
  bold: boolean;
}

export type Block =
  | { kind: 'title'; spans: Span[] }
  | { kind: 'heading'; spans: Span[] }
  | { kind: 'paragraph'; spans: Span[] }
  | { kind: 'bullet'; spans: Span[] }
  | { kind: 'number'; n: number; spans: Span[] };

/** Parte una línea en tramos normales y en negritas (`**así**`). */
export function parseInline(line: string): Span[] {
  return line
    .split('**')
    .map((text, i) => ({ text, bold: i % 2 === 1 }))
    .filter((s) => s.text.length > 0);
}

function parseLine(line: string): Block {
  if (line.startsWith('# ')) return { kind: 'title', spans: parseInline(line.slice(2)) };
  if (line.startsWith('## ')) return { kind: 'heading', spans: parseInline(line.slice(3)) };
  if (line.startsWith('- ')) return { kind: 'bullet', spans: parseInline(line.slice(2)) };
  const numbered = /^(\d+)\.\s+(.*)$/.exec(line);
  if (numbered) return { kind: 'number', n: Number(numbered[1]), spans: parseInline(numbered[2]) };
  return { kind: 'paragraph', spans: parseInline(line) };
}

/** Convierte el documento en bloques; las líneas seguidas de un párrafo se unen como en Markdown. */
export function parseMarkdown(source: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: 'paragraph', spans: parseInline(paragraph.join(' ')) });
    paragraph = [];
  };
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const block = parseLine(line);
    if (block.kind === 'paragraph') {
      paragraph.push(line);
      continue;
    }
    flush();
    blocks.push(block);
  }
  flush();
  return blocks;
}

/** Texto plano de un bloque (para VoiceOver y pruebas). */
export function plainText(spans: Span[]): string {
  return spans.map((s) => s.text).join('');
}

export interface LegalSection {
  heading: Span[];
  blocks: Block[];
}

export interface LegalDocument {
  title: Span[];
  /** Texto de "Última actualización: …" sin la etiqueta ni el punto final. */
  updated: string | null;
  intro: Block[];
  sections: LegalSection[];
}

const UPDATED = /^Última actualización:\s*(.+?)\.?$/;

/** Agrupa los bloques en encabezado, introducción y una sección por cada `##`, para darles formato de tarjeta. */
export function toLegalDocument(blocks: Block[]): LegalDocument {
  const doc: LegalDocument = { title: [], updated: null, intro: [], sections: [] };
  for (const b of blocks) {
    const updated = b.kind === 'paragraph' ? UPDATED.exec(plainText(b.spans)) : null;
    if (b.kind === 'title') doc.title = b.spans;
    else if (updated && doc.updated === null) doc.updated = updated[1];
    else if (b.kind === 'heading') doc.sections.push({ heading: b.spans, blocks: [] });
    else (doc.sections.at(-1)?.blocks ?? doc.intro).push(b);
  }
  return doc;
}
