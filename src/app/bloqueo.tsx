import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/text';

import { isValidPin, PIN_LENGTH } from '@/domain';
import { PinPad } from '@/features/lock/pin-pad';
import { biometricLabel, savePin } from '@/services/lock';
import { useLock } from '@/state/lock-store';
import { usePreferences } from '@/state/preferences-store';

/** FM-22: crear el código de respaldo y activar el bloqueo. */
export default function SetupLockScreen() {
  const setLock = usePreferences((p) => p.setLock);
  const [first, setFirst] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');

  const onChange = async (v: string) => {
    setPin(v);
    if (v.length < PIN_LENGTH) return;
    if (first === null) {
      if (!isValidPin(v)) {
        setMsg('Evita códigos con el mismo dígito repetido.');
        setPin('');
        return;
      }
      setFirst(v);
      setPin('');
      setMsg('');
      return;
    }
    if (v !== first) {
      setFirst(null);
      setPin('');
      setMsg('Los códigos no coinciden. Empieza de nuevo.');
      return;
    }
    await savePin(v);
    useLock.getState().setLocked(false);
    setLock(true);
    const bio = await biometricLabel().catch(() => null);
    setMsg(bio ? `Listo. Al abrir FinaMind se pedirá ${bio} y, si falla, este código.` : 'Listo. Al abrir FinaMind se pedirá este código.');
    setTimeout(() => router.back(), 1200);
  };

  return (
    <View className="flex-1 items-center justify-center gap-6 bg-canvas px-6 dark:bg-canvas-dark">
      <Text className="text-xl font-semibold text-ink dark:text-ink-dark">{first === null ? 'Crea un código de 4 dígitos' : 'Confírmalo'}</Text>
      <Text className="text-center text-sm text-ink2 dark:text-ink2-dark" accessibilityLiveRegion="polite">
        {msg || 'Lo usarás si Face ID falla. Si lo olvidas, solo podrás entrar con Face ID.'}
      </Text>
      <PinPad value={pin} onChange={onChange} />
    </View>
  );
}
