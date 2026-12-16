/** Pista para la fecha del primer pago: de ella salen el día de la semana o del mes en que te pagan. */
export function payDateHint(frequency: string): string | undefined {
  if (frequency === 'weekly' || frequency === 'biweekly') return 'Si te pagan cada viernes, elige un viernes. Si empezaste a trabajar a medio mes, elige tu primer pago.';
  if (frequency === 'monthly') return 'Cada mes te pagan el mismo día que elijas.';
  return undefined;
}
