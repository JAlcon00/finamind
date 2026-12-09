import { debtLookalikes, lookalikeMessage, todayISO, type FinanceState, type FixedDraft } from '@/domain';
import { confirm } from '@/services/confirm';

/**
 * Antes de agregar un pago fijo: si se parece a una deuda que ya se aparta sola (tarjeta, compra a meses,
 * préstamo), pregunta. Resuelve `true` si no se parece a nada o si la persona dice que es otra cosa.
 */
export async function confirmNotDuplicate(state: FinanceState, draft: FixedDraft): Promise<boolean> {
  const list = debtLookalikes(state, draft, todayISO());
  if (!list.length) return true;
  return confirm({
    title: '¿Esto ya lo tienes registrado?',
    message: `${lookalikeMessage(list)}\n\nSi es lo mismo, no lo agregues: así no se cuenta dos veces.`,
    confirmLabel: 'Es otra cosa, agrégalo',
    cancelLabel: 'No lo agregues',
  });
}
