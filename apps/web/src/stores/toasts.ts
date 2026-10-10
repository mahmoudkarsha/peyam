import { create } from 'zustand';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error' | 'success';
}

interface ToastState {
  toasts: Toast[];
  push(text: string, kind?: Toast['kind']): void;
  dismiss(id: number): void;
}

let seq = 0;

/** Rendered by <Toaster/> as React text (never innerHTML). */
export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  push(text, kind = 'info') {
    const id = ++seq;
    set((s) => ({ toasts: [...s.toasts.slice(-4), { id, text, kind }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4500);
  },
  dismiss(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
}));

export const toast = (text: string, kind?: Toast['kind']) => useToasts.getState().push(text, kind);
