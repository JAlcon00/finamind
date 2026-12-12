import { paycheckSavings, type Dashboard, type DashboardCardKey, type FinanceState, type ISODate, type MonthStatement, type MonthTrend, type PaycheckPlan, type WidgetSize } from '@/domain';

import { AccountsWidget } from './widgets/accounts';
import { BucketsWidget } from './widgets/buckets';
import { CardsWidget } from './widgets/cards';
import { DonutWidget } from './widgets/donut';
import { GoalsWidget } from './widgets/goals';
import { HealthWidget } from './widgets/health';
import { KpisWidget } from './widgets/kpis';
import { PaycheckWidget } from './widgets/paycheck';
import { StatementWidget } from './widgets/statement';
import { StreakWidget } from './widgets/streak';
import { TrendWidget } from './widgets/trend';
import { UpcomingWidget } from './widgets/upcoming';

/** Lo que falta mandar a tus metas del ahorro de este pago (0 si no hay que preguntar). */
function paycheckGoalAsk(state: FinanceState, plan: PaycheckPlan, today: ISODate): number {
  const s = paycheckSavings(state, plan, today);
  return s.canSend ? s.pendingCents : 0;
}

/**
 * FM-28 + FM-44: contenido de cada widget según su tamaño, como los widgets de iOS:
 * pequeño = el dato clave, mediano = el dato y su contexto, grande = el detalle que quepa.
 * Todo se mide contra el tamaño real del widget (`useWidgetBox`): nada se corta ni se sale,
 * en cualquier iPhone y con texto grande. La cuadrícula pone el marco; aquí va el contenido.
 * Cada widget vive en su archivo de `widgets/`.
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

/** Dibuja el widget `k` en el tamaño pedido. */
export function WidgetView({ k, size, data }: { k: DashboardCardKey; size: WidgetSize; data: WidgetData }) {
  switch (k) {
    case 'paycheck':
      return <PaycheckWidget plan={data.paycheck} size={size} goalAskCents={data.paycheck ? paycheckGoalAsk(data.state, data.paycheck, data.today) : 0} />;
    case 'kpis':
      return <KpisWidget d={data.d} size={size} />;
    case 'statement':
      return <StatementWidget st={data.statement} size={size} />;
    case 'health':
      return <HealthWidget d={data.d} size={size} />;
    case 'buckets':
      return <BucketsWidget d={data.d} size={size} />;
    case 'trend':
      return <TrendWidget trend={data.trend} statement={data.statement} size={size} />;
    case 'upcoming':
      return <UpcomingWidget state={data.state} today={data.today} size={size} />;
    case 'cards':
      return <CardsWidget state={data.state} today={data.today} size={size} />;
    case 'donut':
      return <DonutWidget d={data.d} size={size} />;
    case 'accounts':
      return <AccountsWidget state={data.state} size={size} />;
    case 'goals':
      return <GoalsWidget state={data.state} today={data.today} size={size} />;
    case 'streak':
      return <StreakWidget state={data.state} today={data.today} size={size} />;
  }
}
