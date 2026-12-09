import { View } from 'react-native';
import { Text } from '@/components/text';

import { FormScreen } from '@/components/form';
import { Card } from '@/components/screen';
import { GLOSSARY } from '@/features/help/glossary';

/** "¿Qué significa?": las palabras de dinero de la app explicadas sin tecnicismos. */
export default function GlossaryScreen() {
  return (
    <FormScreen>
      <Text className="px-1 text-base text-ink2 dark:text-ink2-dark">Las palabras de dinero que vas a ver en FinaMind, explicadas sin rollos.</Text>
      {GLOSSARY.map((g) => (
        <Card key={g.term} className="gap-1">
          <Text accessibilityRole="header" className="text-lg font-semibold text-ink dark:text-ink-dark">
            {g.term}
          </Text>
          <Text className="text-base text-ink dark:text-ink-dark">{g.meaning}</Text>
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
