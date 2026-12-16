import { router } from 'expo-router';

/**
 * Cierra la pantalla actual. Si no hay a dónde regresar (se abrió desde un aviso, o ya se cerró sola
 * antes de que terminara un temporizador), vuelve al Inicio en vez de mostrar el error 'GO_BACK'.
 */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
