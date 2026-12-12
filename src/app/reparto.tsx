import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';

import { FormScreen } from '@/components/form';
import { Icon } from '@/components/icon';
import { PaycheckCard } from '@/components/paycheck-card';
import { EmptyState } from '@/components/screen';
import { addDays, currentPaycheck, lastPaydayOn, paycheckPlan, shortDate, todayISO } from '@/domain';
import { SavingsToGoal } from '@/features/goals/savings-to-goal';
import { EstimateNote } from '@/features/legal/estimate-note';
import { haptic } from '@/services/haptics';
import { useFinance } from '@/state/finance-store';
import { usePalette } from '@/theme/use-theme-sync';

function NavButton({ label, icon, onPress, trailing }: { label: string; icon: 'chevron.left' | 'chevron.right'; onPress: () => void; trailing?: boolean }) {
  const colors = usePalette();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`min-h-11 flex-1 flex-row items-center gap-1 rounded-2xl bg-card px-3 dark:bg-card-dark ${trailing ? 'justify-end' : ''}`}>
      {trailing ? null : <Icon name={icon} color={colors.link} size={15} />}
      <Text className="text-[15px] font-medium text-link dark:text-link-dark">{label}</Text>
      {trailing ? <Icon name={icon} color={colors.link} size={15} /> : null}
    </Pressable>
  );
}

/** FM-38: "De tu pago, aparta esto". Se puede ver el pago anterior o el siguiente. */
export default function PaycheckScreen() {
  const colors = usePalette();
  const state = useFinance((f) => f.state);
  const today = todayISO();
  const [date, setDate] = useState(() => currentPaycheck(state, today)?.payday.date ?? null);
  const plan = useMemo(() => (date ? paycheckPlan(state, date, today) : null), [state, date, today]);
  if (!plan) {
    return (
      <FormScreen>
        <EmptyState
          icon={<Icon name="banknote.fill" color={colors.link} size={28} />}
          title="Aún no sé cuándo te pagan"
          detail="Agrega tu sueldo y cada cuándo te pagan para decirte cuánto apartar de cada pago."
        />
        <Pressable onPress={() => router.push('/ingresos')} accessibilityRole="button" className="min-h-11 items-center justify-center">
          <Text className="text-[17px] font-medium text-link dark:text-link-dark">Agregar mi sueldo</Text>
        </Pressable>
      </FormScreen>
    );
  }
  const prev = lastPaydayOn(state, addDays(plan.payday.date, -1));
  return (
    <FormScreen>
      <Text className="px-1 text-base text-ink2 dark:text-ink2-dark">
        Cada vez que te pagan, separa tu dinero así. Uso los porcentajes que elegiste y reviso lo que tienes que pagar antes de que te vuelvan a pagar.
      </Text>
      <PaycheckCard plan={plan} />
      <SavingsToGoal key={plan.payday.date} plan={plan} />
      <View className="flex-row gap-3">
        {prev ? <NavButton label={`Pago del ${shortDate(prev.date)}`} icon="chevron.left" onPress={() => setDate(prev.date)} /> : <View className="flex-1" />}
        {plan.next ? <NavButton label={`Pago del ${shortDate(plan.next.date)}`} icon="chevron.right" trailing onPress={() => setDate(plan.next?.date ?? null)} /> : null}
      </View>
      <EstimateNote />
    </FormScreen>
  );
}
