import { Icon } from '@/components/icon';
import type { IconName } from '@/theme/icons';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';

import { accountBalances, formatMXN, type FinanceState } from '@/domain';
import { tiles } from '@/theme/colors';
import { usePalette } from '@/theme/use-theme-sync';

import { PaymentCardThumb } from './payment-card';
import { Card, CardTitle } from './screen';

const TYPE_ICON: Record<'cash' | 'debit' | 'bank' | 'other', { icon: IconName; tint: string }> = {
  cash: { icon: 'banknote.fill', tint: tiles.green },
  debit: { icon: 'creditcard.fill', tint: tiles.blue },
  bank: { icon: 'building.columns.fill', tint: tiles.indigo },
  other: { icon: 'wallet.pass.fill', tint: tiles.gray },
};

/** RF-25: saldo de cada cuenta (RN-13). */
export function AccountsCard({ state, onPressAccount, limit }: { state: FinanceState; onPressAccount?: (id: string) => void; limit?: number }) {
  const colors = usePalette();
  const rows = accountBalances(state.accounts, state.transactions).slice(0, limit);
  if (!rows.length) return null;
  return (
    <Card>
      <CardTitle help="saldo">Cuentas</CardTitle>
      <View>
        {rows.map(({ account, balanceCents }, i) => {
          const t = TYPE_ICON[account.type];
          return (
            <Pressable
              key={account.id}
              disabled={!onPressAccount}
              accessibilityRole={onPressAccount ? 'button' : undefined}
              onPress={() => onPressAccount?.(account.id)}
              className={`min-h-12 flex-row items-center gap-3 py-2 ${i < rows.length - 1 ? 'border-b border-line dark:border-line-dark' : ''}`}
              accessibilityLabel={`${account.name}${account.label ? `, ${account.label}` : ''}: ${formatMXN(balanceCents)}${account.isDefault ? ', cuenta por defecto' : ''}`}>
              {account.type === 'debit' ? (
                <PaymentCardThumb id={account.id} design={account.design} last4={account.last4} />
              ) : (
                <View className="h-8 w-8 items-center justify-center rounded-[9px]" style={{ backgroundColor: t.tint }}>
                  <Icon name={t.icon} color="#FFFFFF" size={16} />
                </View>
              )}
              <View className="flex-1">
                <Text className="text-base text-ink dark:text-ink-dark">{account.name}</Text>
                {account.label || account.isDefault ? (
                  <Text className="text-xs text-ink2 dark:text-ink2-dark">{[account.label, account.isDefault ? 'Por defecto' : null].filter(Boolean).join(' · ')}</Text>
                ) : null}
              </View>
              <Text className={`text-base font-semibold tabular-nums ${balanceCents < 0 ? 'text-danger dark:text-danger-dark' : 'text-ink dark:text-ink-dark'}`}>
                {formatMXN(balanceCents)}
              </Text>
              {onPressAccount ? <Icon name="ellipsis.circle" color={colors.muted} size={18} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}
