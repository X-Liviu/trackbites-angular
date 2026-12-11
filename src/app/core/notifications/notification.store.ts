import { Service, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

// Errors have no time: they stay until the user dismisses them, so nobody misses one.
const DURATION_MS: Record<ToastKind, number | null> = { success: 3500, info: 4000, error: null };

/** Global messages shown by the toast list in the app shell. */
@Service()
export class NotificationStore {
  private nextId = 1;
  private readonly _toasts = signal<Toast[]>([]);

  readonly toasts = this._toasts.asReadonly();

  success(message: string): void {
    this.show('success', message);
  }

  error(message: string): void {
    this.show('error', message);
  }

  info(message: string): void {
    this.show('info', message);
  }

  dismiss(id: number): void {
    this._toasts.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }

  private show(kind: ToastKind, message: string): void {
    const id = this.nextId++;
    // A repeated message replaces the old one, so the same error does not pile up.
    this._toasts.update((toasts) => [
      ...toasts.filter((toast) => toast.message !== message),
      { id, kind, message },
    ]);
    const duration = DURATION_MS[kind];
    if (duration !== null) setTimeout(() => this.dismiss(id), duration);
  }
}
