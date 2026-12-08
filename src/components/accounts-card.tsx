import { Pressable, Text, View } from 'react-native';

import { accountBalances, formatMXN, type FinanceState } from '@/domain';

import { Card, CardTitle } from './screen';

const TYPE_ICON = { cash: '💵', debit: '💳', bank: '🏦', other: '👛' } as const;

/** RF-25: saldo de cada cuenta (RN-13). */
export function AccountsCard({ state, onPressAccount }: { state: FinanceState; onPressAccount?: (id: string) => void }) {
  const rows = accountBalances(state.accounts, state.transactions);
  if (!rows.length) return null;
  return (
    <Card>
      <CardTitle>Cuentas</CardTitle>
      <View className="gap-2">
        {rows.map(({ account, balanceCents }) => (
          <Pressable
            key={account.id}
            disabled={!onPressAccount}
            accessibilityRole={onPressAccount ? 'button' : undefined}
            onPress={() => onPressAccount?.(account.id)}
            className="min-h-11 flex-row items-center justify-between py-1"
            accessibilityLabel={`${account.name}: ${formatMXN(balanceCents)}${account.isDefault ? ', cuenta por defecto' : ''}`}>
            <Text className="text-base text-slate-900 dark:text-slate-50">
              {TYPE_ICON[account.type]} {account.name}
              {account.isDefault ? <Text className="text-xs text-slate-500"> · por defecto</Text> : null}
            </Text>
            <Text className={`text-base font-semibold tabular-nums ${balanceCents < 0 ? 'text-red-700 dark:text-red-400' : 'text-slate-900 dark:text-slate-50'}`}>{formatMXN(balanceCents)}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}
