/** Lo que se sabe de la base al abrirla, antes de darle la clave. */
export interface OpenProbe {
  /** La app trae SQLCipher (build de desarrollo o de tienda). En Expo Go es false. */
  hasCipher: boolean;
  /** Se pudo leer sin clave: la base está sin cifrar (o es nueva). */
  plainReadable: boolean;
  /** Tablas que tiene sin clave (0 = base nueva y vacía). Solo cuenta si plainReadable. */
  tableCount: number;
  /** Ya hay una clave guardada en el llavero. */
  hasKey: boolean;
}

export type OpenPlan =
  /** Sin SQLCipher: se usa SQLite normal, como hasta ahora. */
  | 'plain'
  /** Base nueva: se crea la clave y la base nace cifrada. */
  | 'create'
  /** Base ya cifrada: se abre con la clave guardada. */
  | 'open'
  /** Base vieja sin cifrar y con datos: se copia a una cifrada y se reemplaza. */
  | 'migrate'
  /** Está cifrada pero no hay clave (o la base está dañada): no se puede abrir. */
  | 'unreadable';

/** S4: decide cómo abrir finamind.db. Es puro para poder probar cada caso sin SQLCipher. */
export function planOpen(p: OpenProbe): OpenPlan {
  if (!p.hasCipher) return 'plain';
  if (p.plainReadable) return p.tableCount > 0 ? 'migrate' : p.hasKey ? 'open' : 'create';
  return p.hasKey ? 'open' : 'unreadable';
}
