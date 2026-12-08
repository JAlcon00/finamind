import type { AndroidIconFont } from './android-icon-font';

/** En iOS se usan los SF Symbols del sistema: no se carga ninguna fuente de Material. */
export function androidIconFont(_filled: boolean): AndroidIconFont | undefined {
  return undefined;
}
