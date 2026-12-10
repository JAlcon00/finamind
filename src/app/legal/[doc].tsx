import { Stack, useLocalSearchParams } from 'expo-router';

import { FormScreen } from '@/components/form';
import { isLegalDoc, LEGAL_DOCS } from '@/features/legal/documents';
import { LegalText } from '@/features/legal/legal-text';

/** Términos y condiciones o Aviso de privacidad, leídos de docs/ (la misma fuente que la URL pública). */
export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const key = isLegalDoc(doc) ? doc : 'terminos';
  const { title, source } = LEGAL_DOCS[key];
  return (
    <FormScreen>
      <Stack.Screen options={{ title }} />
      <LegalText source={source} />
    </FormScreen>
  );
}
