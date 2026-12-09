import { dateOf, ymOf, addMonths } from './dates';
import type { BudgetSettings, Category, FinanceState, ISODate } from './types';

/** Categorías predefinidas con ícono (SF Symbols) y color (RF-21). */
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'vivienda', name: 'Vivienda', kind: 'fixed', color: '#6366f1', icon: 'house.fill' },
  { id: 'servicios', name: 'Servicios', kind: 'fixed', color: '#0ea5e9', icon: 'bolt.fill' },
  { id: 'suscripciones', name: 'Suscripciones', kind: 'fixed', color: '#ec4899', icon: 'play.rectangle.fill' },
  { id: 'transporte', name: 'Transporte', kind: 'variable', color: '#f59e0b', icon: 'car.fill' },
  { id: 'comida', name: 'Comida y súper', kind: 'variable', color: '#22c55e', icon: 'cart.fill' },
  { id: 'restaurantes', name: 'Restaurantes', kind: 'variable', color: '#ef4444', icon: 'fork.knife' },
  { id: 'entretenimiento', name: 'Entretenimiento', kind: 'variable', color: '#a855f7', icon: 'gamecontroller.fill' },
  { id: 'salud', name: 'Salud', kind: 'variable', color: '#14b8a6', icon: 'cross.case.fill' },
  { id: 'ropa', name: 'Ropa', kind: 'variable', color: '#f97316', icon: 'tshirt.fill' },
  { id: 'otros', name: 'Otros', kind: 'variable', color: '#64748b', icon: 'ellipsis.circle.fill' },
  // FM-40: al final para no mover el orden de quien ya tiene sus categorías.
  { id: 'prestamos', name: 'Préstamos', kind: 'fixed', color: '#0f766e', icon: 'banknote.fill' },
];

/** RF-32: apartados extra sugeridos. */
export const SUGGESTED_BUCKETS = [
  { key: 'deudas', label: 'Deudas' },
  { key: 'inversion', label: 'Inversión' },
  { key: 'educacion', label: 'Educación' },
] as const;

/** Íconos (SF Symbols) y colores para categorías propias (RF-22). */
export const CATEGORY_ICONS = [
  'cart.fill',
  'house.fill',
  'car.fill',
  'fork.knife',
  'bolt.fill',
  'cross.case.fill',
  'tshirt.fill',
  'gamecontroller.fill',
  'pawprint.fill',
  'gift.fill',
  'book.fill',
  'airplane',
  'dumbbell.fill',
  'creditcard.fill',
  'graduationcap.fill',
  'heart.fill',
];
export const CATEGORY_COLORS = ['#ef4444', '#f97316', '#f59e0b', '#22c55e', '#14b8a6', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#64748b'];

/** Clave para una cubeta nueva a partir de su nombre ("Inversión" → "inversion"). */
export function bucketKeyFrom(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Los apartados se llamaban "cubetas" y Fijos tenía otro nombre: se muestra el nombre nuevo sin tocar lo guardado. */
export function bucketLabel(key: string, label: string): string {
  return key === 'fixed' && label === 'Fijos' ? 'Pagos fijos' : label;
}

/** Apartados por defecto: Pagos fijos 50% (prioridad 1) y Ahorro 20% (prioridad 2). "Para gastar" es el residual. */
export function defaultBudget(): BudgetSettings {
  return {
    buckets: [
      { key: 'fixed', label: 'Pagos fijos', pct: 50, priority: 1, enabled: true },
      { key: 'savings', label: 'Ahorro', pct: 20, priority: 2, enabled: true },
    ],
    fixedCoversCommitments: true,
  };
}

export function emptyState(): FinanceState {
  return {
    settings: { period: 'monthly', weekStartsOn: 1 },
    incomes: [],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    fixedExpenses: [],
    accounts: [],
    cards: [],
    msiPlans: [],
    loans: [],
    transactions: [],
    goals: [],
    budget: defaultBudget(),
    periodCloses: [],
    achievements: [],
    noSpendDays: [],
  };
}

/** Datos de ejemplo para ver el motor funcionando antes del onboarding. */
export function demoState(today: ISODate): FinanceState {
  const ym = ymOf(today);
  const prev = addMonths(ym, -1);
  const d = (day: number) => dateOf(ym.year, ym.month, Math.min(day, Number(today.slice(8, 10))));
  const s = emptyState();
  s.settings = { period: 'weekly', weekStartsOn: 1 };
  s.incomes = [{ id: 'sueldo', name: 'Sueldo', amountCents: 209280, frequency: 'weekly', startDate: dateOf(prev.year, prev.month, 5), active: true }];
  s.accounts = [
    { id: 'debito', name: 'Débito', type: 'debit', initialBalanceCents: 500000 },
    { id: 'efectivo', name: 'Efectivo', type: 'cash', initialBalanceCents: 80000 },
  ];
  s.fixedExpenses = [
    { id: 'renta', name: 'Renta', amountCents: 350000, categoryId: 'vivienda', frequency: 'monthly', anchorDate: dateOf(prev.year, prev.month, 1) },
    { id: 'luz', name: 'Luz', amountCents: 60000, categoryId: 'servicios', frequency: 'bimonthly', anchorDate: dateOf(prev.year, prev.month, 10) },
  ];
  s.cards = [{ id: 'tdc', name: 'TDC Oro', cutoffDay: 20, paymentDay: 10, creditLimitCents: 2000000, statementBalanceCents: 120000, minPaymentCents: 30000 }];
  s.goals = [{ id: 'fondo', name: 'Fondo de emergencia', targetCents: 3000000, initialCents: 500000, deadline: dateOf(ym.year + 1, ym.month, 1), color: '#22c55e' }];
  s.transactions = [
    { id: 't1', date: d(1), type: 'expense', amountCents: 45000, categoryId: 'comida', accountId: 'debito' },
    { id: 't2', date: d(2), type: 'expense', amountCents: 18000, categoryId: 'transporte', accountId: 'efectivo' },
    { id: 't3', date: d(3), type: 'expense', amountCents: 32000, categoryId: 'restaurantes', cardId: 'tdc' },
    { id: 't4', date: d(3), type: 'saving', amountCents: 30000, goalId: 'fondo', accountId: 'debito' },
  ];
  return s;
}
