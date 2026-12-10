import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, View } from 'react-native';

import { IncomeExpenseBars, SpendingDonut } from '@/components/charts';
import { HelpButton } from '@/components/help-button';
import { Icon } from '@/components/icon';
import { PaymentCardThumb } from '@/components/payment-card';
import { ProgressBar } from '@/components/progress-bar';
import { ScoreRing } from '@/components/score-ring';
import { Text } from '@/components/text';
import { EVENT_ICON } from '@/components/upcoming-card';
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
  inDays,
  type ISODate,
  type MonthStatement,
  type MonthTrend,
  type PaycheckPlan,
  shortDate,
  upcomingEvents,
  type WidgetSize,
} from '@/domain';
import { confirm } from '@/services/confirm';
import { haptic } from '@/services/haptics';
import { useFinance } from '@/state/finance-store';
import { bucketGradient, healthColor, hero, tiles, widgetAccent } from '@/theme/colors';
import { toIconName, type IconName } from '@/theme/icons';
import { useIsDark, usePalette } from '@/theme/use-theme-sync';

import { bodyHeight, heroFont, IconTile, Money, padFor, RowTile, rowsThatFit, useWidgetBox, WidgetShell } from './widget-kit';

/**
 * FM-28 + FM-44: contenido de cada widget según su tamaño, como los widgets de iOS:
 * pequeño = el dato clave, mediano = el dato y su contexto, grande = el detalle que quepa.
 * Todo se mide contra el tamaño real del widget (`useWidgetBox`): nada se corta ni se sale,
 * en cualquier iPhone y con texto grande. La cuadrícula pone el marco; aquí va el contenido.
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

/** Etiqueta chica arriba de una cifra. */
function Caption({ children, tone }: { children: string; tone?: string }) {
  return (
    <Text className={`text-xs ${tone ? '' : 'text-ink2 dark:text-ink2-dark'}`} style={tone ? { color: tone } : undefined} numberOfLines={1}>
      {children}
    </Text>
  );
}

function Empty({ k, icon, title, detail }: { k: DashboardCardKey; icon: IconName; title: string; detail: string }) {
  return (
    <WidgetShell accentKey={k} icon={icon} title={title}>
      <Text className="text-sm text-ink2 dark:text-ink2-dark" numberOfLines={4}>
        {detail}
      </Text>
    </WidgetShell>
  );
}

/** Columnas de cifras con su etiqueta (mediano). */
function Figures({ items }: { items: { label: string; cents: number; tone?: string; dot?: string }[] }) {
  return (
    <View className="flex-row gap-3">
      {items.map((it) => (
        <View key={it.label} className="flex-1">
          <View className="flex-row items-center gap-1">
            {it.dot ? <View className="h-2 w-2 rounded-full" style={{ backgroundColor: it.dot }} /> : null}
            <Text className="flex-1 text-xs text-ink2 dark:text-ink2-dark" numberOfLines={1}>
              {it.label}
            </Text>
          </View>
          <Money cents={it.cents} size={19} count={false} className="text-ink dark:text-ink-dark" style={it.tone ? { color: it.tone } : undefined} />
        </View>
      ))}
    </View>
  );
}

// ----- Reparto de tu pago (FM-38) -----

function SplitBar({ plan, height = 10 }: { plan: PaycheckPlan; height?: number }) {
  const dark = useIsDark();
  const total = plan.payday.amountCents;
  if (total <= 0) return null;
  return (
    <View style={{ height }} className="flex-row overflow-hidden rounded-full bg-fill dark:bg-fill-dark" importantForAccessibility="no-hide-descendants">
      {plan.shares
        .filter((s) => s.amountCents > 0)
        .map((s) => (
          <View key={s.key} style={{ flex: s.amountCents / total, backgroundColor: bucketGradient(s.key, false, dark)[0] }} />
        ))}
    </View>
  );
}

