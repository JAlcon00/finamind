import { router } from 'expo-router';

import { CardForm } from '@/components/card-form';
import { FormScreen } from '@/components/form';

export default function NewCardScreen() {
  return (
    <FormScreen>
      <CardForm onSaved={() => router.back()} />
    </FormScreen>
  );
}
