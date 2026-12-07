import { SymbolView } from 'expo-symbols';

import { EmptyState, Screen } from '@/components/screen';
import { usePalette } from '@/theme/use-theme-sync';

/** Metas con barra gamificada: FM-12. */
export default function GoalsScreen() {
  const colors = usePalette();
  return (
    <Screen title="Metas">
      <EmptyState
        icon={<SymbolView name="flag.checkered" tintColor={colors.muted} size={40} />}
        title="Aún no tienes metas"
        detail="Crea una meta con monto y fecha límite, y la app te dirá cuánto aportar por periodo (FM-12)."
      />
    </Screen>
  );
}
