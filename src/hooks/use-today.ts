import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { todayISO } from '@/domain';

/** Fecha de hoy que se actualiza al volver a la app (si la dejaste abierta de un día para otro). */
export function useToday(): string {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setToday(todayISO());
    });
    return () => sub.remove();
  }, []);
  return today;
}
