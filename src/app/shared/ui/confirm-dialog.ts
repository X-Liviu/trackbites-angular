import { Dialog, DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Component, inject, Service } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText: string;
  /** Styles the confirm button as destructive. */
  danger?: boolean;
}

/** CDK Dialog traps focus, closes on Escape and returns focus to the trigger. */
@Component({
  selector: 'app-confirm-dialog',
  template: `
    <div class="dialog">
      <h2 id="confirm-title">{{ data.title }}</h2>
      <p id="confirm-message">{{ data.message }}</p>
      <div class="actions">
        <!-- Cancel goes first because the dialog focuses its first button: pressing Enter by
             mistake must never delete anything. -->
        <button type="button" class="btn" (click)="ref.close(false)">Cancel</button>
        <button
          type="button"
          class="btn"
          [class.btn-primary]="!data.danger"
          [class.btn-danger]="data.danger"
          (click)="ref.close(true)"
        >
          {{ data.confirmText }}
        </button>
      </div>
    </div>
  `,
  styles: `
    .dialog {
      background: var(--color-surface);
      color: var(--color-text);
      border-radius: var(--radius);
      padding: var(--space-5);
      width: min(28rem, calc(100vw - 2rem));
      box-shadow: 0 10px 30px rgb(0 0 0 / 25%);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
  `,
})
export class ConfirmDialog {
  protected readonly data = inject<ConfirmOptions>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean>>(DialogRef);
}

/** Asks a yes/no question in a modal dialog instead of the browser's `confirm()`. */
@Service()
export class ConfirmService {
  private readonly dialog = inject(Dialog);

  /** Resolves true only on the confirm button; Cancel, Escape and the backdrop give false. */
  async confirm(options: ConfirmOptions): Promise<boolean> {
    const ref = this.dialog.open<boolean, ConfirmOptions>(ConfirmDialog, {
      data: options,
      // alertdialog: screen readers announce it at once, as it interrupts the task.
      role: 'alertdialog',
      ariaLabelledBy: 'confirm-title',
      ariaDescribedBy: 'confirm-message',
      backdropClass: 'dialog-backdrop',
    });
    return (await firstValueFrom(ref.closed)) === true;
  }
}
