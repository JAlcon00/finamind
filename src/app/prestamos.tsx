import { router } from 'expo-router';
import { View } from 'react-native';
import { Text } from '@/components/text';

import { FormScreen, PrimaryButton } from '@/components/form';
import { Card } from '@/components/screen';
import { PressableScale } from '@/components/pressable-scale';
import { fixedThatLookLikeLoans, formatDate, formatMXN, loanStatus, payoffAdviceForLoan, todayISO, type FinanceState, type Loan } from '@/domain';
import { useFinance } from '@/state/finance-store';

/** Lo que pasa si le metes lo que te sobra cada mes (primero a la deuda que cobra más interés). */
function adviceText(loan: Loan, state: FinanceState): string | null {
  const a = payoffAdviceForLoan(loan, state, todayISO());
  if (!a.feasible || !a.installments.length) return null;
  if (a.monthsSaved > 0)
    return `Si cada mes le abonas ${formatMXN(a.extraFirstCents)} de más con lo que te sobra, terminas ${a.monthsSaved} ${a.monthsSaved === 1 ? 'mes' : 'meses'} antes y te ahorras ${formatMXN(a.savedInterestCents)} de intereses.`;
  return null;
}

function LoanCard({ loan, state }: { loan: Loan; state: FinanceState }) {
  const s = loanStatus(loan, todayISO());
  const advice = adviceText(loan, state);
  return (
    <PressableScale onPress={() => router.push({ pathname: '/prestamo', params: { id: loan.id } })} accessibilityRole="button" accessibilityLabel={`Editar ${loan.name}`}>
      <Card className="gap-1">
        <View className="flex-row items-baseline justify-between">
          <Text className="text-base font-semibold text-ink dark:text-ink-dark">{loan.name}</Text>
          <Text className="text-base font-semibold text-ink dark:text-ink-dark">{formatMXN(s.balanceCents)}</Text>
        </View>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          {formatMXN(loan.paymentCents)} al mes
          {s.next ? ` · próximo pago ${formatDate(s.next.date)}` : ''}
        </Text>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">
          {s.ends
            ? `Terminas el ${formatDate(s.endDate as string)} (${s.paymentsLeft} ${s.paymentsLeft === 1 ? 'pago' : 'pagos'}).`
            : 'Con esa mensualidad la deuda no baja: revisa los datos.'}
          {s.ends && loan.annualRateBp ? ` Te faltan ${formatMXN(s.interestLeftCents)} de intereses.` : ''}
        </Text>
        {advice ? <Text className="text-sm text-positive dark:text-positive-dark">{advice}</Text> : null}
      </Card>
    </PressableScale>
  );
}

/** FM-40: tus préstamos, cuánto debes de cada uno y cuándo terminas. */
export default function LoansScreen() {
  const state = useFinance((f) => f.state);
  const candidates = fixedThatLookLikeLoans(state.fixedExpenses);
  return (
    <FormScreen footer={<PrimaryButton label="Agregar préstamo" onPress={() => router.push('/prestamo')} />}>
      <Text className="px-1 text-sm text-ink2 dark:text-ink2-dark">
        Auto, personal, de tienda o de casa. Su mensualidad se aparta sola en tus pagos fijos: no la agregues también como pago fijo.
      </Text>
      {state.loans.length === 0 ? <Text className="px-1 text-base text-ink dark:text-ink-dark">Aún no tienes préstamos registrados.</Text> : null}
      {state.loans.map((l) => (
        <LoanCard key={l.id} loan={l} state={state} />
      ))}
      {candidates.length ? (
        <Card className="gap-2">
          <Text className="text-base font-semibold text-ink dark:text-ink-dark">¿Alguno de estos pagos fijos es un préstamo?</Text>
          <Text className="text-sm text-ink2 dark:text-ink2-dark">Si lo cambias a préstamo te digo cuánto debes y cuándo terminas. Sigue contando una sola vez.</Text>
          {candidates.map((fe) => (
            <PrimaryButton
              key={fe.id}
              tone="plain"
              label={`${fe.name} · ${formatMXN(fe.amountCents)}: cambiar a préstamo`}
              onPress={() => router.push({ pathname: '/prestamo', params: { fromFixed: fe.id } })}
            />
          ))}
        </Card>
      ) : null}
    </FormScreen>
  );
}
