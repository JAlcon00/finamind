import * as LocalAuthentication from 'expo-local-authentication';
import { Alert } from 'react-native';

import { waitLabel } from '@/domain';

import { biometricLabel, checkPin, deviceHasSecurity, hasPin, pinWaitSeconds } from './lock';

/** iOS cancela Face ID si se pide mientras una alerta todavía se está cerrando: se espera a que termine. */
const ALERT_DISMISS_MS = 450;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Errores en los que el sistema (no la persona) canceló Face ID: vale la pena reintentar una vez. */
const SYSTEM_CANCEL = new Set(['system_cancel', 'app_cancel', 'invalid_context']);

/** Face ID / Touch ID. Sin código de FinaMind se permite el código del iPhone como respaldo. */
async function biometric(reason: string, deviceFallback: boolean): Promise<LocalAuthentication.LocalAuthenticationResult | null> {
  return LocalAuthentication.authenticateAsync({
    promptMessage: reason,
    fallbackLabel: deviceFallback ? undefined : 'Usar código',
    cancelLabel: 'Cancelar',
    disableDeviceFallback: !deviceFallback,
  }).catch(() => null);
}

const tooMany = (seconds: number) => Alert.alert('Demasiados intentos', `Espera ${waitLabel(seconds)} para volver a intentarlo. No se hizo ningún cambio.`);

/** Pide el código de FinaMind con una alerta segura de iOS. Cuenta los intentos igual que la pantalla de bloqueo (S3). */
async function askPin(reason: string): Promise<boolean> {
  const pending = await pinWaitSeconds().catch(() => 0);
  if (pending > 0) {
    tooMany(pending);
    return false;
  }
  return new Promise((resolve) => {
    Alert.prompt(
      'Escribe tu código',
      reason,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        {
          text: 'Confirmar',
          onPress: async (value?: string) => {
            const res = await checkPin(value ?? '').catch(() => ({ ok: false, wait: 0 }));
            if (!res.ok) {
              if (res.wait > 0) tooMany(res.wait);
              else Alert.alert('Código incorrecto', 'No se hizo ningún cambio.');
            }
            resolve(res.ok);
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
 * Confirma que quien hace un cambio sensible (apagar el bloqueo, borrar todo, respaldos) es la dueña o dueño del iPhone.
 * - Con código de FinaMind: Face ID / Touch ID y, si falla o eligen "Usar código", ese código.
 * - Sin código de FinaMind: Face ID con el código del iPhone como respaldo. Si falla, se niega (S8).
 * - Solo deja pasar sin preguntar si el iPhone no tiene ninguna protección (ni Face ID ni código).
 * Llamarla justo después de una alerta es seguro: espera a que la alerta se cierre.
 */
export async function verifyIdentity(reason: string): Promise<boolean> {
  await wait(ALERT_DISMISS_MS);
  const [bio, appPin] = await Promise.all([biometricLabel().catch(() => null), hasPin().catch(() => false)]);
  if (bio || !appPin) {
    if (!bio && !(await deviceHasSecurity().catch(() => true))) return true;
    let res = await biometric(reason, !appPin);
    if (res && !res.success && SYSTEM_CANCEL.has(res.error)) {
      await wait(ALERT_DISMISS_MS);
      res = await biometric(reason, !appPin);
    }
    if (res?.success) return true;
    if (!appPin || res?.error === 'user_cancel') return false;
  }
  return askPin(reason);
}
