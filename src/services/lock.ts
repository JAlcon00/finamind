import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import { isPinLength, NO_ATTEMPTS, parseAttempts, registerAttempt, waitSeconds, type PinLength } from '@/domain';

/** FM-22: el código se guarda solo como hash con sal en el llavero del iPhone. */
const KEY = 'finamind-pin';
/** S3: los intentos fallidos también van al llavero, para que cerrar la app no los reinicie. */
const ATTEMPTS_KEY = 'finamind-pin-attempts';
/** Solo en este iPhone y con el teléfono desbloqueado: no viaja en respaldos a otro equipo. */
const STORE: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

interface PinRecord {
  salt: string;
  hash: string;
  /** Códigos viejos (antes de S8) no lo traen: eran de 4 dígitos. */
  length?: number;
}

async function hash(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

async function readPin(): Promise<PinRecord | null> {
  const raw = await SecureStore.getItemAsync(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PinRecord;
  } catch {
    return null;
  }
}

export async function savePin(pin: string): Promise<void> {
  const salt = Crypto.randomUUID();
  const record: PinRecord = { salt, hash: await hash(pin, salt), length: pin.length };
  await SecureStore.setItemAsync(KEY, JSON.stringify(record), STORE);
  await SecureStore.deleteItemAsync(ATTEMPTS_KEY);
}

async function matches(pin: string): Promise<boolean> {
  const stored = await readPin();
  return stored !== null && (await hash(pin, stored.salt)) === stored.hash;
}

/** Largo del código guardado (4 o 6), o null si no hay código. */
export async function pinLength(): Promise<PinLength | null> {
  const stored = await readPin();
  if (!stored) return null;
  return isPinLength(stored.length) ? stored.length : 4;
}

export async function hasPin(): Promise<boolean> {
  return (await pinLength()) !== null;
}

/** Segundos que faltan para poder escribir el código otra vez (0 si ya se puede). */
export async function pinWaitSeconds(now = Date.now()): Promise<number> {
  return waitSeconds(parseAttempts(await SecureStore.getItemAsync(ATTEMPTS_KEY)), now);
}

/**
 * Revisa un código contando los intentos (S3). Mientras hay espera ni siquiera lo compara.
 * `wait` son los segundos que hay que esperar antes del siguiente intento.
 */
export async function checkPin(pin: string, now = Date.now()): Promise<{ ok: boolean; wait: number }> {
  const before = parseAttempts(await SecureStore.getItemAsync(ATTEMPTS_KEY));
  const pending = waitSeconds(before, now);
  if (pending > 0) return { ok: false, wait: pending };
  const ok = await matches(pin);
  const after = registerAttempt(before, ok, now);
  if (after === NO_ATTEMPTS) await SecureStore.deleteItemAsync(ATTEMPTS_KEY);
  else await SecureStore.setItemAsync(ATTEMPTS_KEY, JSON.stringify(after), STORE);
  return { ok, wait: waitSeconds(after, now) };
}

export async function clearPin(): Promise<void> {
  await Promise.all([SecureStore.deleteItemAsync(KEY), SecureStore.deleteItemAsync(ATTEMPTS_KEY)]);
}

/** Nombre del método biométrico disponible ("Face ID", "Touch ID") o null. */
export async function biometricLabel(): Promise<string | null> {
  const [hardware, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
  if (!hardware || !enrolled) return null;
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  return types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) ? 'Face ID' : 'Touch ID';
}

export async function authenticateBiometric(): Promise<boolean> {
  const res = await LocalAuthentication.authenticateAsync({ promptMessage: 'Desbloquear FinaMind', cancelLabel: 'Usar código', disableDeviceFallback: true });
  return res.success;
}

/** ¿El iPhone tiene al menos su propio código de desbloqueo? */
export async function deviceHasSecurity(): Promise<boolean> {
  return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
}

/** Face ID y, si falla, el código del iPhone. Para cuando FinaMind no tiene código propio. */
export async function authenticateDevice(reason: string): Promise<boolean> {
  const res = await LocalAuthentication.authenticateAsync({ promptMessage: reason, cancelLabel: 'Cancelar', disableDeviceFallback: false });
  return res.success;
}
