
import { CardForm } from '@/components/card-form';
import { FormScreen } from '@/components/form';
import { goBack } from '@/services/navigation';

export default function NewCardScreen() {
  return (
    <FormScreen>
      <CardForm onSaved={() => goBack()} />
    </FormScreen>
  );
}
