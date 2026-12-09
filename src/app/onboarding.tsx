import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { AccountsStep } from '@/features/onboarding/accounts-step';
import { BucketsStep } from '@/features/onboarding/buckets-step';
import { CardsStep } from '@/features/onboarding/cards-step';
import { FixedStep } from '@/features/onboarding/fixed-step';
import { GoalsStep } from '@/features/onboarding/goals-step';
import { IncomesStep } from '@/features/onboarding/incomes-step';
import { PeriodStep } from '@/features/onboarding/period-step';
import type { StepProps } from '@/features/onboarding/shared';
import { useFinance } from '@/state/finance-store';
import { usePalette } from '@/theme/use-theme-sync';

const STEPS: ((p: StepProps) => React.JSX.Element)[] = [PeriodStep, AccountsStep, CardsStep, IncomesStep, FixedStep, BucketsStep];
const TOTAL = STEPS.length + 1;

/**
 * FM-08: onboarding obligatorio (RF-01 a RF-08).
 * Orden (FM-32): primero dónde está tu dinero (cuentas y tarjetas), luego ingresos y gastos fijos
 * para ligarlos a esa cuenta o tarjeta, y al final el reparto con los compromisos ya completos.
 * Cada paso se guarda en SQLite, así que si cierras la app continúas donde te quedaste.
 */
export default function OnboardingScreen() {
  const colors = usePalette();
  const step = useFinance((f) => Math.min(f.onboarding.step, TOTAL - 1));
  const mutate = useFinance((f) => f.mutate);
  const go = (n: number) => mutate((r) => r.setOnboarding({ done: false, step: n }));
  const finish = () => mutate((r) => r.setOnboarding({ done: true, step: TOTAL }));
  const Step = STEPS[step];

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-canvas dark:bg-canvas-dark">
      <View className="gap-2 px-4 pb-2 pt-2">
        <View className="flex-row items-center justify-between">
          {step > 0 ? (
            <Pressable onPress={() => go(step - 1)} accessibilityRole="button" accessibilityLabel="Paso anterior" hitSlop={12} className="min-h-11 flex-row items-center gap-1">
              <Icon name="chevron.left" size={15} color={colors.brand} weight="semibold" />
              <Text className="text-base text-brand dark:text-brand-dark">Atrás</Text>
            </Pressable>
          ) : (
            <View />
          )}
          <Text className="text-sm text-ink2 dark:text-ink2-dark">
            Paso {step + 1} de {TOTAL}
          </Text>
        </View>
        <View className="h-1.5 overflow-hidden rounded-full bg-fill dark:bg-fill-dark">
          <View className="h-1.5 rounded-full bg-brand dark:bg-brand-dark" style={{ width: `${((step + 1) / TOTAL) * 100}%` }} />
        </View>
      </View>
      {Step ? <Step next={() => go(step + 1)} /> : <GoalsStep finish={finish} />}
    </SafeAreaView>
  );
}
