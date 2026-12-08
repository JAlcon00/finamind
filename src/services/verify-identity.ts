import * as LocalAuthentication from 'expo-local-authentication';
import { Alert } from 'react-native';

import { biometricLabel, hasPin, verifyPin } from './lock';

/** iOS cancela Face ID si se pide mientras una alerta todavía se está cerrando: se espera a que termine. */
const ALERT_DISMISS_MS = 450;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Errores en los que el sistema (no la persona) canceló Face ID: vale la pena reintentar una vez. */
const SYSTEM_CANCEL = new Set(['system_cancel', 'app_cancel', 'invalid_context']);

async function biometric(reason: string): Promise<LocalAuthentication.LocalAuthenticationResult | null> {
  return LocalAuthentication.authenticateAsync({ promptMessage: reason, fallbackLabel: 'Usar código', cancelLabel: 'Cancelar', disableDeviceFallback: true }).catch(() => null);
}

/** Pide el código de 4 dígitos con una alerta segura de iOS. */
function askPin(reason: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.prompt(
      'Escribe tu código',
      reason,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        {
          text: 'Confirmar',
          onPress: async (value?: string) => {
            const ok = await verifyPin(value ?? '').catch(() => false);
            if (!ok) Alert.alert('Código incorrecto', 'No se hizo ningún cambio.');
            resolve(ok);
          },
        },
      ],
      'secure-text',
      '',
      'number-pad',
    );
  });
}

/**
 * Confirma que quien hace un cambio sensible (apagar el bloqueo, borrar todo) es la dueña o dueño del iPhone.
 * Intenta Face ID / Touch ID; si no hay, falla o eligen "Usar código", pide el código de la app.
 * Llamarla justo después de una alerta es seguro: espera a que la alerta se cierre.
 */
export async function verifyIdentity(reason: string): Promise<boolean> {
  await wait(ALERT_DISMISS_MS);
  const bio = await biometricLabel().catch(() => null);
  if (bio) {
    let res = await biometric(reason);
    if (res && !res.success && SYSTEM_CANCEL.has(res.error)) {
      await wait(ALERT_DISMISS_MS);
      res = await biometric(reason);
    }
    if (res?.success) return true;
    if (res && !res.success && res.error === 'user_cancel') return false;
  }
  // Sin código guardado no hay nada que verificar (bloqueo a medio configurar).
  if (!(await hasPin().catch(() => false))) return true;
  return askPin(reason);
}
