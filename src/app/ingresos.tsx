import { router } from 'expo-router';
import { View } from 'react-native';
import { Text } from '@/components/text';

import { AccountChips } from '@/components/account-chips';
import { FormScreen, LinkButton } from '@/components/form';
import { Card } from '@/components/screen';
import { amountOn, formatDate, formatMXN, incomeAccount, incomeForwardAccount, todayISO, type Account, type Income } from '@/domain';
import { INCOME_FREQS } from '@/features/incomes/income-amount-fields';
import { confirm } from '@/services/confirm';
import { useFinance } from '@/state/finance-store';

const FREQ_LABEL = Object.fromEntries(INCOME_FREQS.map((f) => [f.value, f.label.toLowerCase()]));

/** Aviso del último cambio de monto: el que viene (aún no llega) o desde cuándo aplica el actual. */
function changeNote(i: Income, today: string): string | undefined {
  const changes = i.amountChanges ?? [];
  const next = changes.find((c) => c.from > today);
  if (next) return `Desde el ${formatDate(next.from)} te llegarán ${formatMXN(next.amountCents)}.`;
  const last = changes[changes.length - 1];
  return last ? `Así desde el ${formatDate(last.from)}. Antes de esa fecha se queda lo de antes.` : undefined;
}

/** Liga cada ingreso fijo a la cuenta donde se deposita: al registrar el pago, el saldo de esa cuenta sube. */
export default function IncomesScreen() {
  const { incomes, accounts } = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const today = todayISO();

  const change = async (incomeId: string, name: string, accountId: string | undefined) => {
    const acc = accounts.find((a) => a.id === accountId);
    const ok = await confirm({
      title: acc ? `¿Depositar ${name} en ${acc.name}?` : `¿Quitar la cuenta de ${name}?`,
      message: acc ? 'Al registrar cada pago se propone esta cuenta y su saldo sube.' : 'Al registrar cada pago elegirás la cuenta a mano.',
      confirmLabel: acc ? 'Ligar' : 'Quitar',
    });
    if (ok) await mutate((r) => r.setIncomeAccount(incomeId, accountId ?? null));
  };

  const forward = async (income: Income, accountId: string | undefined) => {
    const acc = accounts.find((a) => a.id === accountId);
    const ok = await confirm({
      title: acc ? `¿Pasas ${income.name} a ${acc.name}?` : `¿${income.name} se queda donde cae?`,
      message: acc
        ? `Al anotar cada pago también anoto que lo moviste a ${acc.name}. Cuenta una sola vez como ingreso y no como gasto.`
        : 'Al anotar cada pago ya no anoto que lo mueves a otra cuenta.',
      confirmLabel: acc ? 'Sí, lo paso' : 'Quitar',
    });
    if (ok) await mutate((r) => r.setIncomeForward(income.id, accountId ?? null));
  };

  return (
    <FormScreen>
      <Text className="px-1 text-sm text-ink2 dark:text-ink2-dark">
        Si anotaste mal tu sueldo o cada cuánto te pagan, corrígelo aquí. Si te suben el sueldo, dime desde qué pago. Elige también dónde te depositan cada ingreso y, si lo mueves a otra cuenta en cuanto llega, a cuál. Las tarjetas de crédito no aparecen: un ingreso solo llega a efectivo, débito o banco.
      </Text>
      {incomes.length === 0 ? <Text className="px-1 text-base text-ink dark:text-ink-dark">Aún no anotas tu sueldo ni otros pagos que llegan siempre.</Text> : null}
      {incomes.map((i) => (
        <Card key={i.id} className="gap-2">
          <View>
            <Text className="text-base font-semibold text-ink dark:text-ink-dark">{i.name}</Text>
            <Text className="text-sm text-ink2 dark:text-ink2-dark">
              {formatMXN(amountOn(i, today))} {FREQ_LABEL[i.frequency] ?? ''}
              {incomeAccount(i, accounts) ? ` · se deposita en ${incomeAccount(i, accounts)!.name}` : ''}
              {incomeForwardAccount(i, accounts) ? ` y lo pasas a ${incomeForwardAccount(i, accounts)!.name}` : ''}
            </Text>
            {changeNote(i, today) ? <Text className="text-sm text-ink2 dark:text-ink2-dark">{changeNote(i, today)}</Text> : null}
          </View>
          <LinkButton label="Corregir cuánto y cada cuánto me pagan" onPress={() => router.push({ pathname: '/ingreso-editar', params: { id: i.id } })} />
          <LinkButton label="Me subieron o bajaron lo que me pagan" onPress={() => router.push({ pathname: '/ingreso-cambio', params: { id: i.id } })} />
          {accounts.length ? (
            <>
              <AccountChips accounts={accounts} value={i.accountId} onChange={(id) => change(i.id, i.name, id)} noneLabel="Sin cuenta" />
              <ForwardChips income={i} accounts={accounts} onChange={(id) => forward(i, id)} />
            </>
          ) : (
            <Text className="text-sm text-ink2 dark:text-ink2-dark">Agrega una cuenta en Ajustes para ligarla.</Text>
          )}
        </Card>
      ))}
    </FormScreen>
  );
}

/** "¿Lo pasas a otra cuenta?": p. ej. te pagan en la cuenta de nómina y lo mueves todo a la que usas. */
function ForwardChips({ income, accounts, onChange }: { income: Income; accounts: Account[]; onChange: (id: string | undefined) => void }) {
  const others = accounts.filter((a) => a.id !== income.accountId);
  if (!income.accountId || others.length === 0) return null;
  return (
    <View className="gap-1">
      <Text className="text-sm text-ink2 dark:text-ink2-dark">¿Lo pasas a otra cuenta en cuanto llega?</Text>
      <AccountChips accounts={others} value={incomeForwardAccount(income, accounts)?.id} onChange={onChange} noneLabel="Se queda ahí" />
    </View>
  );
}
