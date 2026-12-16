import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/text';
import { DEFAULT_PIN_LENGTH, pinProblem, type PinLength, type PinProblem } from '@/domain';
import { PinPad } from '@/features/lock/pin-pad';
import { biometricLabel, savePin } from '@/services/lock';
import { useLock } from '@/state/lock-store';
import { usePreferences } from '@/state/preferences-store';
import { goBack } from '@/services/navigation';

const PROBLEM: Record<PinProblem, string> = {
  length: 'Usa solo números.',
  repeated: 'Evita códigos con el mismo número repetido.',
  sequence: 'Evita números seguidos como 1234: son fáciles de adivinar.',
};

/**
 * FM-22: crear el código de respaldo y activar el bloqueo.
 * S8: el bloqueo solo se activa cuando el código ya quedó guardado; se puede elegir 4 o 6 dígitos.
 */
export default function SetupLockScreen() {
  const setLock = usePreferences((p) => p.setLock);
  const [length, setLength] = useState<PinLength>(DEFAULT_PIN_LENGTH);
  const [first, setFirst] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(false);

  const switchLength = () => {
    setLength((l) => (l === 4 ? 6 : 4));
    setPin('');
    setMsg('');
  };

  const onChange = async (v: string) => {
    if (done) return;
    setPin(v);
    if (v.length < length) return;
    if (first === null) {
      const problem = pinProblem(v, length);
      if (problem) {
        setMsg(PROBLEM[problem]);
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
    try {
      await savePin(v);
    } catch {
      setFirst(null);
      setPin('');
      setMsg('No se pudo guardar el código. El bloqueo sigue apagado; inténtalo otra vez.');
      return;
    }
    setDone(true);
    useLock.getState().setLocked(false);
    setLock(true);
    const bio = await biometricLabel().catch(() => null);
    setMsg(bio ? `Listo. Al abrir FinaMind se pedirá ${bio} y, si falla, este código.` : 'Listo. Al abrir FinaMind se pedirá este código.');
    setTimeout(() => goBack(), 1200);
  };

  return (
    <View className="flex-1 items-center justify-center gap-6 bg-canvas px-6 dark:bg-canvas-dark">
      <Text className="text-xl font-semibold text-ink dark:text-ink-dark">{first === null ? `Crea un código de ${length} números` : 'Escríbelo otra vez'}</Text>
      <Text className="text-center text-sm text-ink2 dark:text-ink2-dark" accessibilityLiveRegion="polite">
        {msg || 'Lo usarás si Face ID falla. Si lo olvidas, solo podrás entrar con Face ID.'}
      </Text>
      <PinPad value={pin} onChange={onChange} length={length} disabled={done} />
      {first === null && !done ? (
        <Pressable onPress={switchLength} accessibilityRole="button" hitSlop={12}>
          <Text className="text-sm font-medium text-link dark:text-link-dark">{length === 4 ? 'Mejor uno de 6 números (más seguro)' : 'Mejor uno de 4 números'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
