import { View } from 'react-native';
import { Text } from '@/components/text';

import { FormScreen } from '@/components/form';
import { Icon } from '@/components/icon';
import { Card } from '@/components/screen';
import { GLOSSARY } from '@/features/help/glossary';
import { usePalette } from '@/theme/use-theme-sync';

/** "¿Qué significa?": las palabras de dinero de la app explicadas sin tecnicismos, con su porqué y un consejo. */
export default function GlossaryScreen() {
  const colors = usePalette();
  return (
    <FormScreen>
      <Text className="px-1 text-base text-ink2 dark:text-ink2-dark">
        Las palabras de dinero que vas a ver en FinaMind, explicadas sin rollos. También las encuentras tocando el «?» junto a cada una.
      </Text>
      {GLOSSARY.map((g) => (
        <Card key={g.term} className="gap-1">
          <Text accessibilityRole="header" className="text-lg font-semibold text-ink dark:text-ink-dark">
            {g.term}
          </Text>
          <Text className="text-base text-ink dark:text-ink-dark">{g.meaning}</Text>
          {g.why ? <Text className="mt-1 text-sm text-ink2 dark:text-ink2-dark">¿Por qué importa? {g.why}</Text> : null}
          {g.tip ? (
            <View className="mt-1 flex-row gap-2 rounded-xl bg-brand-soft px-3 py-2 dark:bg-brand-soft-dark">
              <Icon name="lightbulb.fill" size={14} color={colors.brand} style={{ marginTop: 2 }} />
              <Text className="flex-1 text-sm text-ink dark:text-ink-dark">Consejo: {g.tip}</Text>
            </View>
          ) : null}
          {g.example ? (
            <View className="mt-1 rounded-xl bg-fill px-3 py-2 dark:bg-fill-dark">
              <Text className="text-sm text-ink2 dark:text-ink2-dark">Ejemplo: {g.example}</Text>
            </View>
          ) : null}
        </Card>
      ))}
    </FormScreen>
  );
}
