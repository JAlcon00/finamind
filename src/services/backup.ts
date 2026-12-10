import * as Crypto from 'expo-crypto';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { backupSchema, exportData, importData } from '@/data/backup-repository';
import { db } from '@/data/db';
import {
  BACKUP_KDF,
  BACKUP_KDF_ITERATIONS,
  encryptedAAD,
  makeBackup,
  makeEncryptedBackup,
  readBackupFile,
  todayISO,
  validateBackup,
  type Backup,
  type EncryptedBackup,
} from '@/domain';
import { fromBase64, pbkdf2Sha256, toBase64, utf8Decode, utf8Encode } from '@/domain/backup-crypto';

const SALT_BYTES = 16;
const GCM_TAG_BYTES = 16;

/** Deja respirar a la pantalla mientras PBKDF2 hace sus vueltas (corre en JS). */
const pause = () => new Promise<void>((r) => setTimeout(r, 0));

async function deriveKey(password: string, salt: Uint8Array, iterations: number): Promise<AESEncryptionKey> {
  return AESEncryptionKey.import(await pbkdf2Sha256(utf8Encode(password), salt, iterations, pause));
}

/** S5: cifra el respaldo con AES-256-GCM y una clave derivada de la contraseña. */
async function encryptBackup(backup: Backup, password: string): Promise<EncryptedBackup> {
  const salt = Crypto.getRandomBytes(SALT_BYTES);
  const header = { kdf: BACKUP_KDF, iterations: BACKUP_KDF_ITERATIONS, salt: toBase64(salt) } as const;
  const key = await deriveKey(password, salt, header.iterations);
  const sealed = await aesEncryptAsync(utf8Encode(JSON.stringify(backup)), key, { additionalData: utf8Encode(encryptedAAD(header)) });
  const iv = await sealed.iv('base64');
  const data = await sealed.ciphertext({ includeTag: true, encoding: 'base64' });
  return makeEncryptedBackup({ ...header, iv, data }, backup.exportedAt);
}

/**
 * FM-21 + S5: genera el respaldo (con contraseña si se da una) y abre la hoja de compartir
 * (Archivos, AirDrop, correo…). Al cerrarse la hoja, el archivo temporal se borra del teléfono.
 */
export async function shareBackup(password?: string): Promise<void> {
  const backup = makeBackup(await exportData(db), new Date().toISOString());
  const content = password ? await encryptBackup(backup, password) : backup;
  const file = new File(Paths.cache, `finamind-respaldo-${todayISO()}.json`);
  try {
    if (file.exists) file.delete();
    file.create();
    file.write(JSON.stringify(content));
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Guardar respaldo de FinaMind', UTI: 'public.json' });
  } finally {
    if (file.exists) file.delete();
  }
}

export type PickResult =
  | { status: 'cancelled' }
  | { status: 'invalid'; error: string }
  | { status: 'locked'; encrypted: EncryptedBackup }
  /** La contraseña no abre el archivo (o el archivo se alteró: AES-GCM no distingue). */
  | { status: 'wrong-password' }
  | { status: 'ok'; backup: Backup };

function checkPlain(text: string): PickResult {
  const check = validateBackup(text, backupSchema());
  return check.ok ? { status: 'ok', backup: check.backup } : { status: 'invalid', error: check.error };
}

/** Elige un archivo y lo valida sin tocar los datos actuales. Si tiene contraseña, regresa `locked`. */
export async function pickBackup(): Promise<PickResult> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return { status: 'cancelled' };
  const picked = new File(res.assets[0].uri);
  let text: string;
  try {
    text = await picked.text();
  } finally {
    // La copia que hace el selector en la caché ya no se necesita.
    if (picked.exists) picked.delete();
  }
  const file = readBackupFile(text);
  if (file.kind === 'invalid') return { status: 'invalid', error: file.error };
  if (file.kind === 'encrypted') return { status: 'locked', encrypted: file.backup };
  return checkPlain(file.text);
}

/** S5: abre un respaldo con contraseña. Una contraseña equivocada y un archivo alterado dan el mismo error. */
export async function unlockBackup(encrypted: EncryptedBackup, password: string): Promise<PickResult> {
  const { iterations, iv, data } = encrypted.encrypted;
  const salt = fromBase64(encrypted.encrypted.salt);
  const ivBytes = fromBase64(iv);
  const body = fromBase64(data);
  if (!salt || !ivBytes || !body) return { status: 'invalid', error: 'El respaldo con contraseña está dañado.' };
  try {
    const key = await deriveKey(password, salt, iterations);
    const sealed = AESSealedData.fromParts(ivBytes, body, GCM_TAG_BYTES);
    const plain = await aesDecryptAsync(sealed, key, { additionalData: utf8Encode(encryptedAAD(encrypted.encrypted)) });
    return checkPlain(utf8Decode(plain));
  } catch {
    return { status: 'wrong-password' };
  }
}

export async function restoreBackup(backup: Backup): Promise<void> {
  await importData(db, backup);
}
