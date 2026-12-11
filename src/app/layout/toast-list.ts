import { Component, computed, inject } from '@angular/core';
import { NotificationStore } from '../core/notifications/notification.store';
import { focusMain } from '../shared/a11y/focus-main';

/**
 * Two live regions: errors interrupt the screen reader, other messages wait their turn.
 * Both regions are always rendered, even when empty: screen readers often miss a message
 * inserted together with its live region.
 */
@Component({
  selector: 'app-toast-list',
  template: `
    <div class="toasts">
      <div role="alert" class="region">
        @for (toast of errors(); track toast.id) {
          <div class="toast toast-error">
            <span>{{ toast.message }}</span>
            <button type="button" class="btn-link" (click)="dismiss(toast.id)">
              Dismiss<span class="visually-hidden"> message</span>
            </button>
          </div>
        }
      </div>
      <div role="status" class="region">
        @for (toast of others(); track toast.id) {
          <div class="toast" [class.toast-success]="toast.kind === 'success'">
            <span>{{ toast.message }}</span>
            <button type="button" class="btn-link" (click)="dismiss(toast.id)">
              Dismiss<span class="visually-hidden"> message</span>
            </button>
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    .toasts {
      position: fixed;
      inset: auto var(--space-4) var(--space-4) auto;
      z-index: 1000;
      display: grid;
      gap: var(--space-2);
      width: min(24rem, calc(100vw - 2rem));
    }
    .region {
      display: grid;
      gap: var(--space-2);
    }
    .toast {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: var(--space-3);
      padding: var(--space-3) var(--space-4);
      border-radius: var(--radius);
      border: 1px solid var(--color-border);
      background: var(--color-info-soft);
      color: var(--color-text);
      box-shadow: var(--shadow);
    }
    .toast-success {
      background: var(--color-primary-soft);
    }
    .toast-error {
      background: var(--color-danger-soft);
      color: var(--color-danger);
      font-weight: 600;
    }
  `,
})
export class ToastList {
  private readonly store = inject(NotificationStore);
  protected readonly errors = computed(() =>
    this.store.toasts().filter((toast) => toast.kind === 'error'),
  );
  protected readonly others = computed(() =>
    this.store.toasts().filter((toast) => toast.kind !== 'error'),
  );

  protected dismiss(id: number): void {
    focusMain();
    this.store.dismiss(id);
  }
}
