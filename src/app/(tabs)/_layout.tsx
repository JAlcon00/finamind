import { router } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useEffect, useRef } from 'react';

import { pendingPeriodClose, todayISO } from '@/domain';
import { useFinance } from '@/state/finance-store';
import { FONT_FAMILY } from '@/theme/font-weight';
import { usePalette } from '@/theme/use-theme-sync';

/** FM-16: al abrir la app en un periodo nuevo, pregunta una vez qué hacer con el sobrante de Libre. */
function usePeriodClosePrompt() {
  const state = useFinance((f) => f.state);
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !pendingPeriodClose(state, todayISO())) return;
    asked.current = true;
    setTimeout(() => router.push('/cierre'), 600);
  }, [state]);
}

export default function TabsLayout() {
  const colors = usePalette();
  usePeriodClosePrompt();
  return (
    <NativeTabs tintColor={colors.tint} labelStyle={{ fontFamily: FONT_FAMILY.medium }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Inicio</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="movimientos">
        <NativeTabs.Trigger.Label>Movimientos</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="list.bullet.rectangle" md="list_alt" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="metas">
        <NativeTabs.Trigger.Label>Metas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'flag', selected: 'flag.fill' }} md="flag" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ajustes">
        <NativeTabs.Trigger.Label>Ajustes</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
