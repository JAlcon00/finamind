import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { exportData, importData } from '@/data/backup-repository';
import { db } from '@/data/db';
import { makeBackup, todayISO, validateBackup, type Backup } from '@/domain';

/** FM-21: genera el respaldo JSON y abre la hoja de compartir (Archivos, AirDrop, correo…). */
export async function shareBackup(): Promise<void> {
  const backup = makeBackup(await exportData(db), new Date().toISOString());
  const file = new File(Paths.cache, `finamind-respaldo-${todayISO()}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(backup));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Guardar respaldo de FinaMind', UTI: 'public.json' });
}

export type PickResult = { status: 'cancelled' } | { status: 'invalid'; error: string } | { status: 'ok'; backup: Backup };

/** Elige un archivo y lo valida sin tocar los datos actuales. */
export async function pickBackup(): Promise<PickResult> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return { status: 'cancelled' };
  const check = validateBackup(await new File(res.assets[0].uri).text());
  return check.ok ? { status: 'ok', backup: check.backup } : { status: 'invalid', error: check.error };
}

export async function restoreBackup(backup: Backup): Promise<void> {
  await importData(db, backup);
}
