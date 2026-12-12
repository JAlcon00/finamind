import { router } from 'expo-router';
import { Icon } from '@/components/icon';
import { toIconName, type IconName } from '@/theme/icons';
import { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated from 'react-native-reanimated';

import { AddMovementButton } from '@/components/add-button';
import { Chips, Segmented } from '@/components/form';
import { EmptyState, Reveal, Screen } from '@/components/screen';
import { StatementCard } from '@/components/statement-card';
import {
  addMonths,
  cardPaymentDebtById,
  filterMovements,
  formatDate,
  formatMXN,
  FREE_LABEL,
  groupByDay,
  monthStatement,
  todayISO,
  ymOf,
  type FinanceState,
  type MovementFilter,
  type Transaction,
} from '@/domain';
import { useFinance } from '@/state/finance-store';
import { haptic } from '@/services/haptics';
import { useToast } from '@/state/toast-store';
import type { Palette } from '@/theme/colors';
import { enterFade, exitFade, layoutSpring } from '@/theme/motion';
import { usePalette } from '@/theme/use-theme-sync';

type FilterKind = MovementFilter['kind'];

const KINDS: { value: FilterKind; label: string }[] = [
  { value: 'all', label: 'Todo' },
  { value: 'category', label: 'Categoría' },
  { value: 'account', label: 'Cuenta' },
  { value: 'bucket', label: 'Apartado' },
  { value: 'card', label: 'Tarjeta' },
];

const BUCKETS = [
  { value: 'fixed', label: 'Pagos fijos' },
  { value: 'free', label: FREE_LABEL },
  { value: 'savings', label: 'Ahorro' },
];

function optionsFor(kind: FilterKind, s: FinanceState) {
  if (kind === 'category') return s.categories.map((c) => ({ value: c.id, label: c.name }));
  if (kind === 'account') return s.accounts.map((a) => ({ value: a.id, label: a.name }));
  if (kind === 'card') return s.cards.map((c) => ({ value: c.id, label: c.name }));
  if (kind === 'bucket') return BUCKETS;
  return [];
}

function toFilter(kind: FilterKind, value: string | undefined): MovementFilter {
  if (kind === 'all' || !value) return { kind: 'all' };
  if (kind === 'bucket') return { kind, key: value as 'fixed' | 'free' | 'savings' };
  return { kind, id: value };
}

const nameOf = (list: { id: string; name: string }[], id?: string) => list.find((x) => x.id === id)?.name;

const DESCRIBERS: Record<Transaction['type'], (t: Transaction, s: FinanceState) => { title: string; sign: 1 | 0 | -1 }> = {
  income: (t, s) => ({ title: nameOf(s.incomes, t.incomeId) ?? 'Ingreso', sign: 1 }),
  card_payment: (t, s) => ({ title: `Pago ${nameOf(s.cards, t.cardId) ?? 'tarjeta'}`, sign: -1 }),
  saving: (t, s) => ({ title: `Ahorro ${nameOf(s.goals, t.goalId) ?? ''}`, sign: -1 }),
  goal_withdrawal: (t, s) => ({ title: `Retiro ${nameOf(s.goals, t.goalId) ?? ''}`, sign: 1 }),
  expense: (t, s) => ({ title: nameOf(s.categories, t.categoryId) ?? 'Gasto', sign: t.isRefund ? 1 : -1 }),
  // Pasar dinero entre tus cuentas: no es gasto ni ingreso, se muestra sin signo.
  transfer: (t, s) => ({ title: `A ${nameOf(s.accounts, t.toAccountId) ?? 'otra cuenta'}`, sign: 0 }),
};

function describe(t: Transaction, s: FinanceState) {
  const d = DESCRIBERS[t.type](t, s);
  return { ...d, title: t.description ?? d.title };
}

/** Aportaciones y retiros se ven en su meta; lo demás se edita en la hoja de movimiento. */
function openMovement(t: Transaction) {
  if (t.goalId && (t.type === 'saving' || t.type === 'goal_withdrawal')) router.push({ pathname: '/meta/[id]', params: { id: t.goalId } });
  // El traspaso que se anotó con un ingreso se edita desde ese ingreso.
  else if (t.fromTxId) router.push({ pathname: '/movimiento', params: { id: t.fromTxId } });
  else router.push({ pathname: '/movimiento', params: { id: t.id } });
}

const KIND_ICON: Record<Exclude<Transaction['type'], 'expense'>, { icon: IconName; tone: 'income' | 'positive' | 'brand' | 'expense' }> = {
  income: { icon: 'arrow.down.circle.fill', tone: 'income' },
  saving: { icon: 'leaf.fill', tone: 'positive' },
  goal_withdrawal: { icon: 'arrow.uturn.backward.circle.fill', tone: 'brand' },
  card_payment: { icon: 'creditcard.fill', tone: 'expense' },
  transfer: { icon: 'arrow.left.arrow.right.circle.fill', tone: 'brand' },
};

function iconOf(t: Transaction, s: FinanceState, colors: Palette): { icon: IconName; color: string } {
  if (t.type === 'expense') {
    const c = s.categories.find((x) => x.id === t.categoryId);
    return { icon: toIconName(c?.icon), color: c?.color ?? colors.muted };
  }
  const k = KIND_ICON[t.type];
  return { icon: k.icon, color: colors[k.tone] };
}

function DeleteAction({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Borrar movimiento" className="w-24 items-center justify-center gap-1 bg-danger">
      <Icon name="trash.fill" color="#FFFFFF" size={18} />
      <Text className="text-xs font-semibold text-white">Borrar</Text>
    </Pressable>
  );
}

/** FM-47: qué parte de un pago de tarjeta cuenta como gasto. */
function cardPaymentNote(t: Transaction, debtCents: number | undefined): string | undefined {
  if (t.type !== 'card_payment' || debtCents === undefined) return undefined;
  if (debtCents <= 0) return 'Paga compras ya anotadas';
  if (debtCents >= t.amountCents) return 'Cuenta como gasto';
  return `${formatMXN(debtCents)} cuenta como gasto`;
}

function MovementRow({ t, state, debtCents, onDelete, last }: { t: Transaction; state: FinanceState; debtCents?: number; onDelete: (t: Transaction) => void; last: boolean }) {
  const colors = usePalette();
  const swipe = useRef<SwipeableMethods>(null);
  const d = describe(t, state);
  const card = t.type === 'expense' && t.cardId ? state.cards.find((c) => c.id === t.cardId)?.name : undefined;
  const ic = iconOf(t, state, colors);
  const from = t.type === 'transfer' ? `De ${nameOf(state.accounts, t.accountId) ?? 'otra cuenta'} · No es gasto` : undefined;
  const meta = [card && `Tarjeta ${card}`, t.isRefund && 'Devolución', cardPaymentNote(t, debtCents), from].filter(Boolean).join(' · ');
  const amount = `${d.sign > 0 ? '+' : d.sign < 0 ? '−' : ''}${formatMXN(t.amountCents)}`;
  return (
    <Animated.View exiting={exitFade} layout={layoutSpring}>
      <Swipeable
        ref={swipe}
        friction={1.6}
        rightThreshold={48}
        overshootRight={false}
        onSwipeableWillOpen={() => haptic.select()}
        renderRightActions={() => (
          <DeleteAction
            onPress={() => {
              swipe.current?.close();
              onDelete(t);
            }}
          />
        )}>
        <Pressable
          onPress={() => openMovement(t)}
          accessibilityRole="button"
          accessibilityLabel={`${d.title}, ${amount}${meta ? `, ${meta}` : ''}`}
          accessibilityActions={[{ name: 'delete', label: 'Borrar' }]}
          onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && onDelete(t)}
          className="flex-row items-center gap-3 bg-card pl-4 active:bg-fill dark:bg-card-dark dark:active:bg-fill-dark">
          <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: ic.color }}>
            <Icon name={ic.icon} color="#FFFFFF" size={16} />
          </View>
          <View className={`min-h-[56px] flex-1 flex-row items-center py-2.5 pr-4 ${last ? '' : 'border-b border-line dark:border-line-dark'}`}>
            <View className="flex-1 pr-2">
              <Text numberOfLines={1} className="text-base text-ink dark:text-ink-dark">
                {d.title}
              </Text>
              {meta ? <Text className="text-xs text-ink2 dark:text-ink2-dark">{meta}</Text> : null}
            </View>
            <Text className={`text-base font-semibold tabular-nums ${d.sign > 0 ? 'text-positive dark:text-positive-dark' : 'text-ink dark:text-ink-dark'}`}>{amount}</Text>
          </View>
        </Pressable>
      </Swipeable>
    </Animated.View>
  );
}

