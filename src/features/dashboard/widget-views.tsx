import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/text';

import { AccountsCard } from '@/components/accounts-card';
import { BucketBars } from '@/components/bucket-bars';
import { CardsCard } from '@/components/cards-card';
import { IncomeExpenseBars, SpendingDonut } from '@/components/charts';
import { CategoryDonut } from '@/components/category-donut';
import { HelpButton } from '@/components/help-button';
import { HealthCard } from '@/components/health-card';
import { PaycheckCard } from '@/components/paycheck-card';
import { Icon } from '@/components/icon';
import { Kpi } from '@/components/kpis';
import { ProgressBar } from '@/components/progress-bar';
import { ScoreRing } from '@/components/score-ring';
import { StatementCard } from '@/components/statement-card';
import { TrendCard } from '@/components/trend-card';
import { EventRow, UpcomingCard } from '@/components/upcoming-card';
import {
  accountBalances,
  addDays,
  cardStatusIn,
  dayStreak,
  type Dashboard,
  type DashboardCardKey,
  type FinanceState,
  formatMXN,
  FREE_LABEL,
  type ISODate,
  type MonthStatement,
  type MonthTrend,
  type PaycheckPlan,
  shortDate,
  upcomingEvents,
  type WidgetSize,
} from '@/domain';
import type { HelpTopic } from '@/features/help/glossary';
import { useCountUp } from '@/hooks/use-count-up';
import { confirm } from '@/services/confirm';
import { haptic } from '@/services/haptics';
import { useFinance } from '@/state/finance-store';
import { bucketGradient, healthColor, hero, tiles } from '@/theme/colors';
import { toIconName, type IconName } from '@/theme/icons';
import { useIsDark, usePalette } from '@/theme/use-theme-sync';

/**
 * FM-28: contenido de cada widget según su tamaño, como los widgets de iOS:
 * pequeño = el dato clave, mediano = el dato y su contexto, grande = el detalle completo.
 * El marco (fondo, esquinas y tamaño fijo) lo pone la cuadrícula; aquí solo va el contenido.
 */

export interface WidgetData {
  d: Dashboard;
  state: FinanceState;
  today: ISODate;
  trend: MonthTrend[];
  /** FM-31: estado de resultados del mes en curso. */
  statement: MonthStatement;
  /** FM-38: reparto del pago que estás usando. */
  paycheck: PaycheckPlan | null;
}

function Title({ icon, children, tone, help }: { icon: IconName; children: ReactNode; tone?: string; help?: HelpTopic }) {
  const colors = usePalette();
  return (
    <View className="mb-2 flex-row items-center gap-1.5">
      <Icon name={icon} color={tone ?? colors.brand} size={13} weight="semibold" />
      <Text accessibilityRole="header" numberOfLines={1} className="flex-1 text-[13px] font-semibold text-ink2 dark:text-ink2-dark">
        {children}
      </Text>
      {help ? <HelpButton topic={help} size={14} /> : null}
    </View>
  );
}

function Pad({ children, onPress, label }: { children: ReactNode; onPress?: () => void; label?: string }) {
  if (!onPress) return <View className="flex-1 bg-card p-4 dark:bg-card-dark">{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} className="flex-1 bg-card p-4 dark:bg-card-dark">
      {children}
    </Pressable>
  );
}

/** Las tarjetas completas de siempre, para el tamaño grande; el fondo llena todo el widget. */
function Full({ children }: { children: ReactNode }) {
  return <View className="flex-1 bg-card dark:bg-card-dark">{children}</View>;
}

function Empty({ icon, title, detail }: { icon: IconName; title: string; detail: string }) {
  return (
    <Pad>
      <Title icon={icon}>{title}</Title>
      <Text className="text-sm text-ink2 dark:text-ink2-dark">{detail}</Text>
    </Pad>
  );
}

// ----- Reparto de tu pago (FM-38) -----

