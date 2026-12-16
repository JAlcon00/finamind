import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Text } from '@/components/text';

import { Chips, Field, FormScreen, LinkButton, MoneyField, PrimaryButton, Segmented, moneyValue } from '@/components/form';
import { GoalBar } from '@/components/goal-bar';
import { Icon } from '@/components/icon';
import { Card } from '@/components/screen';
import {
  crossedLevel,
  formatDate,
  formatMXN,
  formatRatePct,
  goalProgress,
  maxWithdrawal,
  PERIOD_WORD,
  todayISO,
  withdrawalImpact,
  WITHDRAWAL_WARNING,
  type FinanceState,
  type Goal,
} from '@/domain';
import { YieldFields, yieldRateBp, yieldValid, type YieldInput } from '@/features/goals/yield-fields';
import { announce } from '@/services/a11y';
import { confirm } from '@/services/confirm';
import { useFinance } from '@/state/finance-store';
import { usePalette } from '@/theme/use-theme-sync';
import { goBack } from '@/services/navigation';

/** RF-52: aportar manualmente; al cruzar 25/50/75/100% la barra sube de nivel con vibración. */
export default function GoalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(state.accounts.find((a) => a.isDefault)?.id ?? state.accounts[0]?.id);
  const [celebrate, setCelebrate] = useState<number | null>(null);
  const [mode, setMode] = useState<'in' | 'out'>('in');

  const goal = state.goals.find((g) => g.id === id);
  if (!goal) return null;
  const today = todayISO();
  const p = goalProgress(state, goal, today);
  const cents = moneyValue(amount);

  const max = maxWithdrawal(state, goal, today);
  const tooMuch = mode === 'out' && !!cents && cents > max;

  const withdraw = () => {
    if (!cents || tooMuch) return;
    askWithdrawal(state, goal, cents, today, (keep) =>
      mutate((r) => r.withdrawFromGoal(goal.id, cents, today, accountId, keep)).then(() => {
        setAmount('');
        setCelebrate(null);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        announce(`Sacaste ${formatMXN(cents)} de ${goal.name}`);
      }),
    );
  };

  const contribute = async () => {
    if (!cents) return;
    const before = p.pct;
    await mutate((r) =>
      r.addTransaction({
        date: today,
        type: 'saving',
        amountCents: cents,
        goalId: goal.id,
        accountId,
        description: `Guardé para ${goal.name}`,
      }),
    );
    const after = goal.targetCents > 0 ? (p.savedCents + cents) / goal.targetCents : 0;
    const level = crossedLevel(before, after);
    setAmount('');
    announce(level === 4 ? '¡Cumpliste tu meta!' : level ? `Dinero guardado. Subiste al nivel ${level}` : `Guardaste ${formatMXN(cents)} para ${goal.name}`);
    if (level) {
      setCelebrate(level);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const remove = () =>
    Alert.alert('Eliminar meta', `¿Eliminar "${goal.name}"? Lo que guardaste sigue en tus movimientos.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await mutate((r) => r.deleteGoal(goal.id));
          goBack();
        },
      },
    ]);

  return (
    <FormScreen
      footer={
        mode === 'in' ? (
          <PrimaryButton label="Guardar dinero" onPress={contribute} disabled={!cents} />
        ) : (
          <PrimaryButton label="Retirar" tone="danger" onPress={withdraw} disabled={!cents || tooMuch} />
        )
      }>
      <Stack.Screen
        options={{
          title: goal.name,
          headerRight: () => <LinkButton label="Eliminar" tone="danger" onPress={remove} />,
        }}
      />
      <GoalSummary goal={goal} p={p} celebrate={celebrate} />
      <GoalYieldEditor key={`${goal.annualRateBp ?? 0}`} goal={goal} p={p} today={today} />
      <Segmented
        options={[
          { value: 'in', label: 'Guardar' },
          { value: 'out', label: 'Sacar' },
        ]}
        value={mode}
        onChange={setMode}
      />
      <Field label={mode === 'in' ? '¿Cuánto guardas?' : `¿Cuánto sacas? (máximo ${formatMXN(max)})`}>
        <MoneyField value={amount} onChange={setAmount} large accessibilityLabel={mode === 'in' ? 'Cuánto guardas' : 'Cuánto sacas'} />
      </Field>
      {state.accounts.length > 0 ? (
        <Field label={mode === 'in' ? 'Desde la cuenta' : 'A la cuenta'}>
          <Chips
            options={state.accounts.map((a) => ({
              value: a.id,
              label: a.name,
            }))}
            value={accountId}
            onChange={setAccountId}
          />
        </Field>
      ) : null}
    </FormScreen>
  );
}

/** RN-11: confirmación con aviso de responsabilidad y opción de recalcular o mantener la aportación. */
function askWithdrawal(state: FinanceState, goal: Goal, cents: number, today: string, done: (keep: number | null) => void) {
  const impact = withdrawalImpact(state, goal, cents, today);
  const choose = () => {
    if (!impact.keepCents || !impact.recalculatedCents) return done(null);
    Alert.alert(
      '¿Cambiamos cuánto guardas?',
      `Para llegar a tiempo tendrías que guardar ${formatMXN(impact.recalculatedCents)} cada vez en lugar de ${formatMXN(impact.keepCents)}.`,
      [
        {
          text: `Guardar ${formatMXN(impact.recalculatedCents)}`,
          onPress: () => done(null),
        },
        {
          text: `Mantener ${formatMXN(impact.keepCents)}`,
          onPress: () => done(impact.keepCents),
        },
      ],
    );
  };
  Alert.alert(`Sacar ${formatMXN(cents)}`, `${WITHDRAWAL_WARNING}. Tu avance bajará de ${Math.round(impact.pctBefore * 100)}% a ${Math.round(impact.pctAfter * 100)}%.`, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Sacar', style: 'destructive', onPress: choose },
  ]);
}

/** FM-45: lo que ha ganado y gana la meta con su rendimiento. */
function YieldSummary({ p }: { p: ReturnType<typeof goalProgress> }) {
  const daily = Math.round(p.dailyEarningCents);
  return (
    <View className="gap-1 rounded-xl bg-positive-soft px-3 py-2 dark:bg-positive-soft-dark">
      <Text className="text-sm font-semibold text-positive dark:text-positive-dark">
        Rinde {formatRatePct(p.rateBp)} al año · llevas ganado como {formatMXN(p.earnedCents)}
      </Text>
      <Text className="text-sm text-ink2 dark:text-ink2-dark">
        {daily > 0 ? `Hoy tu meta gana como ${formatMXN(daily)} al día, sin que hagas nada.` : 'Hoy gana menos de 1 centavo al día; crece conforme guardes más.'}
      </Text>
      {p.reachesWithYield ? (
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Con lo que ya tienes y lo que gana, llegas a tu meta sin guardar más.</Text>
      ) : p.yieldHelpCents > 0 ? (
        <Text className="text-sm text-ink2 dark:text-ink2-dark">De lo que te falta, el rendimiento pone como {formatMXN(p.yieldHelpCents)} por ti.</Text>
      ) : null}
      <Text className="text-xs text-ink2 dark:text-ink2-dark">
        Es aproximado: el banco retiene un impuesto del SAT (ISR) sobre lo que tienes guardado, así que recibirás un poco menos.
      </Text>
    </View>
  );
}

/** FM-45: activar, cambiar o quitar el rendimiento de una meta que ya existe. */
function GoalYieldEditor({ goal, p, today }: { goal: Goal; p: ReturnType<typeof goalProgress>; today: string }) {
  const mutate = useFinance((f) => f.mutate);
  const current = goal.annualRateBp ?? null;
  const [input, setInput] = useState<YieldInput>({ enabled: !!current, rate: current ? String(current / 100) : '' });
  const next = yieldRateBp(input);
  const changed = (input.enabled ? next : null) !== current;
  const save = async () => {
    const ok = await confirm({
      title: next ? `¿Guardar rendimiento de ${formatRatePct(next)}?` : '¿Quitar el rendimiento?',
      message: next
        ? 'Desde hoy tu meta ganará un poquito cada día y te sugeriré guardar un poco menos. Lo que ya ganó se queda en tu meta.'
        : 'Tu meta dejará de ganar intereses desde hoy. Lo que ya ganó se queda en tu meta.',
      confirmLabel: 'Guardar',
    });
    if (!ok) return;
    await mutate((r) => r.setGoalYield(goal.id, next, today, p.earnedCents));
    announce(next ? `Rendimiento de ${formatRatePct(next)} guardado` : 'Rendimiento quitado');
  };
  return (
    <Card className="gap-3">
      <YieldFields value={input} onChange={setInput} balanceCents={p.savedCents} />
      {changed ? <PrimaryButton label="Guardar rendimiento" tone="plain" onPress={save} disabled={!yieldValid(input)} /> : null}
    </Card>
  );
}

function GoalSummary({ goal, p, celebrate }: { goal: Goal; p: ReturnType<typeof goalProgress>; celebrate: number | null }) {
  const colors = usePalette();
  const period = useFinance((f) => f.state.settings.period);
  return (
    <Card className="gap-3">
      <GoalBar pct={p.pct} level={p.level} color={goal.color} />
      <Text className="text-2xl font-bold text-ink dark:text-ink-dark">
        {formatMXN(p.savedCents)} <Text className="text-base font-normal text-ink2 dark:text-ink2-dark">de {formatMXN(goal.targetCents)}</Text>
      </Text>
      {goal.deadline ? <Text className="text-sm text-ink2 dark:text-ink2-dark">Para el {formatDate(goal.deadline)}</Text> : null}
      {p.suggestedPerPeriodCents ? (
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          Te sugiero guardar {formatMXN(p.suggestedPerPeriodCents)} cada {PERIOD_WORD[period]}.
        </Text>
      ) : null}
      {p.rateBp ? <YieldSummary p={p} /> : null}
      {celebrate ? (
        <View className="flex-row items-center gap-2">
          <Icon name="party.popper.fill" size={18} color={colors.positive} />
          <Text className="flex-1 text-base font-semibold text-positive dark:text-positive-dark">
            {celebrate === 4 ? '¡Cumpliste tu meta!' : `¡Subiste al nivel ${celebrate}!`}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}
