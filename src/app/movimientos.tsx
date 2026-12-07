import { SymbolView } from 'expo-symbols';
import { Text, View } from 'react-native';

import { Card, EmptyState, Screen } from '@/components/screen';
import { formatDate, formatMXN, signedAmount } from '@/domain';
import { useFinance } from '@/state/finance-store';
import { usePalette } from '@/theme/use-theme-sync';

/** Lista de movimientos. Captura, filtros y edición llegan con FM-09 y FM-10. */
export default function MovementsScreen() {
  const { transactions, categories } = useFinance((f) => f.state);
  const colors = usePalette();
  const name = (id?: string) => categories.find((c) => c.id === id)?.name ?? 'Sin categoría';

  return (
    <Screen title="Movimientos">
      {transactions.length === 0 ? (
        <EmptyState
          icon={<SymbolView name="tray" tintColor={colors.muted} size={40} />}
          title="Sin movimientos"
          detail="Aquí verás tus gastos e ingresos. La captura en 3 toques llega en la siguiente historia (FM-09)."
        />
      ) : (
        <Card className="gap-3">
          {transactions.map((t) => (
            <View key={t.id} className="flex-row justify-between">
              <View>
                <Text className="text-base text-slate-900 dark:text-slate-50">{t.description ?? name(t.categoryId)}</Text>
                <Text className="text-xs text-slate-500 dark:text-slate-400">{formatDate(t.date)}</Text>
              </View>
              <Text className="text-base font-medium text-slate-900 dark:text-slate-50">{formatMXN(signedAmount(t))}</Text>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