function PaycheckWidget({ plan, size }: { plan: PaycheckPlan | null; size: WidgetSize }) {
  const colors = usePalette();
  const dark = useIsDark();
  const open = () => router.push('/reparto');
  if (!plan) return <Empty icon="banknote.fill" title="De tu pago" detail="Agrega tu sueldo para saber cuánto apartar cada vez que te pagan." />;
  const label = `Tu pago del ${shortDate(plan.payday.date)}, ${formatMXN(plan.payday.amountCents)}. Apártalo así: ${plan.shares.map((s) => `${s.label} ${formatMXN(s.amountCents)}`).join(', ')}. Abre el detalle`;
  if (size === 'l')
    return (
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={label} className="flex-1 overflow-hidden bg-card dark:bg-card-dark">
        <PaycheckCard plan={plan} />
      </Pressable>
    );
  const warn = plan.shortCents > 0 || plan.raisedCents > 0;
  if (size === 's') {
    const free = plan.shares[plan.shares.length - 1];
    const fixed = plan.shares.find((s) => s.key === 'fixed');
    return (
      <Pad onPress={open} label={label}>
        <Title icon="banknote.fill">{`De tu pago del ${shortDate(plan.payday.date)}`}</Title>
        <View className="flex-1 justify-end gap-1">
          <Text className="text-xs text-ink2 dark:text-ink2-dark">{free.label}</Text>
          <Text className="text-[22px] font-bold text-ink tabular-nums dark:text-ink-dark" adjustsFontSizeToFit numberOfLines={1}>
            {formatMXN(free.amountCents)}
          </Text>
          {fixed ? (
            <Text className="text-xs tabular-nums" style={{ color: warn ? colors.warning : colors.muted }} numberOfLines={1}>
              Pagos fijos {formatMXN(fixed.amountCents)}
            </Text>
          ) : null}
        </View>
      </Pad>
    );
  }
  return (
    <Pad onPress={open} label={label}>
      <Title icon="banknote.fill" help="deTuPago">{`De tu pago del ${shortDate(plan.payday.date)} · ${formatMXN(plan.payday.amountCents)}`}</Title>
      <View className="flex-1 flex-row items-end gap-3">
        {plan.shares.slice(-4).map((s) => (
          <View key={s.key} className="flex-1">
            <View className="flex-row items-center gap-1">
              <View className="h-2 w-2 rounded-full" style={{ backgroundColor: bucketGradient(s.key, false, dark)[0] }} />
              <Text className="flex-1 text-xs text-ink2 dark:text-ink2-dark" numberOfLines={1}>
                {s.label}
              </Text>
            </View>
            <Text className="text-[15px] font-bold text-ink tabular-nums dark:text-ink-dark" adjustsFontSizeToFit numberOfLines={1}>
              {formatMXN(s.amountCents)}
            </Text>
          </View>
        ))}
      </View>
      {warn ? (
        <Text className="mt-1 text-xs font-medium" style={{ color: plan.shortCents > 0 ? colors.danger : colors.warning }} numberOfLines={1}>
          {plan.shortCents > 0 ? `No alcanza: faltan ${formatMXN(plan.shortCents)} para lo que vence` : 'Aparté más para pagos fijos: vence algo pronto'}
        </Text>
      ) : null}
    </Pad>
  );
}

// ----- Libre para gastar -----

function KpisWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  const colors = usePalette();
  const free = useCountUp(d.freeAvailableCents);
  if (size === 'l') {
    return (
      <View className="flex-1 gap-3">
        <LinearGradient
          colors={[hero.from, hero.to]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1, padding: 20, justifyContent: 'center', gap: 4, borderRadius: 24 }}>
          <View accessible accessibilityLabel={`Puedes gastar hoy: ${formatMXN(d.freeAvailableCents)}`}>
            <View className="flex-row items-center gap-1.5">
              <Icon name="dollarsign.circle.fill" color={hero.label} size={14} weight="semibold" />
              <Text className="text-[15px] font-medium" style={{ color: hero.label }}>
                Puedes gastar hoy
              </Text>
              <HelpButton topic="puedesGastarHoy" size={15} tone={hero.label} />
            </View>
            <Text className="text-[44px] font-bold tracking-tight text-white tabular-nums" adjustsFontSizeToFit numberOfLines={1}>
              {formatMXN(free)}
            </Text>
          </View>
        </LinearGradient>
        <View className="flex-row gap-3">
          <Kpi label="Te entra" cents={d.incomeCents} icon="arrow.down.circle.fill" tone={colors.income} />
          <Kpi label="Gastaste" cents={d.totals.expenseCents} icon="arrow.up.circle.fill" tone={colors.expense} />
          <Kpi label="Ahorraste" cents={d.totals.savingCents} icon="leaf.fill" tone={colors.brand} />
        </View>
      </View>
    );
  }
  const small = size === 's';
  const label = `Puedes gastar hoy: ${formatMXN(d.freeAvailableCents)}. Te entra ${formatMXN(d.incomeCents)}, gastaste ${formatMXN(d.totals.expenseCents)}`;
  return (
    <LinearGradient colors={[hero.from, hero.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, padding: 16, justifyContent: 'space-between' }}>
      <View accessible accessibilityLabel={label} className="flex-1 justify-between">
        <View className="flex-row items-center gap-1.5">
          <Icon name="dollarsign.circle.fill" color={hero.label} size={14} weight="semibold" />
          <Text className="text-[13px] font-medium" style={{ color: hero.label }}>
            {small ? 'Para gastar hoy' : 'Puedes gastar hoy'}
          </Text>
          <HelpButton topic="puedesGastarHoy" size={14} tone={hero.label} />
        </View>
        <Text className={`${small ? 'text-[28px]' : 'text-[36px]'} font-bold tracking-tight text-white tabular-nums`} adjustsFontSizeToFit numberOfLines={1}>
          {formatMXN(free)}
        </Text>
        {small ? (
          <Text className="text-xs text-white/80 tabular-nums" numberOfLines={1}>
            Gasto {formatMXN(d.totals.expenseCents)}
          </Text>
        ) : (
          <View className="flex-row gap-4">
            {[
              ['Ingreso', d.incomeCents],
              ['Gasto', d.totals.expenseCents],
              ['Ahorro', d.totals.savingCents],
            ].map(([k, v]) => (
              <View key={k} className="flex-1">
                <Text className="text-xs" style={{ color: hero.label }}>
                  {k}
                </Text>
                <Text className="text-sm font-semibold text-white tabular-nums" adjustsFontSizeToFit numberOfLines={1}>
                  {formatMXN(Number(v))}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </LinearGradient>
  );
}

// ----- Lo que entró y salió en el mes (FM-31) -----

function StatementWidget({ st, size }: { st: MonthStatement; size: WidgetSize }) {
  const colors = usePalette();
  const open = () => router.push('/movimientos');
  if (size === 'l')
    return (
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`Lo que entró y salió en ${st.label}`} className="flex-1 overflow-hidden bg-card dark:bg-card-dark">
        <StatementCard st={st} />
      </Pressable>
    );
  const tone = st.resultCents < 0 ? colors.danger : colors.positive;
  const label = `${st.resultCents < 0 ? 'Te faltan' : 'Te quedan'} hasta hoy en ${st.label}: ${formatMXN(Math.abs(st.resultCents))}. Te entró ${formatMXN(st.receivedCents)}, gastaste ${formatMXN(st.expenseCents)}. Al terminar el mes: ${formatMXN(st.expectedResultCents)}`;
  if (size === 's') {
    return (
      <Pad onPress={open} label={label}>
        <Title icon="list.bullet.rectangle">{st.resultCents < 0 ? 'Te faltan' : 'Te quedan'}</Title>
        <View className="flex-1 justify-end gap-1">
          <Text className="text-[22px] font-bold tabular-nums" style={{ color: tone }} adjustsFontSizeToFit numberOfLines={1}>
            {formatMXN(Math.abs(st.resultCents))}
          </Text>
          <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={1}>
            Al final del mes {formatMXN(st.expectedResultCents)}
          </Text>
        </View>
      </Pad>
    );
  }
  return (
    <Pad onPress={open} label={label}>
      <Title icon="list.bullet.rectangle">{`Tu ${st.label}`}</Title>
      <View className="flex-1 flex-row items-end gap-3">
        {(
          [
            ['Te entró', st.receivedCents, colors.income],
            ['Gastaste', st.expenseCents, undefined],
            ['Te queda', st.resultCents, tone],
          ] as const
        ).map(([k, v, c]) => (
          <View key={k} className="flex-1">
            <Text className="text-xs text-ink2 dark:text-ink2-dark">{k}</Text>
            <Text className="text-[15px] font-bold text-ink tabular-nums dark:text-ink-dark" style={c ? { color: c } : undefined} adjustsFontSizeToFit numberOfLines={1}>
              {formatMXN(v)}
            </Text>
          </View>
        ))}
      </View>
      {st.pendingCents > 0 ? (
        <Text className="mt-1 text-xs text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={1}>
          Falta que te llegue {formatMXN(st.pendingCents)} · al final del mes {formatMXN(st.expectedResultCents)}
        </Text>
      ) : null}
    </Pad>
  );
}

// ----- Semáforo -----

function HealthWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  const dark = useIsDark();
  const { level, score } = d.health;
  if (size === 'l')
    return (
      <Full>
        <HealthCard health={d.health} />
      </Full>
    );
  const color = healthColor(level.key, dark);
  const label = `Cómo vas con tu dinero: ${level.text}, ${score} de 100, ${level.label}`;
  if (size === 's') {
    return (
      <Pad>
        <Title icon="heart.text.square.fill" help="comoVas">¿Cómo vas?</Title>
        <View accessible accessibilityLabel={label} className="flex-1 justify-between">
          <ScoreRing score={score} color={color} icon={toIconName(level.icon)} size={52} />
          <Text className="text-[15px] font-bold text-ink dark:text-ink-dark" numberOfLines={2}>
            {level.text}
          </Text>
        </View>
      </Pad>
    );
  }
  return (
    <Pad>
      <Title icon="heart.text.square.fill" help="comoVas">¿Cómo vas?</Title>
      <View accessible accessibilityLabel={label} className="flex-1 flex-row items-center gap-4">
        <ScoreRing score={score} color={color} icon={toIconName(level.icon)} size={72} />
        <View className="flex-1">
          <Text className="text-xl font-bold text-ink dark:text-ink-dark" numberOfLines={2}>
            {level.text}
          </Text>
          <Text className="text-sm text-ink2 dark:text-ink2-dark">
            {level.label} · {score}/100
          </Text>
          {d.health.caps[0] ? (
            <Text className="mt-1 text-xs font-medium text-danger dark:text-danger-dark" numberOfLines={2}>
              {d.health.caps[0]}
            </Text>
          ) : null}
        </View>
      </View>
    </Pad>
  );
}

// ----- Apartados (cubetas) -----

function BucketsWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  const dark = useIsDark();
  const { budget } = d;
  if (size === 'l')
    return (
      <Full>
        <BucketBars budget={budget} />
      </Full>
    );
  const ratioOf = (spent: number, alloc: number) => (alloc > 0 ? spent / alloc : spent > 0 ? 1 : 0);
  if (size === 's') {
    const f = budget.free;
    const left = f.allocatedCents - f.spentCents;
    const ratio = ratioOf(f.spentCents, f.allocatedCents);
    return (
      <Pad>
        <Title icon="tray.2.fill" help="paraGastar">{FREE_LABEL}</Title>
        <View accessible accessibilityLabel={`${FREE_LABEL}: usaste ${formatMXN(f.spentCents)} de ${formatMXN(f.allocatedCents)}`} className="flex-1 justify-end gap-2">
          <Text className="text-xs text-ink2 dark:text-ink2-dark">{left >= 0 ? 'Te quedan' : 'Te pasaste'}</Text>
          <Text
            className={`text-xl font-bold tabular-nums ${left < 0 ? 'text-danger dark:text-danger-dark' : 'text-ink dark:text-ink-dark'}`}
            adjustsFontSizeToFit
            numberOfLines={1}>
            {formatMXN(Math.abs(left))}
          </Text>
          <ProgressBar ratio={ratio} colors={bucketGradient('free', ratio > 1, dark)} height={8} />
        </View>
      </Pad>
    );
  }
  const rows = [...budget.buckets, budget.free].slice(0, 4);
  return (
    <Pad>
      <Title icon="tray.2.fill" help="apartados">Tus apartados · {formatMXN(budget.incomeCents)}</Title>
      <View className="flex-1 justify-around">
        {rows.map((b) => {
          const ratio = ratioOf(b.spentCents, b.allocatedCents);
          return (
            <View
              key={b.key}
              accessible
              accessibilityLabel={`${b.label}: usado ${formatMXN(b.spentCents)} de ${formatMXN(b.allocatedCents)}${ratio > 1 ? ', excedido' : ''}`}
              className="flex-row items-center gap-3">
              <Text className="w-24 text-xs font-medium text-ink dark:text-ink-dark" numberOfLines={1}>
                {b.label}
              </Text>
              <View className="flex-1">
                <ProgressBar ratio={ratio} colors={bucketGradient(b.key, ratio > 1, dark)} height={8} />
              </View>
              <Text className={`w-10 text-right text-xs tabular-nums ${ratio > 1 ? 'font-semibold text-danger dark:text-danger-dark' : 'text-ink2 dark:text-ink2-dark'}`}>
                {Math.round(ratio * 100)}%
              </Text>
            </View>
          );
        })}
      </View>
    </Pad>
  );
}

// ----- Tendencia -----

function Dot({ color, label }: { color: string; label: string }) {
  return (
    <View className="flex-row items-center gap-1">
      <View className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      <Text className="text-[11px] text-ink2 dark:text-ink2-dark">{label}</Text>
    </View>
  );
}

function TrendWidget({ trend, size }: { trend: MonthTrend[]; size: WidgetSize }) {
  const colors = usePalette();
  if (size === 'l')
    return (
      <Full>
        <TrendCard trend={trend} />
      </Full>
    );
  const now = trend[trend.length - 1];
  if (size === 's') {
    return (
      <Pad>
        <Title icon="chart.bar.fill">{now?.label ?? 'Este mes'}</Title>
        <View
          accessible
          accessibilityLabel={`Este mes: ingresos ${formatMXN(now?.incomeCents ?? 0)}, gastos ${formatMXN(now?.expenseCents ?? 0)}`}
          className="flex-1 justify-end gap-2">
          <View>
            <Dot color={colors.income} label="Ingresos" />
            <Text className="text-[17px] font-bold text-ink tabular-nums dark:text-ink-dark" adjustsFontSizeToFit numberOfLines={1}>
              {formatMXN(now?.incomeCents ?? 0)}
            </Text>
          </View>
          <View>
            <Dot color={colors.expense} label="Gastos" />
            <Text className="text-[17px] font-bold text-ink tabular-nums dark:text-ink-dark" adjustsFontSizeToFit numberOfLines={1}>
              {formatMXN(now?.expenseCents ?? 0)}
            </Text>
          </View>
        </View>
      </Pad>
    );
  }
  const summary = trend.map((m) => `${m.label}: ingresos ${formatMXN(m.incomeCents)}, gastos ${formatMXN(m.expenseCents)}`).join('. ');
  return (
    <Pad>
      <View className="flex-row items-start justify-between">
        <Title icon="chart.bar.fill">6 meses</Title>
        <View className="flex-row gap-3">
          <Dot color={colors.income} label="Ingresos" />
          <Dot color={colors.expense} label="Gastos" />
        </View>
      </View>
      <View accessible accessibilityLabel={summary}>
        <IncomeExpenseBars trend={trend} height={84} mini />
      </View>
    </Pad>
  );
}

// ----- Próximos pagos -----

function UpcomingWidget({ state, today, size }: { state: FinanceState; today: ISODate; size: WidgetSize }) {
  if (size === 'l')
    return (
      <Full>
        <UpcomingCard state={state} today={today} />
      </Full>
    );
  const week = upcomingEvents(state, today, 7).filter((e) => e.date <= addDays(today, 7));
  const open = () => router.push('/calendario');
  if (!week.length) {
    return (
      <Pad onPress={open} label="Próximos 7 días: nada programado. Ver calendario">
        <Title icon="calendar">Próximos 7 días</Title>
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Nada programado esta semana.</Text>
      </Pad>
    );
  }
  if (size === 's') {
    const e = week[0];
    return (
      <Pad onPress={open} label={`Próximo: ${shortDate(e.date)}, ${e.title}${e.amountCents ? `, ${formatMXN(e.amountCents)}` : ''}. Ver calendario`}>
        <Title icon="calendar">Próximo</Title>
        <View className="flex-1 justify-end">
          <Text className="text-xs font-semibold uppercase text-brand dark:text-brand-dark">{shortDate(e.date)}</Text>
          <Text className="text-[15px] font-semibold text-ink dark:text-ink-dark" numberOfLines={2}>
            {e.title}
          </Text>
          {e.amountCents ? <Text className="text-sm text-ink2 tabular-nums dark:text-ink2-dark">{formatMXN(e.amountCents)}</Text> : null}
          {week.length > 1 ? <Text className="mt-1 text-xs text-ink2 dark:text-ink2-dark">+{week.length - 1} más esta semana</Text> : null}
        </View>
      </Pad>
    );
  }
  return (
    <Pad onPress={open} label="Próximos 7 días. Ver calendario">
      <Title icon="calendar">Próximos 7 días</Title>
      {week.slice(0, 3).map((e) => (
        <EventRow key={`${e.kind}${e.date}${e.title}`} e={e} />
      ))}
    </Pad>
  );
}

// ----- Tarjetas -----

function CardsWidget({ state, today, size }: { state: FinanceState; today: ISODate; size: WidgetSize }) {
  if (!state.cards.length) return <Empty icon="creditcard.fill" title="Tarjetas" detail="Aún no registras tarjetas de crédito." />;
  if (size === 'l')
    return (
      <Full>
        <CardsCard state={state} today={today} limit={4} />
      </Full>
    );
  const rows = state.cards
    .map((c) => ({ c, s: cardStatusIn(c, state, today) }))
    .sort((a, b) => (b.s.pendingToPayCents > 0 ? 1 : 0) - (a.s.pendingToPayCents > 0 ? 1 : 0) || a.s.daysToPayment - b.s.daysToPayment);
  const line = (r: (typeof rows)[number]) => (r.s.pendingToPayCents > 0 ? `${formatMXN(r.s.pendingToPayCents)} en ${r.s.daysToPayment} días` : 'No debes nada');
  const open = (id: string) => router.push({ pathname: '/tarjeta/[id]', params: { id } });
  if (size === 's') {
    const r = rows[0];
    return (
      <Pad onPress={() => open(r.c.id)} label={`Tarjeta ${r.c.name}: ${line(r)}. Abre el detalle`}>
        <Title icon="creditcard.fill">Tarjetas</Title>
        <View className="flex-1 justify-end">
          <Text className="text-[15px] font-semibold text-ink dark:text-ink-dark" numberOfLines={1}>
            {r.c.name}
          </Text>
          <Text className="text-sm text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={2}>
            {r.s.pendingToPayCents > 0 ? `Paga ${line(r)}` : line(r)}
          </Text>
          {rows.length > 1 ? <Text className="mt-1 text-xs text-ink2 dark:text-ink2-dark">+{rows.length - 1} más</Text> : null}
        </View>
      </Pad>
    );
  }
  return (
    <Pad>
      <Title icon="creditcard.fill" help="usoLimite">Tarjetas</Title>
      <View className="flex-1 justify-around">
        {rows.slice(0, 2).map((r) => (
          <Pressable
            key={r.c.id}
            onPress={() => open(r.c.id)}
            accessibilityRole="button"
            accessibilityHint="Abre el detalle y el pago de la tarjeta"
            className="min-h-11 justify-center">
            <Text className="text-[15px] font-medium text-ink dark:text-ink-dark" numberOfLines={1}>
              {r.c.name}
            </Text>
            <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={1}>
              {line(r)} · uso {Math.round(r.s.utilization * 100)}%
            </Text>
          </Pressable>
        ))}
      </View>
    </Pad>
  );
}

// ----- Gasto por categoría -----

function DonutWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  if (size === 'l')
    return (
      <Full>
        <CategoryDonut byCategory={d.byCategory} top5={d.top5} radius={70} />
      </Full>
    );
  const total = d.byCategory.reduce((a, c) => a + c.amountCents, 0);
  if (total <= 0) return <Empty icon="chart.pie.fill" title="¿En qué gastas?" detail="Aún no hay gastos en estos días." />;
  const small = size === 's';
  const radius = small ? 38 : 50;
  const pie = <SpendingDonut byCategory={d.byCategory} radius={radius} />;
  return (
    <Pad>
      <Title icon="chart.pie.fill">{small ? 'Gastos' : '¿En qué gastas?'}</Title>
      <View
        accessible
        accessibilityLabel={`Gasto total ${formatMXN(total)}. ${d.top5
          .slice(0, 3)
          .map((c, i) => `${i + 1}. ${c.name}: ${formatMXN(c.amountCents)}`)
          .join(', ')}`}
        className={small ? 'flex-1 items-center justify-between' : 'flex-1 flex-row items-center gap-4'}>
        {pie}
        {small ? (
          <Text className="text-sm font-bold text-ink tabular-nums dark:text-ink-dark" adjustsFontSizeToFit numberOfLines={1}>
            {formatMXN(total)}
          </Text>
        ) : (
          <View className="flex-1 gap-1.5">
            <Text className="text-base font-bold text-ink tabular-nums dark:text-ink-dark">{formatMXN(total)}</Text>
            {d.top5.slice(0, 3).map((c) => (
              <View key={c.categoryId} className="flex-row items-center gap-1.5">
                <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                <Text className="flex-1 text-xs text-ink dark:text-ink-dark" numberOfLines={1}>
                  {c.name}
                </Text>
                <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark">{Math.round((c.amountCents / total) * 100)}%</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </Pad>
  );
}

// ----- Cuentas -----

function AccountsWidget({ state, size }: { state: FinanceState; size: WidgetSize }) {
  const rows = accountBalances(state.accounts, state.transactions);
  if (!rows.length) return <Empty icon="building.columns.fill" title="Cuentas" detail="Agrega tus cuentas en Ajustes." />;
  if (size === 'l')
    return (
      <Full>
        <AccountsCard state={state} limit={6} />
      </Full>
    );
  const total = rows.reduce((a, r) => a + r.balanceCents, 0);
  if (size === 's') {
    return (
      <Pad>
        <Title icon="building.columns.fill">Cuentas</Title>
        <View accessible accessibilityLabel={`Saldo total en ${rows.length} cuentas: ${formatMXN(total)}`} className="flex-1 justify-end">
          <Text className="text-xs text-ink2 dark:text-ink2-dark">Saldo total</Text>
          <Text
            className={`text-xl font-bold tabular-nums ${total < 0 ? 'text-danger dark:text-danger-dark' : 'text-ink dark:text-ink-dark'}`}
            adjustsFontSizeToFit
            numberOfLines={1}>
            {formatMXN(total)}
          </Text>
          <Text className="text-xs text-ink2 dark:text-ink2-dark">
            {rows.length} {rows.length === 1 ? 'cuenta' : 'cuentas'}
          </Text>
        </View>
      </Pad>
    );
  }
  return (
    <Pad>
      <Title icon="building.columns.fill">Cuentas · {formatMXN(total)}</Title>
      <View className="flex-1 justify-around">
        {rows.slice(0, 3).map(({ account, balanceCents }) => (
          <View key={account.id} accessible accessibilityLabel={`${account.name}: ${formatMXN(balanceCents)}`} className="flex-row items-center justify-between gap-2">
            <Text className="flex-1 text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
              {account.name}
            </Text>
            <Text className={`text-sm font-semibold tabular-nums ${balanceCents < 0 ? 'text-danger dark:text-danger-dark' : 'text-ink dark:text-ink-dark'}`}>
              {formatMXN(balanceCents)}
            </Text>
          </View>
        ))}
      </View>
    </Pad>
  );
}

// ----- Días seguidos anotando (FM-43) -----

function NoSpendButton({ today }: { today: ISODate }) {
  const mutate = useFinance((f) => f.mutate);
  const mark = async () => {
    const ok = await confirm({ title: '¿Hoy no gastaste nada?', message: 'Contará para tu racha de días anotando.', confirmLabel: 'No gasté nada' });
    if (!ok) return;
    await mutate((r) => r.markNoSpendDay(today));
    haptic.success();
  };
  return (
    <Pressable
      onPress={mark}
      accessibilityRole="button"
      accessibilityLabel="Hoy no gasté nada"
      accessibilityHint="Cuenta el día para tu racha sin anotar un gasto"
      className="min-h-[36px] items-center justify-center rounded-full bg-brand-soft px-3 dark:bg-brand-soft-dark">
      <Text className="text-[13px] font-semibold text-brand dark:text-brand-dark" numberOfLines={1} adjustsFontSizeToFit>
        Hoy no gasté nada
      </Text>
    </Pressable>
  );
}

function StreakWidget({ state, today, size }: { state: FinanceState; today: ISODate; size: WidgetSize }) {
  const { current, loggedToday } = dayStreak(state, today);
  const flame = current > 0 ? tiles.orange : '#8E8E93';
  const days = `${current} ${current === 1 ? 'día' : 'días'}`;
  const status = loggedToday ? 'Ya anotaste hoy' : current > 0 ? 'Anota hoy para no perderla' : 'Anota algo para empezar';
  const label = `Días seguidos anotando: ${days}. ${status}.`;
  const big = (
    <View className="flex-row items-center gap-1">
      <Icon name="flame.fill" color={flame} size={size === 's' ? 22 : 28} />
      <Text className="text-2xl font-bold tabular-nums text-ink dark:text-ink-dark" numberOfLines={1} adjustsFontSizeToFit>
        {days}
      </Text>
    </View>
  );
  const action = loggedToday ? (
    <Text className="text-xs font-medium text-positive dark:text-positive-dark">✓ {status}</Text>
  ) : (
    <NoSpendButton today={today} />
  );
  if (size === 's') {
    return (
      <Pad>
        <Title icon="flame.fill" tone={tiles.orange}>
          Días seguidos
        </Title>
        <View className="flex-1 justify-between">
          <View accessible accessibilityLabel={label}>{big}</View>
          {action}
        </View>
      </Pad>
    );
  }
  return (
    <Pad>
      <Title icon="flame.fill" tone={tiles.orange}>
        Días seguidos anotando
      </Title>
      <View className="flex-1 flex-row items-center justify-between gap-3">
        <View accessible accessibilityLabel={label} className="flex-1">
          {big}
          <Text className="text-sm text-ink2 dark:text-ink2-dark" numberOfLines={2}>
            {status}
          </Text>
        </View>
        {loggedToday ? null : <NoSpendButton today={today} />}
      </View>
    </Pad>
  );
}

/** Dibuja el widget `k` en el tamaño pedido. */
export function WidgetView({ k, size, data }: { k: DashboardCardKey; size: WidgetSize; data: WidgetData }) {
  switch (k) {
    case 'paycheck':
      return <PaycheckWidget plan={data.paycheck} size={size} />;
    case 'kpis':
      return <KpisWidget d={data.d} size={size} />;
    case 'statement':
      return <StatementWidget st={data.statement} size={size} />;
    case 'health':
      return <HealthWidget d={data.d} size={size} />;
    case 'buckets':
      return <BucketsWidget d={data.d} size={size} />;
    case 'trend':
      return <TrendWidget trend={data.trend} size={size} />;
    case 'upcoming':
      return <UpcomingWidget state={data.state} today={data.today} size={size} />;
    case 'cards':
      return <CardsWidget state={data.state} today={data.today} size={size} />;
    case 'donut':
      return <DonutWidget d={data.d} size={size} />;
    case 'accounts':
      return <AccountsWidget state={data.state} size={size} />;
    case 'streak':
      return <StreakWidget state={data.state} today={data.today} size={size} />;
  }
}
