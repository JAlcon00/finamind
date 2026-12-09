import { create } from 'zustand';

import type { IconName } from '@/theme/icons';

interface ToastAction {
  label: string;
  run: () => void | Promise<void>;
}

interface Toast {
  id: number;
  message: string;
  /** Si existe, el aviso muestra "Deshacer". */
  undo?: () => void | Promise<void>;
  /** Otra acción en lugar de "Deshacer" (por ejemplo "Ver" en un logro nuevo). */
  action?: ToastAction;
  /** Ícono del aviso; sin valor, la palomita. */
  icon?: IconName;
}

interface ToastOptions {
  action?: ToastAction;
  icon?: IconName;
}

interface ToastState {
  toast: Toast | null;
  show: (message: string, undo?: Toast['undo'], options?: ToastOptions) => void;
  dismiss: (id?: number) => void;
}

let seq = 0;

/** Aviso transitorio sobre el contenido (por ejemplo "Movimiento borrado · Deshacer"). */
export const useToast = create<ToastState>()((set, get) => ({
  toast: null,
  show: (message, undo, options) => set({ toast: { id: ++seq, message, undo, ...options } }),
  dismiss: (id) => {
    if (id === undefined || get().toast?.id === id) set({ toast: null });
  },
}));
