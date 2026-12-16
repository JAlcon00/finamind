import { useMemo } from 'react';
import { View } from 'react-native';

import { FormScreen, PrimaryButton } from '@/components/form';
import { Text } from '@/components/text';
import { buildDashboard, formatMXN, periodOf, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';

import { StepIntro } from './shared';

/** FM-54, paso 3 de 3: la primera cifra útil antes de entrar, para que se vea el valor desde el primer minuto. */
export function ReadyStep({ finish }: { finish: () => void }) {
  const state = useFinance((f) => f.state);
  const today = todayISO();
  const d = useMemo(() => buildDashboard(state, periodOf(today, state.settings), today), [state, today]);
  const month = d.budget.free.allocatedCents;
  const week = d.week?.allowanceCents;

  return (
    <FormScreen footer={<PrimaryButton label="Empezar" onPress={finish} />}>
      <StepIntro title="¡Listo!" detail="Después de tus pagos fijos y de guardar un poco, esto es lo que puedes gastar." />
      <View accessible className="items-center gap-1 rounded-2xl bg-card px-4 py-6 dark:bg-card-dark">
        <Text className="text-base text-ink2 dark:text-ink2-dark">Este mes puedes gastar</Text>
        <Text className="text-4xl font-bold tabular-nums text-ink dark:text-ink-dark">{formatMXN(month)}</Text>
        {week ? <Text className="text-base text-ink2 dark:text-ink2-dark">Esta semana te tocan unos {formatMXN(week)}</Text> : null}
      </View>
      <Text className="text-sm text-ink2 dark:text-ink2-dark">Cada vez que gastes, tócale a «+» y anótalo. Así esta cifra siempre es real.</Text>
    </FormScreen>
  );
}
