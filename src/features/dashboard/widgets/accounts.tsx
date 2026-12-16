import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/text';
import { accountBalances, type FinanceState, formatMXN, type WidgetSize } from '@/domain';
import { type IconName } from '@/theme/icons';

import { bodyHeight, Money, RowTile, rowsThatFit, useWidgetBox, WidgetShell } from '../widget-kit';
import { Caption, Empty } from './shared';

// Widget del dashboard: Cuentas.

const ACCOUNT_TILE: Record<'cash' | 'debit' | 'bank' | 'other', { icon: IconName; tint: string }> = {
  cash: { icon: 'banknote.fill', tint: '#15803D' },
  debit: { icon: 'creditcard.fill', tint: '#2563EB' },
  bank: { icon: 'building.columns.fill', tint: '#4F46E5' },
  other: { icon: 'wallet.pass.fill', tint: '#64748B' },
};

export function AccountsWidget({ state, size }: { state: FinanceState; size: WidgetSize }) {
  const box = useWidgetBox();
  const rows = accountBalances(state.accounts, state.transactions);
  if (!rows.length) return <Empty k="accounts" icon="building.columns.fill" title="Cuentas" detail="Agrega tus cuentas en Ajustes." />;
  const total = rows.reduce((a, r) => a + r.balanceCents, 0);
  const tone = total < 0 ? 'text-danger dark:text-danger-dark' : 'text-ink dark:text-ink-dark';
  // Con dos cuentas o más, tocar el widget abre "Mover dinero" (antes era un tipo más en Nuevo movimiento).
  const move = rows.length > 1 ? { onPress: () => router.push({ pathname: '/movimiento', params: { kind: 'transfer' } }), label: `Cuentas, saldo total ${formatMXN(total)}. Toca para mover dinero entre tus cuentas` } : {};
  if (size === 's') {
    return (
      <WidgetShell accentKey="accounts" icon="building.columns.fill" title="Cuentas" {...move}>
        <View accessible accessibilityLabel={`Saldo total en ${rows.length} cuentas: ${formatMXN(total)}`} className="flex-1">
          <Caption>Saldo total</Caption>
          <Money cents={total} size={20} className={tone} />
          <Text className="text-xs text-ink2 dark:text-ink2-dark">
            {rows.length} {rows.length === 1 ? 'cuenta' : 'cuentas'}
          </Text>
        </View>
      </WidgetShell>
    );
  }
  const large = size === 'l';
  const rowH = large ? 40 : 26;
  const fit = rowsThatFit(bodyHeight(box, large ? 46 : 0), rowH);
  return (
    <WidgetShell accentKey="accounts" icon="building.columns.fill" title={large ? 'Cuentas' : `Cuentas · ${formatMXN(total)}`} help="saldo" {...move}>
      {large ? (
        <View className="mb-2">
          <Caption>Saldo total</Caption>
          <Money cents={total} size={24} className={tone} />
        </View>
      ) : null}
      <View>
        {rows.slice(0, fit).map(({ account, balanceCents }) => {
          const t = ACCOUNT_TILE[account.type];
          return (
            <View key={account.id} style={{ height: rowH }} accessible accessibilityLabel={`${account.name}: ${formatMXN(balanceCents)}`} className="flex-row items-center gap-2.5">
              <RowTile icon={t.icon} color={t.tint} size={large ? 28 : 20} />
              <Text className="flex-1 text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
                {account.name}
              </Text>
              <Text className={`text-sm font-semibold tabular-nums ${balanceCents < 0 ? 'text-danger dark:text-danger-dark' : 'text-ink dark:text-ink-dark'}`}>
                {formatMXN(balanceCents)}
              </Text>
            </View>
          );
        })}
      </View>
    </WidgetShell>
  );
}
