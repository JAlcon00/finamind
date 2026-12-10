import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/form';
import { Text } from '@/components/text';
import { waitLabel, type PinLength } from '@/domain';
import { authenticateBiometric, authenticateDevice, biometricLabel, checkPin, deviceHasSecurity, pinLength, pinWaitSeconds } from '@/services/lock';
import { useLock } from '@/state/lock-store';
import { usePreferences } from '@/state/preferences-store';

import { PinPad } from './pin-pad';

/** Hasta cuándo hay que esperar, a partir de los segundos que dice el llavero. */
const untilFrom = (seconds: number) => (seconds > 0 ? Date.now() + seconds * 1000 : 0);

/**
 * FM-22: pantalla que cubre la app hasta pasar Face ID o el código.
 * S3: los intentos fallidos viven en el llavero, así que cerrar y abrir la app no reinicia la espera.
 * Si no hay código guardado (por ejemplo, tras pasar a otro iPhone), se entra con Face ID o el código del iPhone.
 */
export function LockScreen() {
  const setLocked = useLock((l) => l.setLocked);
  const [pin, setPin] = useState('');
  const [bio, setBio] = useState<string | null>(null);
  // undefined = todavía no se sabe; null = no hay código guardado.
  const [length, setLength] = useState<PinLength | null | undefined>(undefined);
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState('');
  const wait = until > now ? Math.ceil((until - now) / 1000) : 0;

  const unlock = useCallback(() => setLocked(false), [setLocked]);

  const tryBiometric = useCallback(async () => {
    if (await authenticateBiometric().catch(() => false)) unlock();
  }, [unlock]);

  const tryDevice = useCallback(async () => {
    // Sin código de FinaMind ni del iPhone no hay con qué proteger la app: se apaga el bloqueo.
    if (!(await deviceHasSecurity().catch(() => true))) {
      usePreferences.getState().setLock(false);
      unlock();
      return;
    }
    if (await authenticateDevice('Desbloquear FinaMind').catch(() => false)) unlock();
  }, [unlock]);

  useEffect(() => {
    Promise.all([biometricLabel().catch(() => null), pinLength().catch(() => null), pinWaitSeconds().catch(() => 0)]).then(([label, len, seconds]) => {
      setBio(label);
      setLength(len);
      setUntil(untilFrom(seconds));
      setNow(Date.now());
      if (len === null) tryDevice();
      else if (label) tryBiometric();
    });
  }, [tryBiometric, tryDevice]);

  useEffect(() => {
    if (!wait) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [wait]);

  const onChange = async (v: string) => {
    setPin(v);
    setError('');
    if (!length || v.length < length) return;
    const res = await checkPin(v).catch(() => ({ ok: false, wait: 0 }));
    if (res.ok) {
      unlock();
      return;
    }
    setUntil(untilFrom(res.wait));
    setNow(Date.now());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    setError('Código incorrecto');
    setPin('');
  };

  const message = wait ? `Demasiados intentos. Espera ${waitLabel(wait)}.` : error || 'Ingresa tu código';

  return (
    <View className="absolute inset-0 z-50 bg-canvas dark:bg-canvas-dark">
      <SafeAreaView className="flex-1 items-center justify-center gap-6 px-6">
        <Text className="text-2xl font-semibold text-ink dark:text-ink-dark">FinaMind</Text>
        {length === null ? (
          <>
            <Text className="text-center text-base text-ink2 dark:text-ink2-dark">No hay un código de FinaMind en este iPhone. Entra con {bio ?? 'el código de tu iPhone'}.</Text>
            <PrimaryButton label="Desbloquear" onPress={tryDevice} />
          </>
        ) : length === undefined ? null : (
          <>
            <Text className="text-base text-ink2 dark:text-ink2-dark" accessibilityLiveRegion="polite">
              {message}
            </Text>
            <PinPad value={pin} onChange={onChange} onBiometric={tryBiometric} bioLabel={bio} disabled={wait > 0} length={length} />
          </>
        )}
      </SafeAreaView>
    </View>
  );
}
