import { View } from 'react-native';
import { Text } from '@/components/text';

import { AccountChips } from '@/components/account-chips';
import { FormScreen } from '@/components/form';
import { Card } from '@/components/screen';
import { formatMXN, incomeAccount } from '@/domain';
import { INCOME_FREQS } from '@/features/onboarding/incomes-step';
import { confirm } from '@/services/confirm';
import { useFinance } from '@/state/finance-store';

const FREQ_LABEL = Object.fromEntries(INCOME_FREQS.map((f) => [f.value, f.label.toLowerCase()]));

/** Liga cada ingreso fijo a la cuenta donde se deposita: al registrar el pago, el saldo de esa cuenta sube. */
export default function IncomesScreen() {
  const { incomes, accounts } = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);

  const change = async (incomeId: string, name: string, accountId: string | undefined) => {
    const acc = accounts.find((a) => a.id === accountId);
    const ok = await confirm({
      title: acc ? `¿Depositar ${name} en ${acc.name}?` : `¿Quitar la cuenta de ${name}?`,
      message: acc ? 'Al registrar cada pago se propone esta cuenta y su saldo sube.' : 'Al registrar cada pago elegirás la cuenta a mano.',
      confirmLabel: acc ? 'Ligar' : 'Quitar',
    });
    if (ok) await mutate((r) => r.setIncomeAccount(incomeId, accountId ?? null));
  };

  return (
    <FormScreen>
      <Text className="px-1 text-sm text-ink2 dark:text-ink2-dark">
        Elige dónde te depositan cada ingreso. Las tarjetas de crédito no aparecen: un ingreso solo llega a efectivo, débito o banco.
      </Text>
      {incomes.length === 0 ? <Text className="px-1 text-base text-ink dark:text-ink-dark">Aún no anotas tu sueldo ni otros pagos que llegan siempre.</Text> : null}
      {incomes.map((i) => (
        <Card key={i.id} className="gap-2">
          <View>
            <Text className="text-base font-semibold text-ink dark:text-ink-dark">{i.name}</Text>
            <Text className="text-sm text-ink2 dark:text-ink2-dark">
              {formatMXN(i.amountCents)} {FREQ_LABEL[i.frequency] ?? ''}
              {incomeAccount(i, accounts) ? ` · se deposita en ${incomeAccount(i, accounts)!.name}` : ''}
            </Text>
          </View>
          {accounts.length ? (
            <AccountChips accounts={accounts} value={i.accountId} onChange={(id) => change(i.id, i.name, id)} noneLabel="Sin cuenta" />
          ) : (
            <Text className="text-sm text-ink2 dark:text-ink2-dark">Agrega una cuenta en Ajustes para ligarla.</Text>
          )}
        </Card>
      ))}
    </FormScreen>
  );
}
