import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

/** FM-22: el código se guarda solo como hash con sal en el llavero del iPhone. */
const KEY = 'finamind-pin';

async function hash(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function savePin(pin: string): Promise<void> {
  const salt = Crypto.randomUUID();
  await SecureStore.setItemAsync(KEY, JSON.stringify({ salt, hash: await hash(pin, salt) }));
}

export async function verifyPin(pin: string): Promise<boolean> {
  const raw = await SecureStore.getItemAsync(KEY);
  if (!raw) return false;
  const stored = JSON.parse(raw) as { salt: string; hash: string };
  return (await hash(pin, stored.salt)) === stored.hash;
}

export async function hasPin(): Promise<boolean> {
  return (await SecureStore.getItemAsync(KEY)) !== null;
}

export async function clearPin(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY);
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