/**
 * FM-10 + FM-27: movimientos por día, con filtros, edición al tocar y
 * "desliza a la izquierda para borrar" con Deshacer durante 5 s.
 */
export default function MovementsScreen() {
  const state = useFinance((f) => f.state);
  const mutate = useFinance((f) => f.mutate);
  const showToast = useToast((t) => t.show);
  const colors = usePalette();
  const [kind, setKind] = useState<FilterKind>('all');
  const [value, setValue] = useState<string>();
  const [monthShift, setMonthShift] = useState(0);
  const statement = useMemo(() => monthStatement(state, addMonths(ymOf(todayISO()), monthShift), todayISO()), [state, monthShift]);

  const paymentDebt = useMemo(() => cardPaymentDebtById(state, todayISO()), [state]);
  const groups = useMemo(() => groupByDay(filterMovements(state.transactions, toFilter(kind, value), state.categories)), [state, kind, value]);
  const options = optionsFor(kind, state);

  const remove = async (t: Transaction) => {
    haptic.warning();
    await mutate((r) => r.deleteTransaction(t.id));
    showToast('Movimiento borrado', () => mutate((r) => r.restoreTransaction(t.id)).then(() => undefined));
  };

  return (
    <Screen title="Movimientos" action={<AddMovementButton />}>
      <StatementCard st={statement} onShift={(n) => setMonthShift((m) => m + n)} />
      <Segmented
        options={KINDS}
        value={kind}
        onChange={(k) => {
          setKind(k);
          setValue(undefined);
        }}
      />
      {options.length ? (
        <Animated.View entering={enterFade} key={kind}>
          <Chips options={options} value={value} onChange={setValue} />
        </Animated.View>
      ) : null}

      {groups.length === 0 ? (
        <Reveal>
          <EmptyState icon={<Icon name="tray" color={colors.link} size={28} />} title="Sin movimientos" detail="Toca + para registrar un gasto o un ingreso." />
        </Reveal>
      ) : null}

      {groups.map((g, gi) => (
        <Reveal key={g.date} index={gi}>
          <View className="gap-1.5">
            <Text className="px-4 text-[13px] font-semibold text-ink2 dark:text-ink2-dark">{formatDate(g.date)}</Text>
            <View className="overflow-hidden rounded-3xl bg-card dark:bg-card-dark">
              {g.items.map((t, i) => (
                <MovementRow key={t.id} t={t} state={state} debtCents={paymentDebt.get(t.id)} onDelete={remove} last={i === g.items.length - 1} />
              ))}
            </View>
          </View>
        </Reveal>
      ))}
    </Screen>
  );
}
