import { create } from 'zustand';

/** FM-22: estado en memoria del bloqueo (no se persiste: al abrir siempre se evalúa). */
interface LockState {
  locked: boolean;
  backgroundedAt: number | null;
  setLocked: (locked: boolean) => void;
  setBackgroundedAt: (t: number | null) => void;
}

export const useLock = create<LockState>()((set) => ({
  locked: true,
  backgroundedAt: null,
  setLocked: (locked) => set({ locked }),
  setBackgroundedAt: (backgroundedAt) => set({ backgroundedAt }),
}));
