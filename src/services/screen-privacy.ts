import { usePreventScreenCapture } from 'expo-screen-capture';
import { Platform } from 'react-native';

/**
 * Android: marca la ventana como segura (FLAG_SECURE). Así no salen tus saldos en capturas,
 * grabaciones de pantalla ni en la vista previa de apps recientes.
 * En iOS no hace nada: ahí la vista previa del selector de apps la cubre la capa de privacidad del bloqueo.
 */
const usePrevent = Platform.OS === 'android' ? usePreventScreenCapture : () => undefined;

export function useAndroidScreenPrivacy(): void {
  usePrevent('finamind');
}
