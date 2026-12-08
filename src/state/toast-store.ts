import { create } from 'zustand';

interface Toast {
  id: number;
  message: string;
  /** Si existe, el aviso muestra "Deshacer". */
  undo?: () => void | Promise<void>;
}

interface ToastState {
  toast: Toast | null;
  show: (message: string, undo?: Toast['undo']) => void;
  dismiss: (id?: number) => void;
}

let seq = 0;

/** Aviso transitorio sobre el contenido (por ejemplo "Movimiento borrado · Deshacer"). */
export const useToast = create<ToastState>()((set, get) => ({
  toast: null,
  show: (message, undo) => set({ toast: { id: ++seq, message, undo } }),
  dismiss: (id) => {
    if (id === undefined || get().toast?.id === id) set({ toast: null });
  },
}));
