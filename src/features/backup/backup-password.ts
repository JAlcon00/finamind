import { Alert } from 'react-native';

import { backupPasswordProblem } from '@/domain';

/** Pide un texto con una alerta segura de iOS. Resuelve `null` si cancelan. */
function promptSecret(title: string, message: string, confirmLabel: string): Promise<string | null> {
  return new Promise((resolve) => {
    Alert.prompt(
      title,
      message,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(null) },
        { text: confirmLabel, onPress: (value?: string) => resolve(value ?? '') },
      ],
      'secure-text',
    );
  });
}

export type ExportChoice = { kind: 'cancel' } | { kind: 'plain' } | { kind: 'password'; password: string };

/** S5: ¿respaldo con contraseña (recomendado) o sin ella? */
function askKind(): Promise<'password' | 'plain' | 'cancel'> {
  return new Promise((resolve) => {
    Alert.alert(
      '¿Proteger tu respaldo con contraseña?',
      'Con contraseña, nadie que encuentre el archivo puede ver tus datos. Si la olvidas, no hay forma de abrirlo.',
      [
        { text: 'Con contraseña', onPress: () => resolve('password') },
        { text: 'Sin contraseña', onPress: () => resolve('plain') },
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve('cancel') },
      ],
      { cancelable: true, onDismiss: () => resolve('cancel') },
    );
  });
}

/** Pide la contraseña dos veces hasta que cumpla la regla o cancelen. */
async function askNewPassword(): Promise<string | null> {
  let hint = 'Mínimo 8 caracteres. Guárdala en un lugar seguro: sin ella no se puede abrir el respaldo.';
  for (;;) {
    const password = await promptSecret('Contraseña del respaldo', hint, 'Siguiente');
    if (password === null) return null;
    const repeat = await promptSecret('Repite la contraseña', 'Escríbela otra vez para confirmar.', 'Listo');
    if (repeat === null) return null;
    const problem = backupPasswordProblem(password, repeat);
    if (!problem) return password;
    hint = `${problem} Intenta de nuevo.`;
  }
}

export async function askExportChoice(): Promise<ExportChoice> {
  const kind = await askKind();
  if (kind !== 'password') return { kind };
  const password = await askNewPassword();
  return password === null ? { kind: 'cancel' } : { kind: 'password', password };
}

/** Pide la contraseña de un respaldo protegido. */
export function askBackupPassword(retry: boolean): Promise<string | null> {
  return promptSecret(
    'Respaldo con contraseña',
    retry ? 'La contraseña no es correcta. Intenta de nuevo.' : 'Escribe la contraseña que pusiste al exportarlo.',
    'Abrir',
  );
}
