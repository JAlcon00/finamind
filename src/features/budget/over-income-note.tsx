import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { usePalette } from '@/theme/use-theme-sync';

/**
 * Aviso (no bloqueo) cuando los apartados piden más de lo que ganas. Se deja guardar igual: quizá solo
 * anotaste parte de tus ingresos (por ejemplo, una quincena) y agregarás el resto después. El motor ya
 * reparte por prioridad hasta donde alcanza y "Para gastar" se queda en 0.
 */
export function OverIncomeNote({ pct, order }: { pct: number; order: string }) {
  const colors = usePalette();
  return (
    <View accessible className="flex-row gap-3 rounded-2xl bg-warning-soft px-4 py-3 dark:bg-warning-soft-dark">
      <Icon name="exclamationmark.triangle.fill" color={colors.warning} size={18} />
      <View className="flex-1 gap-1">
        <Text className="text-sm font-semibold text-warning dark:text-warning-dark">
          Lo que apartas es {Math.round(pct)}% de lo que ganas
        </Text>
        <Text className="text-sm leading-5 text-ink dark:text-ink-dark">
          Puedes seguir así. Si todavía te falta anotar algún ingreso, agrégalo después en Ajustes › Ingresos y el reparto se acomoda solo. Mientras
          tanto, {order} y lo que no alcance queda pendiente.
        </Text>
      </View>
    </View>
  );
}
