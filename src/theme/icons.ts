import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

/**
 * Set único de íconos de FinaMind.
 *
 * - iOS: SF Symbols (los mismos que usa el sistema).
 * - Android y web: Material Symbols, el equivalente más cercano.
 *
 * La clave es el nombre del SF Symbol porque es lo que guardan las categorías y el semáforo
 * en la base de datos; así no hace falta migrar datos. Nada de emojis ni glifos sueltos:
 * si un ícono no está aquí, se agrega aquí primero (ver docs/DISENO.md, "Iconografía").
 */
export const ICONS = {
  // Navegación y acciones
  house: 'home',
  'house.fill': 'home',
  'list.bullet.rectangle': 'list_alt',
  flag: 'flag',
  'flag.fill': 'flag',
  gearshape: 'settings',
  'gearshape.fill': 'settings',
  plus: 'add',
  minus: 'remove',
  'minus.circle.fill': 'do_not_disturb_on',
  'plus.circle.fill': 'add_circle',
  'arrow.up.left.and.arrow.down.right': 'open_in_full',
  'chevron.right': 'chevron_right',
  'chevron.left': 'chevron_left',
  'line.3.horizontal': 'drag_handle',
  'slider.horizontal.3': 'tune',
  'trash.fill': 'delete',
  'delete.left': 'backspace',
  'eye.fill': 'visibility',
  'eye.slash': 'visibility_off',
  'ellipsis.circle': 'more_horiz',
  'ellipsis.circle.fill': 'more_horiz',
  'square.and.arrow.up': 'upload',
  'square.and.arrow.down': 'download',
  'square.grid.2x2.fill': 'grid_view',
  'bell.badge.fill': 'notifications_active',
  faceid: 'face',
  tray: 'inbox',
  'tray.2.fill': 'inventory_2',
  'questionmark.circle': 'help',
  'lightbulb.fill': 'lightbulb',
  'info.circle.fill': 'info',
  circle: 'radio_button_unchecked',
  'doc.text.fill': 'description',
  'hand.raised.fill': 'front_hand',

  // Dinero y movimientos
  'dollarsign.circle.fill': 'paid',
  'arrow.down.circle.fill': 'arrow_circle_down',
  'arrow.up.circle.fill': 'arrow_circle_up',
  'arrow.uturn.backward.circle.fill': 'undo',
  'arrow.left.arrow.right.circle.fill': 'swap_horizontal_circle',
  'leaf.fill': 'eco',
  'banknote.fill': 'payments',
  'creditcard.fill': 'credit_card',
  'building.columns.fill': 'account_balance',
  'wallet.pass.fill': 'wallet',

  // Calendario y recordatorios
  calendar: 'calendar_month',
  'pin.fill': 'push_pin',
  scissors: 'content_cut',
  'alarm.fill': 'alarm',

  // Gráficas y tablero
  'chart.bar.fill': 'bar_chart',
  'chart.pie.fill': 'pie_chart',
  'chart.line.uptrend.xyaxis': 'trending_up',
  'heart.text.square.fill': 'monitor_heart',

  // Semáforo y estados
  'checkmark.seal.fill': 'verified',
  'checkmark.circle.fill': 'check_circle',
  'exclamationmark.circle.fill': 'error',
  'exclamationmark.triangle.fill': 'warning',
  'xmark.octagon': 'dangerous',
  'xmark.octagon.fill': 'dangerous',

  // Metas
  'flag.checkered': 'sports_score',
  star: 'star',
  'star.fill': 'star',
  'party.popper.fill': 'celebration',

  // Logros y medallas (FM-41)
  'medal.fill': 'military_tech',
  'trophy.fill': 'emoji_events',
  'flame.fill': 'local_fire_department',
  'crown.fill': 'workspace_premium',
  sparkles: 'auto_awesome',
  target: 'track_changes',
  scope: 'my_location',
  percent: 'percent',
  'shield.fill': 'shield',
  'gauge.with.dots.needle.33percent': 'speed',
  pencil: 'edit',
  'lock.fill': 'lock',

  // Categorías (las que se pueden elegir y las predeterminadas)
  'cart.fill': 'shopping_cart',
  'car.fill': 'directions_car',
  'fork.knife': 'restaurant',
  'bolt.fill': 'bolt',
  'cross.case.fill': 'medical_services',
  'tshirt.fill': 'checkroom',
  'gamecontroller.fill': 'sports_esports',
  'pawprint.fill': 'pets',
  'gift.fill': 'redeem',
  'book.fill': 'menu_book',
  airplane: 'flight',
  'dumbbell.fill': 'fitness_center',
  'graduationcap.fill': 'school',
  'heart.fill': 'favorite',
  'play.rectangle.fill': 'subscriptions',
} as const satisfies Partial<Record<SFSymbol, AndroidSymbol>>;

export type IconName = keyof typeof ICONS;

/** Ícono neutro para datos guardados con un nombre que ya no está en el set. */
export const FALLBACK_ICON: IconName = 'ellipsis.circle.fill';

export function isIconName(name: string): name is IconName {
  return Object.prototype.hasOwnProperty.call(ICONS, name);
}

/** Nombre seguro a partir de un valor guardado (categorías, semáforo). */
export function toIconName(name: string | null | undefined): IconName {
  return name && isIconName(name) ? name : FALLBACK_ICON;
}

/** Nombre por plataforma para `SymbolView` y las pestañas nativas. */
export function platformSymbol(name: IconName): { ios: SFSymbol; android: AndroidSymbol; web: AndroidSymbol } {
  return { ios: name, android: ICONS[name], web: ICONS[name] };
}
