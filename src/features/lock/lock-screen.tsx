import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NO_ATTEMPTS, PIN_LENGTH, registerAttempt, waitSeconds } from '@/domain';
import { authenticateBiometric, biometricLabel, verifyPin } from '@/services/lock';
import { useLock } from '@/state/lock-store';

import { PinPad } from './pin-pad';

/** FM-22: pantalla que cubre la app hasta pasar Face ID o el código. */
export function LockScreen() {
  const setLocked = useLock((l) => l.setLocked);
  const [pin, setPin] = useState('');
  const [bio, setBio] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(NO_ATTEMPTS);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState('');
  const wait = waitSeconds(attempts, now);

  const tryBiometric = useCallback(async () => {
    if (await authenticateBiometric().catch(() => false)) setLocked(false);
  }, [setLocked]);

  useEffect(() => {
    biometricLabel()
      .then((label) => {
        setBio(label);
        if (label) tryBiometric();
      })
      .catch(() => undefined);
  }, [tryBiometric]);

  useEffect(() => {
    if (!wait) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [wait]);

  const onChange = async (v: string) => {
    setPin(v);
    setError('');
    if (v.length < PIN_LENGTH) return;
    const ok = await verifyPin(v);
    const t = Date.now();
    setAttempts((a) => registerAttempt(a, ok, t));
    setNow(t);
    if (ok) {
      setLocked(false);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    setError('Código incorrecto');
    setPin('');
  };

  return (
    <View className="absolute inset-0 z-50 bg-canvas dark:bg-canvas-dark">
      <SafeAreaView className="flex-1 items-center justify-center gap-6">
        <Text className="text-2xl font-semibold text-ink dark:text-ink-dark">FinaMind</Text>
        <Text className="text-base text-ink2 dark:text-ink2-dark" accessibilityLiveRegion="polite">
          {wait ? `Demasiados intentos. Espera ${wait} s.` : error || 'Ingresa tu código'}
        </Text>
        <PinPad value={pin} onChange={onChange} onBiometric={tryBiometric} bioLabel={bio} disabled={wait > 0} />
      </SafeAreaView>
    </View>
  );
}
