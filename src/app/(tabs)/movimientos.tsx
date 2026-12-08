import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AddMovementButton } from '@/components/add-button';
import { Chips, Segmented } from '@/components/form';
import { Card, EmptyState, Screen } from '@/components/screen';
import { filterMovements, formatDate, formatMXN, groupByDay, type FinanceState, type MovementFilter, type Transaction } from '@/domain';
import { useFinance } from '@/state/finance-store';
import { usePalette } from '@/theme/use-theme-sync';

type FilterKind = MovementFilter['kind'];

const KINDS: { value: FilterKind; label: string }[] = [
  { value: 'all', label: 'Todo' },
  { value: 'category', label: 'Categoría' },
  { value: 'account', label: 'Cuenta' },
  { value: 'bucket', label: 'Cubeta' },
  { value: 'card', label: 'Tarjeta' },
];

const BUCKETS = [
  { value: 'fixed', label: 'Fijos' },
  { value: 'free', label: 'Libre' },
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

const DESCRIBERS: Record<Transaction['type'], (t: Transaction, s: FinanceState) => { title: string; sign: 1 | -1 }> = {
  income: (t, s) => ({ title: nameOf(s.incomes, t.incomeId) ?? 'Ingreso', sign: 1 }),
  card_payment: (t, s) => ({ title: `Pago ${nameOf(s.cards, t.cardId) ?? 'tarjeta'}`, sign: -1 }),
  saving: (t, s) => ({ title: `Ahorro ${nameOf(s.goals, t.goalId) ?? ''}`, sign: -1 }),
  goal_withdrawal: (t, s) => ({ title: `Retiro ${nameOf(s.goals, t.goalId) ?? ''}`, sign: 1 }),
  expense: (t, s) => ({ title: nameOf(s.categories, t.categoryId) ?? 'Gasto', sign: t.isRefund ? 1 : -1 }),
};

function describe(t: Transaction, s: FinanceState) {
  const d = DESCRIBERS[t.type](t, s);
  return { ...d, title: t.description ?? d.title };
}

/** Aportaciones y retiros se ven en su meta; lo demás se edita en la hoja de movimiento. */
function openMovement(t: Transaction) {
  if (t.goalId && (t.type === 'saving' || t.type === 'goal_withdrawal')) router.push({ pathname: '/meta/[id]', params: { id: t.goalId } });
  else router.push({ pathname: '/movimiento', params: { id: t.id } });
}

/** FM-10: movimientos por día, con filtros y edición al tocar. */
export default function MovementsScreen() {
  const state = useFinance((f) => f.state);
  const colors = usePalette();
  const [kind, setKind] = useState<FilterKind>('all');
  const [value, setValue] = useState<string>();

  const groups = useMemo(() => groupByDay(filterMovements(state.transactions, toFilter(kind, value), state.categories)), [state, kind, value]);
  const options = optionsFor(kind, state);

  return (
    <Screen title="Movimientos" action={<AddMovementButton />}>
      <Segmented
        options={KINDS}
        value={kind}
        onChange={(k) => {
          setKind(k);
          setValue(undefined);
        }}
      />
      {options.length ? <Chips options={options} value={value} onChange={setValue} /> : null}

      {groups.length === 0 ? (
        <EmptyState icon={<SymbolView name="tray" tintColor={colors.muted} size={40} />} title="Sin movimientos" detail="Toca + para registrar un gasto o un ingreso." />
      ) : null}

      {groups.map((g) => (
        <View key={g.date} className="gap-2">
          <Text className="px-1 text-xs font-semibold uppercase text-slate-600 dark:text-slate-400">{formatDate(g.date)}</Text>
          <Card className="gap-1 py-2">
            {g.items.map((t) => {
              const d = describe(t, state);
              const card = t.type === 'expense' && t.cardId ? state.cards.find((c) => c.id === t.cardId)?.name : undefined;
              return (
                <Pressable key={t.id} onPress={() => openMovement(t)} className="flex-row items-center justify-between py-2" accessibilityRole="button">
                  <View className="flex-1 pr-2">
                    <Text numberOfLines={1} className="text-base text-slate-900 dark:text-slate-50">
                      {d.title}
                    </Text>
                    {card || t.isRefund ? (
                      <Text className="text-xs text-slate-500 dark:text-slate-400">{[card && `💳 ${card}`, t.isRefund && 'Devolución'].filter(Boolean).join(' · ')}</Text>
                    ) : null}
                  </View>
                  <Text className={`text-base font-semibold tabular-nums ${d.sign > 0 ? 'text-green-700 dark:text-green-400' : 'text-slate-900 dark:text-slate-50'}`}>
                    {d.sign > 0 ? '+' : '−'}
                    {formatMXN(t.amountCents)}
                  </Text>
                </Pressable>
              );
            })}
          </Card>
        </View>
      ))}
    </Screen>
  );
}
