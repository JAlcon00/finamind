import privacy from '../../../docs/PRIVACIDAD.md';
import terms from '../../../docs/TERMINOS.md';

/**
 * Términos y condiciones y Aviso de privacidad. La única fuente son los archivos de docs/: se empaquetan
 * como texto (babel inline-import) y se muestran en /legal/[doc]. Ajustes › Legal y el onboarding llevan ahí.
 *
 * LEGAL_VERSION es la fecha de "Última actualización" de ambos documentos. Al cambiar cualquiera de los dos,
 * actualiza su fecha y esta constante: la app pedirá aceptar de nuevo (una sola vez) antes de seguir.
 */
export const LEGAL_VERSION = '2026-12-10';

export type LegalDocKey = 'terminos' | 'privacidad';

export const LEGAL_DOCS: Record<LegalDocKey, { title: string; source: string }> = {
  terminos: { title: 'Términos y condiciones', source: terms },
  privacidad: { title: 'Aviso de privacidad', source: privacy },
};

export function isLegalDoc(key: unknown): key is LegalDocKey {
  return key === 'terminos' || key === 'privacidad';
}

/** El aviso corto que acompaña las cifras en Inicio, Metas, De tu pago y el plan para dejar de deber. */
export const ESTIMATE_NOTE = 'Cifras aproximadas: salen de lo que tú anotaste y no descuentan impuestos del SAT. Lo que vale es lo que diga tu banco.';
