import { useState } from 'react';
import { View } from 'react-native';

import { Field, MoneyField, PrimaryButton, moneyText } from '@/components/form';
import { Card, CardTitle } from '@/components/screen';
import { Text } from '@/components/text';
import { cardConditionsPatch, formatMXN, parseMXN, todayISO, type CardStatus, type CreditCard } from '@/domain';
import { Stepper } from '@/features/onboarding/shared';
import { confirm } from '@/services/confirm';
import { useFinance } from '@/state/finance-store';

/** Lo que la app calcula que debes hoy: lo que falta pagar del corte más las compras desde que cerró. */
export function owedTodayCents(s: Pick<CardStatus, 'pendingToPayCents' | 'currentPeriodChargesCents'>): number {
  return s.pendingToPayCents + s.currentPeriodChargesCents;
}

/** Editar límite, día de corte, último día para pagar y volver a capturar «¿Cuánto debes hoy?». */
export function CardConditions({ card, status }: { card: CreditCard; status: CardStatus }) {
  const mutate = useFinance((f) => f.mutate);
  const computed = owedTodayCents(status);
  const [limit, setLimit] = useState(moneyText(card.creditLimitCents));
  const [owed, setOwed] = useState(moneyText(computed));
  const [cutoffDay, setCutoffDay] = useState(card.cutoffDay);
  const [paymentDay, setPaymentDay] = useState(card.paymentDay);
  const limitCents = parseMXN(limit || '0');
  const owedCents = parseMXN(owed || '0');
  const owedChanged = owedCents !== null && owedCents !== computed;
  const valid = limitCents !== null && owedCents !== null;
  const patch = valid
    ? cardConditionsPatch(card, { creditLimitCents: limitCents, cutoffDay, paymentDay, owedTodayCents: owedChanged ? owedCents : undefined }, todayISO())
    : {};
  const changed = Object.keys(patch).length > 0;
  // Avisar, no bloquear: deber más que el límite pasa (intereses, comisiones).
  const overLimit = valid && limitCents > 0 && owedCents > limitCents;

  const save = async () => {
    if (!valid || !changed) return;
    if (owedChanged) {
      const ok = await confirm({
        title: '¿Guardar lo que debes hoy?',
        message: `Hoy debes ${formatMXN(owedCents)}. Lo que registraste hasta hoy ya viene ahí; solo sumo lo que anotes después.`,
        confirmLabel: 'Guardar',
      });
      if (!ok) return;
    }
    await mutate((r) => r.updateCard(card.id, patch));
  };

  return (
    <Card className="gap-3">
      <CardTitle>Datos de tu tarjeta</CardTitle>
      <Field label="¿Cuánto debes hoy?" help="estadoCuenta" hint="Ponlo como te lo marca hoy la app de tu banco. Ya trae lo que se cobra solo a la tarjeta (como el gym).">
        <MoneyField value={owed} onChange={setOwed} accessibilityLabel="Cuánto debes hoy" />
      </Field>
      <Field label="¿Cuánto te presta la tarjeta?" help="limite" hint="Tu límite de crédito: lo máximo que puedes gastar con ella.">
        <MoneyField value={limit} onChange={setLimit} accessibilityLabel="Límite de crédito" />
      </Field>
      {overLimit ? (
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Debes más de lo que te presta. Puede pasar por intereses o comisiones; lo guardo igual.</Text>
      ) : null}
      <View className="flex-row justify-between">
        <Field label="Día de corte" help="corte">
          <Stepper value={cutoffDay} onChange={setCutoffDay} min={1} max={31} label="Día de corte" />
        </Field>
        <Field label="Último día para pagar" help="ultimoDia">
          <Stepper value={paymentDay} onChange={setPaymentDay} min={1} max={31} label="Último día para pagar" />
        </Field>
      </View>
      <PrimaryButton label="Guardar cambios" tone="plain" disabled={!valid || !changed} onPress={save} />
    </Card>
  );
}
