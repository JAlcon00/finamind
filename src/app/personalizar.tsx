import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { CardLookFields, lookDraftFrom } from '@/components/card-look-fields';
import { FormScreen, PrimaryButton } from '@/components/form';
import { cardDesign, cardLookFromInput } from '@/domain';
import { confirm } from '@/services/confirm';
import { useFinance } from '@/state/finance-store';
import { goBack } from '@/services/navigation';

/** Cambiar nombre, etiqueta, últimos 4, red y color de una tarjeta de crédito (`card`) o de débito (`account`). */
export default function CustomizeCardScreen() {
  const { kind, id } = useLocalSearchParams<{ kind: 'card' | 'account'; id: string }>();
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const item = kind === 'card' ? state.cards.find((c) => c.id === id) : state.accounts.find((a) => a.id === id);
  const [look, setLook] = useState(() => (item ? lookDraftFrom(item, cardDesign(item.id, item.design).key) : null));
  if (!item || !look) return null;

  const valid = look.name.trim().length > 0;
  const save = async () => {
    if (!valid || !(await confirm({ title: '¿Guardar los cambios?', message: `${look.name.trim()} se verá como en la vista previa.`, confirmLabel: 'Guardar' }))) return;
    const patch = { name: look.name.trim(), ...cardLookFromInput(look) };
    await mutate((r) => (kind === 'card' ? r.updateCard(item.id, patch) : r.updateAccount(item.id, patch)));
    goBack();
  };

  return (
    <FormScreen footer={<PrimaryButton label="Guardar" onPress={save} disabled={!valid} />}>
      <Stack.Screen options={{ title: 'Personalizar tarjeta' }} />
      <CardLookFields previewId={item.id} kind={kind === 'card' ? 'credit' : 'debit'} value={look} onChange={setLook} namePlaceholder={item.name} />
    </FormScreen>
  );
}