function PaycheckLarge({ plan, warn }: { plan: PaycheckPlan; warn: string | null }) {
  const box = useWidgetBox();
  const dark = useIsDark();
  const colors = usePalette();
  const sharesHeight = plan.shares.length * 24;
  const dueRows = Math.max(0, Math.floor((bodyHeight(box, 34 + 10 + sharesHeight + 26 + (warn ? 20 : 0)) - 40) / 22));
  return (
    <View className="flex-1 gap-2.5">
      <Money cents={plan.payday.amountCents} size={28} className="text-ink dark:text-ink-dark" />
      <SplitBar plan={plan} />
      <View>
        {plan.shares.map((s) => (
          <View key={s.key} className="h-6 flex-row items-center gap-2">
            <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: bucketGradient(s.key, false, dark)[0] }} />
            <Text className="flex-1 text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
              {s.label}
            </Text>
            <Text className="text-sm font-semibold text-ink tabular-nums dark:text-ink-dark">{formatMXN(s.amountCents)}</Text>
          </View>
        ))}
      </View>
      {dueRows > 0 ? (
        <View className="border-t border-line pt-2 dark:border-line-dark">
          <Text className="mb-0.5 text-xs font-semibold text-ink2 dark:text-ink2-dark" numberOfLines={1}>
            {plan.due.length ? `Vence antes del ${shortDate(plan.until)}` : 'Nada vence antes de tu siguiente pago'}
          </Text>
          {plan.due.slice(0, dueRows).map((d) => (
            <View key={`${d.date}${d.kind}${d.name}`} className="h-[22px] flex-row items-center gap-2">
              <Text className="flex-1 text-[13px] text-ink dark:text-ink-dark" numberOfLines={1}>
                {shortDate(d.date)} · {d.name}
              </Text>
              <Text className="text-[13px] text-ink tabular-nums dark:text-ink-dark">{formatMXN(d.amountCents)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {warn ? (
        <Text className="text-xs font-medium" style={{ color: plan.shortCents > 0 ? colors.danger : colors.warning }} numberOfLines={2}>
          {warn}
        </Text>
      ) : null}
    </View>
  );
}

function PaycheckWidget({ plan, size }: { plan: PaycheckPlan | null; size: WidgetSize }) {
  const colors = usePalette();
  const dark = useIsDark();
  if (!plan) return <Empty k="paycheck" icon="banknote.fill" title="De tu pago" detail="Agrega tu sueldo para saber cuánto apartar cada vez que te pagan." />;
  const label = `Tu pago del ${shortDate(plan.payday.date)}, ${formatMXN(plan.payday.amountCents)}. Apártalo así: ${plan.shares.map((s) => `${s.label} ${formatMXN(s.amountCents)}`).join(', ')}. Abre el detalle`;
  const warn =
    plan.shortCents > 0
      ? `Faltan ${formatMXN(plan.shortCents)} para lo que vence. Toca para ver qué hacer`
      : plan.raisedCents > 0
        ? 'Aparté más para pagos fijos: vence algo pronto'
        : null;
  const shell = { accentKey: 'paycheck', icon: 'banknote.fill' as IconName, onPress: () => router.push('/reparto'), label };
  if (size === 'l')
    return (
      <WidgetShell {...shell} title={`Tu pago del ${shortDate(plan.payday.date)}`} help="deTuPago">
        <PaycheckLarge plan={plan} warn={warn} />
      </WidgetShell>
    );
  if (size === 's') {
    const free = plan.shares[plan.shares.length - 1];
    const fixed = plan.shares.find((s) => s.key === 'fixed');
    return (
      <WidgetShell {...shell} title={`De tu pago del ${shortDate(plan.payday.date)}`}>
        <View className="flex-1">
          <Caption>{free.label}</Caption>
          <Money cents={free.amountCents} size={22} className="text-ink dark:text-ink-dark" />
          {fixed ? (
            <Text className="mt-0.5 text-xs tabular-nums" style={{ color: warn ? colors.warning : colors.muted }} numberOfLines={1}>
              Pagos fijos {formatMXN(fixed.amountCents)}
            </Text>
          ) : null}
        </View>
      </WidgetShell>
    );
  }
  return (
    <WidgetShell {...shell} title={`De tu pago del ${shortDate(plan.payday.date)} · ${formatMXN(plan.payday.amountCents)}`} help="deTuPago">
      <View className="flex-1 justify-between gap-2">
        <Figures items={plan.shares.slice(-4).map((s) => ({ label: s.label, cents: s.amountCents, dot: bucketGradient(s.key, false, dark)[0] }))} />
        {warn ? (
          <Text className="text-xs font-medium" style={{ color: plan.shortCents > 0 ? colors.danger : colors.warning }} numberOfLines={2}>
            {warn}
          </Text>
        ) : (
          <SplitBar plan={plan} height={6} />
        )}
      </View>
    </WidgetShell>
  );
}

// ----- Puedes gastar hoy -----

/** Cifras chicas sobre la tarjeta esmeralda (mediano y grande). */
function HeroStats({ d, large }: { d: Dashboard; large: boolean }) {
  const items: { label: string; cents: number; icon: IconName }[] = [
    { label: large ? 'Te entra' : 'Ingreso', cents: d.incomeCents, icon: 'arrow.down.circle.fill' },
    { label: large ? 'Gastaste' : 'Gasto', cents: d.totals.expenseCents, icon: 'arrow.up.circle.fill' },
    { label: large ? 'Ahorraste' : 'Ahorro', cents: d.totals.savingCents, icon: 'leaf.fill' },
  ];
  return (
    <View className="flex-row gap-2">
      {items.map((it) => (
        <View key={it.label} className={`flex-1 ${large ? 'rounded-2xl p-2.5' : ''}`} style={large ? { backgroundColor: 'rgba(255,255,255,0.1)' } : undefined}>
          <View className="flex-row items-center gap-1">
            {large ? <Icon name={it.icon} color={hero.label} size={12} weight="semibold" /> : null}
            <Text className="flex-1 text-xs" style={{ color: hero.label }} numberOfLines={1}>
              {it.label}
            </Text>
          </View>
          <Money cents={it.cents} size={large ? 16 : 14} count={false} className="text-white" />
        </View>
      ))}
    </View>
  );
}

function KpisWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  const box = useWidgetBox();
  const accent = widgetAccent('kpis');
  const small = size === 's';
  const label = `Puedes gastar hoy: ${formatMXN(d.freeAvailableCents)}. Te entra ${formatMXN(d.incomeCents)}, gastaste ${formatMXN(d.totals.expenseCents)}, ahorraste ${formatMXN(d.totals.savingCents)}`;
  const amount = heroFont(box, size === 'l' ? 0.15 : small ? 0.16 : 0.1, 24, 52);
  return (
    <LinearGradient colors={[hero.from, hero.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, padding: padFor(size) }}>
      <View accessible accessibilityLabel={label} className="flex-1 justify-between">
        <View className="flex-row items-center gap-2">
          <IconTile icon="dollarsign.circle.fill" accent={accent} size={small ? 30 : size === 'l' ? 36 : 32} glass />
          <Text className="flex-1 text-[13px] font-semibold" style={{ color: hero.label }} numberOfLines={1}>
            {small ? 'Para gastar hoy' : 'Puedes gastar hoy'}
          </Text>
          <HelpButton topic="puedesGastarHoy" size={15} tone={hero.label} />
        </View>
        <Money cents={d.freeAvailableCents} size={amount} className="tracking-tight text-white" />
        {small ? (
          <Text className="text-xs text-white/80 tabular-nums" numberOfLines={1}>
            Gastaste {formatMXN(d.totals.expenseCents)}
          </Text>
        ) : (
          <HeroStats d={d} large={size === 'l'} />
        )}
      </View>
    </LinearGradient>
  );
}

// ----- Lo que entró y salió en el mes (FM-31) -----

function StatementLarge({ st }: { st: MonthStatement }) {
  const colors = usePalette();
  const dark = useIsDark();
  const tone = st.resultCents < 0 ? colors.danger : colors.positive;
  const rows: { icon: IconName; color: string; label: string; cents: number; tone?: string }[] = [
    { icon: 'arrow.down.circle.fill', color: colors.income, label: 'Te entró', cents: st.receivedCents, tone: colors.income },
    { icon: 'arrow.up.circle.fill', color: colors.expense, label: 'Gastaste', cents: st.expenseCents },
    ...(st.pendingCents > 0 ? [{ icon: 'calendar' as IconName, color: tiles.indigo, label: 'Falta que te llegue', cents: st.pendingCents }] : []),
    ...(st.pendingExpenseCents > 0 ? [{ icon: 'pin.fill' as IconName, color: tiles.orange, label: 'Te falta pagar', cents: st.pendingExpenseCents }] : []),
    {
      icon: 'flag.checkered',
      color: widgetAccent('statement')[0],
      label: 'Al final del mes',
      cents: st.expectedResultCents,
      tone: st.expectedResultCents < 0 ? colors.danger : undefined,
    },
  ];
  const spentRatio = st.receivedCents > 0 ? st.expenseCents / st.receivedCents : st.expenseCents > 0 ? 1 : 0;
  return (
    <View className="flex-1 justify-between">
      <View>
        <Caption>{st.resultCents < 0 ? 'Te faltan hasta hoy' : 'Te queda hasta hoy'}</Caption>
        <Money cents={st.resultCents} abs size={30} style={{ color: tone }} />
        <View className="mt-1.5">
          <ProgressBar ratio={spentRatio} colors={spentRatio > 1 ? bucketGradient('over', true, dark) : [colors.expense, colors.expense]} height={6} />
        </View>
      </View>
      <View>
        {rows.map((r) => (
          <View key={r.label} className="h-8 flex-row items-center gap-2.5">
            <RowTile icon={r.icon} color={r.color} size={22} />
            <Text className="flex-1 text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
              {r.label}
            </Text>
            <Text className="text-sm font-semibold text-ink tabular-nums dark:text-ink-dark" style={r.tone ? { color: r.tone } : undefined}>
              {formatMXN(r.cents)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function StatementWidget({ st, size }: { st: MonthStatement; size: WidgetSize }) {
  const colors = usePalette();
  const tone = st.resultCents < 0 ? colors.danger : colors.positive;
  const label = `${st.resultCents < 0 ? 'Te faltan' : 'Te quedan'} hasta hoy en ${st.label}: ${formatMXN(Math.abs(st.resultCents))}. Te entró ${formatMXN(st.receivedCents)}, gastaste ${formatMXN(st.expenseCents)}. Al terminar el mes: ${formatMXN(st.expectedResultCents)}`;
  const shell = { accentKey: 'statement', icon: 'list.bullet.rectangle' as IconName, onPress: () => router.push('/movimientos'), label };
  if (size === 'l')
    return (
      <WidgetShell {...shell} title={`Lo que entró y salió · ${st.label}`}>
        <StatementLarge st={st} />
      </WidgetShell>
    );
  if (size === 's') {
    return (
      <WidgetShell {...shell} title={st.resultCents < 0 ? 'Te faltan este mes' : 'Te quedan este mes'}>
        <View className="flex-1">
          <Money cents={st.resultCents} abs size={22} style={{ color: tone }} />
          <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={2}>
            Al final del mes {formatMXN(st.expectedResultCents)}
          </Text>
        </View>
      </WidgetShell>
    );
  }
  return (
    <WidgetShell {...shell} title={`Tu ${st.label}`}>
      <View className="flex-1 justify-between gap-1">
        <Figures
          items={[
            { label: 'Te entró', cents: st.receivedCents, tone: colors.income },
            { label: 'Gastaste', cents: st.expenseCents },
            { label: st.resultCents < 0 ? 'Te faltan' : 'Te queda', cents: Math.abs(st.resultCents), tone },
          ]}
        />
        {st.pendingCents > 0 ? (
          <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={1}>
            Falta que te llegue {formatMXN(st.pendingCents)}
          </Text>
        ) : null}
      </View>
    </WidgetShell>
  );
}

// ----- ¿Cómo vas? (semáforo) -----

function HealthWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  const dark = useIsDark();
  const box = useWidgetBox();
  const { level, score } = d.health;
  const color = healthColor(level.key, dark);
  const label = `Cómo vas con tu dinero: ${level.text}, ${score} de 100, ${level.label}`;
  const shell = { accentKey: 'health', accent: [color, color] as [string, string], icon: 'heart.text.square.fill' as IconName, title: '¿Cómo vas?', help: 'comoVas' as const };
  const ring = size === 's' ? Math.min(64, bodyHeight(box) - 40) : size === 'm' ? Math.min(92, bodyHeight(box)) : 96;
  const head = (
    <View accessible accessibilityLabel={label} className={size === 's' ? 'flex-1 justify-between' : 'flex-row items-center gap-4'}>
      <ScoreRing score={score} color={color} icon={toIconName(level.icon)} size={ring} />
      <View className={size === 's' ? '' : 'flex-1'}>
        <Text className={`${size === 's' ? 'text-[15px]' : 'text-xl'} font-bold text-ink dark:text-ink-dark`} numberOfLines={2}>
          {level.text}
        </Text>
        {size === 's' ? null : (
          <Text className="text-sm text-ink2 dark:text-ink2-dark" numberOfLines={1}>
            {level.label} · {score}/100
          </Text>
        )}
      </View>
    </View>
  );
  if (size !== 'l') return <WidgetShell {...shell}>{size === 's' ? head : <View className="flex-1 justify-center">{head}</View>}</WidgetShell>;
  const fit = rowsThatFit(bodyHeight(box, ring + 12 + (d.health.caps[0] ? 20 : 0)), 30, 0);
  return (
    <WidgetShell {...shell}>
      {head}
      {d.health.caps[0] ? (
        <Text className="mt-2 text-xs font-medium text-danger dark:text-danger-dark" numberOfLines={1}>
          {d.health.caps[0]}
        </Text>
      ) : null}
      <View className="mt-3 gap-1">
        {d.health.components.slice(0, fit).map((c) => (
          <View key={c.key} className="h-[26px] justify-center" accessible accessibilityLabel={`${Math.round(c.points)} de ${c.weight}: ${c.reason}`}>
            <Text className="text-xs text-ink2 dark:text-ink2-dark" numberOfLines={1}>
              {c.reason}
            </Text>
            <ProgressBar ratio={c.weight > 0 ? c.points / c.weight : 0} colors={[color, color]} height={4} />
          </View>
        ))}
      </View>
    </WidgetShell>
  );
}

// ----- Apartados (cubetas) -----

const ratioOf = (spent: number, alloc: number) => (alloc > 0 ? spent / alloc : spent > 0 ? 1 : 0);

function BucketsWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  const dark = useIsDark();
  const colors = usePalette();
  const box = useWidgetBox();
  const { budget } = d;
  if (size === 's') {
    const f = budget.free;
    const left = f.allocatedCents - f.spentCents;
    const ratio = ratioOf(f.spentCents, f.allocatedCents);
    return (
      <WidgetShell accentKey="buckets" icon="tray.2.fill" title={FREE_LABEL} help="paraGastar">
        <View accessible accessibilityLabel={`${FREE_LABEL}: usaste ${formatMXN(f.spentCents)} de ${formatMXN(f.allocatedCents)}`} className="flex-1 gap-1.5">
          <View>
            <Caption>{left >= 0 ? 'Te quedan' : 'Te pasaste'}</Caption>
            <Money cents={left} abs size={20} className={left < 0 ? 'text-danger dark:text-danger-dark' : 'text-ink dark:text-ink-dark'} />
          </View>
          <ProgressBar ratio={ratio} colors={bucketGradient('free', ratio > 1, dark)} height={8} />
        </View>
      </WidgetShell>
    );
  }
  const all = [...budget.buckets, budget.free];
  const large = size === 'l';
  const rowH = large ? 46 : 22;
  const rows = all.slice(0, rowsThatFit(bodyHeight(box), rowH));
  return (
    <WidgetShell accentKey="buckets" icon="tray.2.fill" title={`Tus apartados · ${formatMXN(budget.incomeCents)}`} help="apartados">
      <View className={large ? 'gap-5' : 'flex-1 justify-around'}>
        {rows.map((b) => {
          const ratio = ratioOf(b.spentCents, b.allocatedCents);
          const over = ratio > 1;
          const a11y = `${b.label}: usaste ${formatMXN(b.spentCents)} de ${formatMXN(b.allocatedCents)}${over ? ', te pasaste' : ''}`;
          if (!large)
            return (
              <View key={b.key} accessible accessibilityLabel={a11y} className="flex-row items-center gap-3">
                <Text className="w-24 text-xs font-medium text-ink dark:text-ink-dark" numberOfLines={1}>
                  {b.label}
                </Text>
                <View className="flex-1">
                  <ProgressBar ratio={ratio} colors={bucketGradient(b.key, over, dark)} height={8} />
                </View>
                <Text className={`w-10 text-right text-xs tabular-nums ${over ? 'font-semibold text-danger dark:text-danger-dark' : 'text-ink2 dark:text-ink2-dark'}`}>
                  {Math.round(ratio * 100)}%
                </Text>
              </View>
            );
          return (
            <View key={b.key} accessible accessibilityLabel={a11y} className="gap-1">
              <View className="flex-row items-center gap-2">
                <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: bucketGradient(b.key, false, dark)[0] }} />
                <Text className="flex-1 text-sm font-medium text-ink dark:text-ink-dark" numberOfLines={1}>
                  {b.label}
                </Text>
                {over ? <Icon name="exclamationmark.triangle.fill" color={colors.danger} size={12} /> : null}
                <Text className={`text-[13px] tabular-nums ${over ? 'font-semibold text-danger dark:text-danger-dark' : 'text-ink2 dark:text-ink2-dark'}`} numberOfLines={1}>
                  {formatMXN(b.spentCents)} / {formatMXN(b.allocatedCents)}
                </Text>
              </View>
              <ProgressBar ratio={ratio} colors={bucketGradient(b.key, over, dark)} height={10} />
            </View>
          );
        })}
      </View>
    </WidgetShell>
  );
}

// ----- Últimos 6 meses -----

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
  const box = useWidgetBox();
  const now = trend[trend.length - 1];
  if (size === 's') {
    return (
      <WidgetShell accentKey="trend" icon="chart.bar.fill" title={now?.label ?? 'Este mes'}>
        <View accessible accessibilityLabel={`Este mes: ingresos ${formatMXN(now?.incomeCents ?? 0)}, gastos ${formatMXN(now?.expenseCents ?? 0)}`} className="flex-1 gap-1">
          <View>
            <Dot color={colors.income} label="Ingresos" />
            <Money cents={now?.incomeCents ?? 0} size={16} count={false} className="text-ink dark:text-ink-dark" />
          </View>
          <View>
            <Dot color={colors.expense} label="Gastos" />
            <Money cents={now?.expenseCents ?? 0} size={16} count={false} className="text-ink dark:text-ink-dark" />
          </View>
        </View>
      </WidgetShell>
    );
  }
  if (trend.filter((m) => m.incomeCents > 0 || m.expenseCents > 0).length < 2) return <TrendStart now={now} />;
  const summary = trend.map((m) => `${m.label}: ingresos ${formatMXN(m.incomeCents)}, gastos ${formatMXN(m.expenseCents)}`).join('. ');
  const legend = (
    <View className="flex-row gap-3">
      <Dot color={colors.income} label="Ingresos" />
      <Dot color={colors.expense} label="Gastos" />
    </View>
  );
  return (
    <WidgetShell accentKey="trend" icon="chart.bar.fill" title="Últimos 6 meses" trailing={legend}>
      <View accessible accessibilityLabel={summary} className="flex-1">
        <IncomeExpenseBars trend={trend} height={Math.max(60, bodyHeight(box))} mini={size !== 'l'} />
      </View>
    </WidgetShell>
  );
}

/** Con menos de dos meses de datos la gráfica se vería vacía: mejor el mes actual y qué esperar. */
function TrendStart({ now }: { now: MonthTrend | undefined }) {
  const colors = usePalette();
  const income = now?.incomeCents ?? 0;
  const expense = now?.expenseCents ?? 0;
  const max = Math.max(1, income, expense);
  const rows = [
    { label: 'Ingresos', cents: income, color: colors.income },
    { label: 'Gastos', cents: expense, color: colors.expense },
  ];
  return (
    <WidgetShell accentKey="trend" icon="chart.bar.fill" title={now ? `Tu ${now.label}` : 'Este mes'}>
      <View className="flex-1 justify-between">
        <View className="gap-2" accessible accessibilityLabel={`Este mes: ingresos ${formatMXN(income)}, gastos ${formatMXN(expense)}`}>
          {rows.map((r) => (
            <View key={r.label} className="flex-row items-center gap-3">
              <Text className="w-16 text-xs text-ink2 dark:text-ink2-dark">{r.label}</Text>
              <View className="flex-1">
                <ProgressBar ratio={r.cents / max} colors={[r.color, r.color]} height={10} />
              </View>
              <Text className="w-24 text-right text-sm font-semibold text-ink tabular-nums dark:text-ink-dark" numberOfLines={1} adjustsFontSizeToFit>
                {formatMXN(r.cents)}
              </Text>
            </View>
          ))}
        </View>
        <Text className="text-xs text-ink2 dark:text-ink2-dark" numberOfLines={2}>
          Cuando tengas más meses anotados, aquí verás cómo cambian tus ingresos y gastos.
        </Text>
      </View>
    </WidgetShell>
  );
}

// ----- Próximos pagos -----

function UpcomingWidget({ state, today, size }: { state: FinanceState; today: ISODate; size: WidgetSize }) {
  const colors = usePalette();
  const box = useWidgetBox();
  const week = upcomingEvents(state, today, 7).filter((e) => e.date <= addDays(today, 7));
  const shell = { accentKey: 'upcoming', icon: 'calendar' as IconName, onPress: () => router.push('/calendario') };
  if (!week.length) {
    return (
      <WidgetShell {...shell} title="Próximos 7 días" label="Próximos 7 días: nada programado. Ver calendario">
        <Text className="text-sm text-ink2 dark:text-ink2-dark">Nada programado esta semana.</Text>
      </WidgetShell>
    );
  }
  if (size === 's') {
    const e = week[0];
    return (
      <WidgetShell {...shell} title="Lo que sigue" label={`Próximo: ${shortDate(e.date)}, ${e.title}${e.amountCents ? `, ${formatMXN(e.amountCents)}` : ''}. Ver calendario`}>
        <View className="flex-1">
          <Text className="text-xs font-semibold uppercase" style={{ color: widgetAccent('upcoming')[0] }}>
            {shortDate(e.date)}
          </Text>
          <Text className="text-[15px] font-semibold leading-[19px] text-ink dark:text-ink-dark" numberOfLines={2}>
            {e.title}
          </Text>
          {e.amountCents ? <Text className="text-sm text-ink2 tabular-nums dark:text-ink2-dark">{formatMXN(e.amountCents)}</Text> : null}
          {week.length > 1 ? <Text className="text-xs text-ink2 dark:text-ink2-dark">+{week.length - 1} más esta semana</Text> : null}
        </View>
      </WidgetShell>
    );
  }
  const rowH = size === 'l' ? 40 : 28;
  const fit = rowsThatFit(bodyHeight(box), rowH);
  return (
    <WidgetShell {...shell} title="Próximos 7 días" label="Próximos 7 días. Ver calendario">
      <View className="flex-1">
        {week.slice(0, fit).map((e) => (
          <View key={`${e.kind}${e.date}${e.title}`} style={{ height: rowH }} className="flex-row items-center gap-2.5">
            <RowTile icon={EVENT_ICON[e.kind]} color={e.kind === 'income' ? colors.income : widgetAccent('upcoming')[0]} size={size === 'l' ? 28 : 22} />
            <Text className="flex-1 text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
              <Text className="font-semibold">{shortDate(e.date)}</Text> · {e.title}
            </Text>
            {e.amountCents ? (
              <Text className={`text-sm font-medium tabular-nums ${e.kind === 'income' ? 'text-positive dark:text-positive-dark' : 'text-ink dark:text-ink-dark'}`}>
                {e.kind === 'income' ? '+' : ''}
                {formatMXN(e.amountCents)}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </WidgetShell>
  );
}

// ----- Tarjetas -----

function CardsWidget({ state, today, size }: { state: FinanceState; today: ISODate; size: WidgetSize }) {
  const box = useWidgetBox();
  if (!state.cards.length) return <Empty k="cards" icon="creditcard.fill" title="Tarjetas" detail="Aún no registras tarjetas de crédito." />;
  const rows = state.cards
    .map((c) => ({ c, s: cardStatusIn(c, state, today) }))
    .sort((a, b) => (b.s.pendingToPayCents > 0 ? 1 : 0) - (a.s.pendingToPayCents > 0 ? 1 : 0) || a.s.daysToPayment - b.s.daysToPayment);
  const line = (r: (typeof rows)[number]) => (r.s.pendingToPayCents > 0 ? `${formatMXN(r.s.pendingToPayCents)} ${inDays(r.s.daysToPayment)}` : 'No debes nada');
  const open = (id: string) => router.push({ pathname: '/tarjeta/[id]', params: { id } });
  if (size === 's') {
    const r = rows[0];
    return (
      <WidgetShell accentKey="cards" icon="creditcard.fill" title="Tarjetas" onPress={() => open(r.c.id)} label={`Tarjeta ${r.c.name}: ${line(r)}. Abre el detalle`}>
        <View className="flex-1">
          <Text className="text-[15px] font-semibold text-ink dark:text-ink-dark" numberOfLines={1}>
            {r.c.name}
          </Text>
          <Text className="text-sm text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={2}>
            {r.s.pendingToPayCents > 0 ? `Paga ${line(r)}` : line(r)}
          </Text>
          {rows.length > 1 ? <Text className="text-xs text-ink2 dark:text-ink2-dark">+{rows.length - 1} más</Text> : null}
        </View>
      </WidgetShell>
    );
  }
  const rowH = size === 'l' ? 62 : 44;
  const fit = rowsThatFit(bodyHeight(box), rowH);
  return (
    <WidgetShell accentKey="cards" icon="creditcard.fill" title="Tarjetas" help="usoLimite">
      <View className="gap-3">
        {rows.slice(0, fit).map((r) => (
          <Pressable
            key={r.c.id}
            onPress={() => open(r.c.id)}
            accessibilityRole="button"
            accessibilityHint="Abre el detalle y el pago de la tarjeta"
            className="min-h-11 flex-row items-center gap-3 active:opacity-60">
            <PaymentCardThumb id={r.c.id} design={r.c.design} last4={r.c.last4} />
            <View className="flex-1">
              <Text className="text-[15px] font-medium text-ink dark:text-ink-dark" numberOfLines={1}>
                {r.c.name}
              </Text>
              <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark" numberOfLines={1}>
                {line(r)}
              </Text>
              {size === 'l' ? (
                <View className="mt-1">
                  <ProgressBar ratio={r.s.utilization} colors={widgetAccent('cards')} height={4} />
                </View>
              ) : null}
            </View>
            <Text className="text-xs text-ink2 tabular-nums dark:text-ink2-dark">{Math.round(r.s.utilization * 100)}%</Text>
          </Pressable>
        ))}
      </View>
    </WidgetShell>
  );
}

// ----- ¿En qué gastas? -----

function DonutWidget({ d, size }: { d: Dashboard; size: WidgetSize }) {
  const box = useWidgetBox();
  const total = d.byCategory.reduce((a, c) => a + c.amountCents, 0);
  if (total <= 0) return <Empty k="donut" icon="chart.pie.fill" title="¿En qué gastas?" detail="Aún no hay gastos en estos días." />;
  const small = size === 's';
  const body = bodyHeight(box);
  const radius = Math.floor(Math.min(small ? (body - 22) / 2 : body / 2, (box.width - padFor(size) * 2) * (small ? 0.5 : 0.25)));
  const rows = small ? 0 : Math.min(size === 'l' ? 5 : 3, rowsThatFit(body - 48, size === 'l' ? 26 : 20, 0));
  return (
    <WidgetShell accentKey="donut" icon="chart.pie.fill" title={small ? 'Gastos' : '¿En qué gastas?'}>
      <View
        accessible
        accessibilityLabel={`Gasto total ${formatMXN(total)}. ${d.top5
          .slice(0, 3)
          .map((c, i) => `${i + 1}. ${c.name}: ${formatMXN(c.amountCents)}`)
          .join(', ')}`}
        className={small ? 'flex-1 items-center justify-between' : 'flex-1 flex-row items-center gap-4'}>
        <SpendingDonut byCategory={d.byCategory} radius={radius}>
          {size === 'l' ? <Icon name="cart.fill" color={widgetAccent('donut')[0]} size={Math.round(radius * 0.4)} /> : null}
        </SpendingDonut>
        {small ? (
          <Money cents={total} size={15} className="text-center text-ink dark:text-ink-dark" />
        ) : (
          <View className="flex-1 gap-1">
            <Caption>Gastaste</Caption>
            <Money cents={total} size={size === 'l' ? 22 : 16} className="text-ink dark:text-ink-dark" />
            {d.top5.slice(0, rows).map((c) => (
              <View key={c.categoryId} style={{ height: size === 'l' ? 26 : 20 }} className="flex-row items-center gap-1.5">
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
    </WidgetShell>
  );
}

// ----- Cuentas -----

const ACCOUNT_TILE: Record<'cash' | 'debit' | 'bank' | 'other', { icon: IconName; tint: string }> = {
  cash: { icon: 'banknote.fill', tint: '#15803D' },
  debit: { icon: 'creditcard.fill', tint: '#2563EB' },
  bank: { icon: 'building.columns.fill', tint: '#4F46E5' },
  other: { icon: 'wallet.pass.fill', tint: '#64748B' },
};

function AccountsWidget({ state, size }: { state: FinanceState; size: WidgetSize }) {
  const box = useWidgetBox();
  const rows = accountBalances(state.accounts, state.transactions);
  if (!rows.length) return <Empty k="accounts" icon="building.columns.fill" title="Cuentas" detail="Agrega tus cuentas en Ajustes." />;
  const total = rows.reduce((a, r) => a + r.balanceCents, 0);
  const tone = total < 0 ? 'text-danger dark:text-danger-dark' : 'text-ink dark:text-ink-dark';
  if (size === 's') {
    return (
      <WidgetShell accentKey="accounts" icon="building.columns.fill" title="Cuentas">
        <View accessible accessibilityLabel={`Saldo total en ${rows.length} cuentas: ${formatMXN(total)}`} className="flex-1">
          <Caption>Saldo total</Caption>
          <Money cents={total} size={20} className={tone} />
          <Text className="text-xs text-ink2 dark:text-ink2-dark">
            {rows.length} {rows.length === 1 ? 'cuenta' : 'cuentas'}
          </Text>
        </View>
      </WidgetShell>
    );
  }
  const large = size === 'l';
  const rowH = large ? 40 : 26;
  const fit = rowsThatFit(bodyHeight(box, large ? 46 : 0), rowH);
  return (
    <WidgetShell accentKey="accounts" icon="building.columns.fill" title={large ? 'Cuentas' : `Cuentas · ${formatMXN(total)}`} help="saldo">
      {large ? (
        <View className="mb-2">
          <Caption>Saldo total</Caption>
          <Money cents={total} size={24} className={tone} />
        </View>
      ) : null}
      <View>
        {rows.slice(0, fit).map(({ account, balanceCents }) => {
          const t = ACCOUNT_TILE[account.type];
          return (
            <View key={account.id} style={{ height: rowH }} accessible accessibilityLabel={`${account.name}: ${formatMXN(balanceCents)}`} className="flex-row items-center gap-2.5">
              <RowTile icon={t.icon} color={t.tint} size={large ? 28 : 20} />
              <Text className="flex-1 text-sm text-ink dark:text-ink-dark" numberOfLines={1}>
                {account.name}
              </Text>
              <Text className={`text-sm font-semibold tabular-nums ${balanceCents < 0 ? 'text-danger dark:text-danger-dark' : 'text-ink dark:text-ink-dark'}`}>
                {formatMXN(balanceCents)}
              </Text>
            </View>
          );
        })}
      </View>
    </WidgetShell>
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
      className="min-h-[36px] items-center justify-center rounded-full bg-brand-soft px-3 active:opacity-70 dark:bg-brand-soft-dark">
      <Text className="text-[13px] font-semibold text-brand dark:text-brand-dark" numberOfLines={1} adjustsFontSizeToFit>
        Hoy no gasté nada
      </Text>
    </Pressable>
  );
}

/** Siete puntos: los últimos días, el de hoy al final. */
function WeekDots({ current, loggedToday }: { current: number; loggedToday: boolean }) {
  const colors = usePalette();
  const accent = widgetAccent('streak');
  return (
    <View className="flex-row gap-1.5" importantForAccessibility="no-hide-descendants">
      {Array.from({ length: 7 }, (_, i) => {
        const back = 6 - i;
        const isToday = back === 0;
        const on = loggedToday ? back < current : back >= 1 && back <= current;
        return <View key={i} className="h-2 flex-1 rounded-full" style={{ backgroundColor: on ? accent[0] : colors.fill, opacity: isToday && !loggedToday ? 0.6 : 1 }} />;
      })}
    </View>
  );
}

function StreakWidget({ state, today, size }: { state: FinanceState; today: ISODate; size: WidgetSize }) {
  const colors = usePalette();
  const box = useWidgetBox();
  const { current, loggedToday } = dayStreak(state, today);
  const flame = current > 0 ? widgetAccent('streak')[0] : colors.muted;
  const days = `${current} ${current === 1 ? 'día' : 'días'}`;
  const status = loggedToday ? 'Ya anotaste hoy' : current > 0 ? 'Anota hoy para no perderla' : 'Anota algo para empezar';
  const label = `Días seguidos anotando: ${days}. ${status}.`;
  const num = heroFont(box, size === 's' ? 0.17 : 0.09, 24, 40);
  const big = (
    <View className="flex-row items-center gap-1.5">
      <Icon name="flame.fill" color={flame} size={Math.round(num * 0.9)} />
      <Text className="font-bold tabular-nums text-ink dark:text-ink-dark" style={{ fontSize: num, lineHeight: Math.round(num * 1.18) }} numberOfLines={1} adjustsFontSizeToFit>
        {days}
      </Text>
    </View>
  );
  const done = (
    <View className="flex-row items-center gap-1">
      <Icon name="checkmark.circle.fill" color={colors.positive} size={14} />
      <Text className="text-xs font-medium text-positive dark:text-positive-dark" numberOfLines={1}>
        {status}
      </Text>
    </View>
  );
  if (size === 's') {
    return (
      <WidgetShell accentKey="streak" icon="flame.fill" title="Días seguidos">
        <View className="flex-1 justify-between">
          <View accessible accessibilityLabel={label}>
            {big}
          </View>
          {loggedToday ? done : <NoSpendButton today={today} />}
        </View>
      </WidgetShell>
    );
  }
  return (
    <WidgetShell accentKey="streak" icon="flame.fill" title="Días seguidos anotando">
      <View className="flex-1 justify-between gap-2">
        <View className="flex-row items-center justify-between gap-3">
          <View accessible accessibilityLabel={label} className="flex-1">
            {big}
            {loggedToday ? (
              done
            ) : (
              <Text className="text-sm text-ink2 dark:text-ink2-dark" numberOfLines={1}>
                {status}
              </Text>
            )}
          </View>
          {loggedToday ? null : <NoSpendButton today={today} />}
        </View>
        <WeekDots current={current} loggedToday={loggedToday} />
      </View>
    </WidgetShell>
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
