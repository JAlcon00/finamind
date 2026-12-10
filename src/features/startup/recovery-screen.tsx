import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/form';
import { Text } from '@/components/text';
import { reportError } from '@/services/telemetry';
import { verifyIdentity } from '@/services/verify-identity';

import { shareEmergencyBackup } from './startup';

/**
 * P2/P3: pantalla de "algo salió mal" con salida: volver a intentar o llevarse una copia de los datos.
 * No usa navegación ni estado de la app, porque puede aparecer antes de que carguen.
 */
export function RecoveryScreen({ title, message, detail, onRetry }: { title: string; message: string; detail?: string; onRetry: () => void }) {
  const [saving, setSaving] = useState(false);

  const onSave = async () => {
    // S5: igual que en Ajustes, sacar los datos pide Face ID o código. Aquí siempre, porque las preferencias
    // (bloqueo encendido o no) pueden no haber cargado todavía.
    if (!(await verifyIdentity('Confirma que eres tú para guardar una copia de tus datos'))) return;
    setSaving(true);
    try {
      await shareEmergencyBackup();
    } catch (e) {
      reportError(e, { where: 'startup.export-db' });
      Alert.alert('No se pudo guardar la copia', 'Tus datos siguen en el teléfono. Intenta de nuevo en un momento.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas dark:bg-canvas-dark">
      <ScrollView contentContainerClassName="flex-grow justify-center gap-6 p-6">
        <View className="gap-3">
          <Text accessibilityRole="header" className="text-2xl font-semibold text-ink dark:text-ink-dark">
            {title}
          </Text>
          <Text className="text-base text-ink2 dark:text-ink2-dark">{message}</Text>
        </View>
        <View className="gap-3">
          <PrimaryButton label="Volver a intentar" onPress={onRetry} disabled={saving} />
          <PrimaryButton label={saving ? 'Preparando copia…' : 'Guardar una copia de mis datos'} tone="plain" onPress={onSave} disabled={saving} />
        </View>
        {detail ? <Text className="text-xs text-ink2 dark:text-ink2-dark">Detalle técnico: {detail}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const STAGE_MESSAGE = {
  open: 'No pudimos abrir el archivo donde se guardan tus datos. No se borró nada. Cierra la app por completo y ábrela de nuevo.',
  copy: 'No pudimos hacer la copia de seguridad que hacemos antes de actualizar, así que no cambiamos nada. Tus datos siguen como estaban.',
  migrate: 'La app se actualizó pero no pudo acomodar tus datos a la nueva versión. No se borró nada: tus datos siguen como estaban antes de actualizar.',
  seed: 'No pudimos preparar las categorías y apartados iniciales. Tus datos no se borraron.',
  load: 'No pudimos leer tus datos. No se borró nada.',
} as const;

/** Mensaje en lenguaje sencillo para cada etapa del arranque. */
export function startupMessage(stage: keyof typeof STAGE_MESSAGE): string {
  return `${STAGE_MESSAGE[stage]} Puedes volver a intentar o guardar una copia de tus datos por si acaso.`;
}
