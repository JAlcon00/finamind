import { Alert } from 'react-native';

export interface ConfirmOptions {
  title: string;
  message?: string;
  /** Texto del botón que aplica el cambio ("Activar", "Borrar todo"…). */
  confirmLabel: string;
  /** Texto del botón que no aplica nada. Por omisión, "Cancelar". */
  cancelLabel?: string;
  /** Pinta el botón en rojo: para lo que borra o no se puede deshacer. */
  destructive?: boolean;
}

/**
 * Alerta nativa "¿Estás seguro?" antes de aplicar un ajuste.
 * Resuelve `true` solo si la persona toca el botón de confirmar; cerrarla o cancelar resuelve `false`.
 * Al ser un Alert nativo, VoiceOver la lee completa y enfoca los botones.
 */
export function confirm({ title, message, confirmLabel, cancelLabel = 'Cancelar', destructive }: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancelLabel, style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
