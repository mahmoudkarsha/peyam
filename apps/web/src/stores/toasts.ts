import { toast as sonner } from 'sonner';

export type ToastKind = 'info' | 'error' | 'success';

/** Shows a toast (sonner renders the text as React text, never innerHTML). */
export function toast(text: string, kind: ToastKind = 'info') {
  if (kind === 'error') sonner.error(text);
  else if (kind === 'success') sonner.success(text);
  else sonner(text);
}
