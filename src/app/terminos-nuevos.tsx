import { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FormScreen, PrimaryButton } from '@/components/form';
import { AcceptTerms } from '@/features/legal/accept-terms';
import { LEGAL_VERSION } from '@/features/legal/documents';
import { StepIntro } from '@/features/onboarding/shared';
import { usePreferences } from '@/state/preferences-store';

/**
 * Se muestra una sola vez a quien ya usaba la app cuando los Términos o el Aviso de privacidad cambian
 * (LEGAL_VERSION). Quien es nuevo los acepta en el primer paso del onboarding y nunca ve esta pantalla.
 */
export default function NewTermsScreen() {
  const acceptLegal = usePreferences((p) => p.acceptLegal);
  const [checked, setChecked] = useState(false);
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-canvas dark:bg-canvas-dark">
      <FormScreen footer={<PrimaryButton label="Continuar" disabled={!checked} onPress={() => acceptLegal(LEGAL_VERSION)} />}>
        <StepIntro
          title="Antes de seguir"
          detail="Agregamos Términos y condiciones y el Aviso de privacidad. Tus datos siguen solo en tu teléfono. Léelos cuando quieras desde Ajustes › Legal."
        />
        <AcceptTerms checked={checked} onChange={setChecked} />
      </FormScreen>
    </SafeAreaView>
  );
}
