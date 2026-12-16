import { Stack, useLocalSearchParams } from 'expo-router';

import { PROFILE_TASKS, type ProfileTask } from '@/domain';
import { AccountsStep } from '@/features/onboarding/accounts-step';
import { CardsStep } from '@/features/onboarding/cards-step';
import { FixedStep } from '@/features/onboarding/fixed-step';
import { GoalsStep } from '@/features/onboarding/goals-step';
import { goBack } from '@/services/navigation';

const TITLE: Record<ProfileTask, string> = {
  cards: 'Tarjetas de crédito',
  fixed: 'Pagos fijos',
  accounts: 'Tus cuentas',
  goals: 'Tus metas',
};

/** FM-55: lo que el onboarding ya no pregunta, con los mismos pasos de antes, abierto desde «Completa tu perfil». */
export default function CompleteProfileScreen() {
  const { que } = useLocalSearchParams<{ que?: string }>();
  const task: ProfileTask = PROFILE_TASKS.includes(que as ProfileTask) ? (que as ProfileTask) : 'cards';
  const done = () => goBack();
  return (
    <>
      <Stack.Screen options={{ title: TITLE[task] }} />
      {task === 'cards' ? <CardsStep next={done} /> : null}
      {task === 'fixed' ? <FixedStep next={done} /> : null}
      {task === 'accounts' ? <AccountsStep next={done} /> : null}
      {task === 'goals' ? <GoalsStep finish={done} /> : null}
    </>
  );
}
